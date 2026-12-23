const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const {createServer}=require('./serve.cjs');
const root=path.resolve(__dirname,'..'),artifacts=path.join(root,'artifacts');fs.mkdirSync(artifacts,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
  const handler=createServer().listeners('request')[0];
  const server=http.createServer((req,res)=>{
    if(req.url.startsWith('/_reference/')){
      const name=path.basename(new URL(req.url,'http://localhost').pathname);let html=fs.readFileSync(path.join(root,'.export-cache/html',name),'utf8');
      html=html.replace('<head>','<head><base href="/">').replace(/http:\/\/localhost:8888\/Laravelpro\/snowa\/admin\//g,'/public/admin/').replace(/http:\/\/localhost:8888\/Laravelpro\/snowa\/client\//g,'/public/client/');
      html=html.replace(/https:\/\/fonts\.googleapis\.com\/[^"']+/g,'/public/vendor/fonts.css').replace('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css','/public/vendor/fontawesome/css/all.min.css');
      html=html.replace(/<script[\s\S]*?<\/script>/g,'');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;
    }handler(req,res);
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));assert.ok(chrome,'Chrome/Edge not found');
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'snowa-ui-check-'));
  const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let ws;
  try{
    let active;for(let i=0;i<100;i++){const file=path.join(profile,'DevToolsActivePort');if(fs.existsSync(file)){active=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);break;}await pause(100);}assert.ok(active,'Browser did not start');
    ws=new WebSocket('ws://127.0.0.1:'+active[0]+active[1]);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
    let sequence=0,session;const pending=new Map(),errors=[],badRequests=[];
    ws.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id){const entry=pending.get(msg.id);if(!entry)return;pending.delete(msg.id);msg.error?entry.reject(Error(JSON.stringify(msg.error))):entry.resolve(msg.result);}else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);else if(msg.method==='Network.responseReceived'&&msg.params.response.status>=400)badRequests.push({url:msg.params.response.url,status:msg.params.response.status});});
    const send=(method,params={},browserLevel=false)=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,...(!browserLevel&&session?{sessionId:session}:{})}));setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout: '+method));}},15000).unref();});
    const {targetId}=await send('Target.createTarget',{url:'about:blank'},true);session=(await send('Target.attachToTarget',{targetId,flatten:true},true)).sessionId;
    await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
    const run=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
    const until=async(expression,label)=>{for(let i=0;i<120;i++){if(await run(expression))return;await pause(75);}throw Error('Timeout: '+label);};
    const navigate=async(file,reference=false)=>{await send('Page.navigate',{url:origin+'/'+file});await until(`location.pathname===${JSON.stringify('/'+file.split('?')[0])}&&document.readyState==='complete'${reference?'':"&&window.SnowaDemo?.ready"}`,file);await run('document.fonts.ready.then(()=>true)');await pause(80);};
    const viewport=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<850});
    const screenshot=async name=>{const result=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(artifacts,name+'.png'),Buffer.from(result.data,'base64'));};
    if(process.env.SNOWA_PREVIEW_PAGE){
      const page=process.env.SNOWA_PREVIEW_PAGE;
      for(const width of [1440,1024,768,390,320]){
        await viewport(width,900);await navigate(page+'.html');await screenshot(page+'-'+width);
        console.log(JSON.stringify(await run(`({width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,cards:[...document.querySelectorAll('.summary-card')].map(c=>({label:c.querySelector('span')?.textContent,value:c.querySelector('strong')?.textContent,color:getComputedStyle(c.querySelector('strong')).color,icon:!!c.querySelector('i')}))})`)));
      }
      assert.deepEqual(errors,[],'Browser JavaScript errors');assert.deepEqual(badRequests.filter(r=>r.url.startsWith(origin)),[],'Local resource failures');
      return;
    }
    const pages=['index','sales','orders','reports','products','product-categories','toppings','inventory','create-inventory','inventory-receipt','inventory-receipts','inventory-issue','inventory-alerts','inventory-transactions','customers','promotions-admin','staff','managers','team','roles','pages','contacts','activity-logs','settings','profile','create-product','create-category','create-topping','edit-topping','create-promotion','create-staff','create-role','create-page','login','order-detail'];
    const checks=[];
    for(const width of [1440,390,320]){
      await viewport(width,900);
      for(const page of pages){
        await navigate(page+'.html');
        const info=await run(`({title:document.title,overflow:document.documentElement.scrollWidth-innerWidth,heading:!!document.querySelector('h1,h2'),images:[...document.images].filter(i=>i.getAttribute('src')&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))})`);
        checks.push({page,width,...info});assert.ok(info.heading,page+' missing heading');
        if(page==='sales'||page==='index'||(page==='reports'&&width!==320))await screenshot(page+'-'+width);
      }
      console.log('Rendered '+pages.length+' screens at '+width+'px.');
    }
    // Compare source Blade rendering with copied UI at both responsive sizes.
    const selectors=['.sidebar','.topbar','.main-area','.page-content','.pos-titlebar','.pos-layout','.pos-product-grid','.pos-order-panel'];
    const boxes=()=>`JSON.stringify(${JSON.stringify(selectors)}.map(s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {s,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),display:c.display,bg:c.backgroundColor,font:c.fontFamily}}))`;
    for(const width of [1440,390]){await viewport(width,900);await navigate('_reference/sales.html',true);const reference=JSON.parse(await run(boxes()));await navigate('sales.html');const copied=JSON.parse(await run(boxes()));
      for(let i=0;i<selectors.length;i++){if(!reference[i]||!copied[i])continue;for(const prop of ['x','y','w','display','bg','font'])assert.equal(copied[i][prop],reference[i][prop],width+' '+selectors[i]+' '+prop);}
      checks.push({comparison:'Blade source vs demo',width,result:'matched positions, widths, fonts and colors'});
    }
    for(const check of checks.filter(c=>c.overflow>2)){await viewport(check.width,900);await navigate('_reference/'+check.page+'.html',true);const original=await run('document.documentElement.scrollWidth-innerWidth');assert.ok(check.overflow<=original+1,check.page+' overflow differs from original Laravel');check.sourceOverflow=original;}
    for(const [width,height] of [[320,568],[390,844],[400,754],[850,600],[844,390]]){
      await viewport(width,height);await navigate('sales.html');await run(`document.querySelector('[data-sidebar-toggle]').click()`);assert.equal(await run(`document.body.classList.contains('sidebar-open')`),true);await pause(300);
      const before=await run(`(()=>{const sidebar=document.querySelector('#admin-sidebar'),nav=sidebar.querySelector('.side-nav'),logo=sidebar.querySelector('.brand-logo'),footer=sidebar.querySelector('.sidebar-bottom');return {height:sidebar.getBoundingClientRect().height,viewport:innerHeight,logo:logo.getBoundingClientRect().width,logoTop:logo.getBoundingClientRect().top,navHeight:nav.clientHeight,footerHeight:footer.getBoundingClientRect().height,unused:footer.getBoundingClientRect().top-nav.getBoundingClientRect().bottom};})()`);
      assert.ok(Math.abs(before.height-before.viewport)<=1,'Menu must fill visible viewport');assert.ok(before.logo>=175,'Mobile logo is too small');assert.ok(before.footerHeight<64,'Footer reserves too much menu space');assert.ok(before.navHeight>100,'Menu needs a usable scroll area');assert.ok(Math.abs(before.unused)<=2,'Gap between navigation and footer');
      if(width===400)await screenshot('sidebar-400x754-top');
      const after=await run(`(()=>{const sidebar=document.querySelector('#admin-sidebar'),nav=sidebar.querySelector('.side-nav');nav.scrollTop=nav.scrollHeight;const last=[...nav.querySelectorAll('a.nav-link')].filter(a=>a.getClientRects().length).at(-1);return {logoTop:sidebar.querySelector('.brand-logo').getBoundingClientRect().top,lastBottom:last.getBoundingClientRect().bottom,navBottom:nav.getBoundingClientRect().bottom,gap:nav.getBoundingClientRect().bottom-last.getBoundingClientRect().bottom};})()`);
      assert.equal(after.logoTop,before.logoTop,'Logo should remain visible while menu scrolls');assert.ok(after.lastBottom<=after.navBottom+1,'Last menu item is clipped');assert.ok(after.gap<=12,'Unused space below last menu item');
      if(width===400)await screenshot('sidebar-400x754-bottom');checks.push({comparison:'Mobile sidebar sizing and scrolling',width,height,...before,lastItemGap:after.gap});
      await run(`document.querySelector('[data-sidebar-close]').click()`);assert.equal(await run(`document.body.classList.contains('sidebar-open')`),false);
    }
    await viewport(1440,900);await navigate('sales.html');
    await run(`document.querySelector('.pos-product').click()`);await until(`document.querySelectorAll('.pos-cart-line').length>0`,'add product');
    const canCustomize=await run(`!!document.querySelector('.pos-line-customize')`);if(canCustomize){await run(`document.querySelector('.pos-line-customize').click()`);await until(`document.querySelector('#pos-modifier-dialog').open`,'modifier dialog');await run(`document.querySelector('#pos-modifier-dialog form').requestSubmit()`);}
    await run(`document.querySelector('.pos-checkout').click()`);await until(`document.querySelector('#pos-payment-confirm-dialog').open`,'payment confirmation');
    await run(`document.querySelector('[data-confirm-payment]').click()`);await until(`document.querySelector('#demo-completed')?.open`,'demo payment success');
    const order=await run(`SnowaDemo.state.orders.at(-1)`);assert.ok(order.total_amount>0);assert.equal(order.total_amount,order.subtotal-order.discount_amount-order.points_used);
    await navigate('orders.html');assert.ok(await run(`document.body.textContent.includes(${JSON.stringify(order.order_code)})`),'New order missing from list');await navigate('order-detail.html?demo_order='+order.id);assert.equal(await run(`document.querySelector('.od3-title-row h1').textContent`),order.order_code);
    await navigate('sales.html');await run(`document.querySelector('.pos-customer-entry').click()`);await until(`document.querySelector('#pos-customer-dialog').open`,'customer lookup');
    await run(`(()=>{const form=document.querySelector('.pos-customer-search');form.querySelector('input[name=q]').value='An';form.requestSubmit()})()`);await until(`document.querySelectorAll('[data-customer-results] button').length>0`,'customer search results');
    const overflow=checks.filter(c=>c.overflow>2&&c.sourceOverflow===undefined),broken=checks.filter(c=>c.images?.length);fs.writeFileSync(path.join(artifacts,'verification.json'),JSON.stringify({checks,overflow,broken,errors,badRequests},null,2));
    assert.deepEqual(errors,[],'Browser JavaScript errors');assert.deepEqual(badRequests.filter(r=>r.url.startsWith(origin)),[],'Local resource failures');assert.deepEqual(broken,[],'Broken images');assert.deepEqual(overflow,[],'Horizontal overflow');
    console.log('PASS: '+checks.length+' viewport/source checks, mobile drawer, POS, modifiers, payment, order list/detail and customer lookup.');
  }finally{if(ws?.readyState===1)ws.close();browser.kill();await new Promise(r=>server.close(r));}
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});
