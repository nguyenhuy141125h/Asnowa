/* Copies the existing Laravel UI; does not redesign or modify its CSS/JS. */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=process.argv[2]||'C:/xampp/htdocs/laravelpro/snowa';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'.export-cache/manifest.json'),'utf8'));
const snapshot=JSON.parse(fs.readFileSync(path.join(root,'.export-cache/data.json'),'utf8'));
const routeMap={};
const normalize=uri=>{const u=new URL(uri,'http://snowa.demo');u.searchParams.sort();return u.pathname.replace(/\/$/,'')+(u.searchParams.size?'?'+u.searchParams:'');};
for(const [file,uri] of Object.entries(manifest.pages)){const key=normalize(uri);if(!routeMap[key])routeMap[key]='./'+file+'.html';}
routeMap['/admin']='./index.html';routeMap['/admin/orders/detail']='./order-detail.html';routeMap['/']='./index.html';
const routePatterns=Object.entries(manifest.routes).map(([name,uri])=>({name,uri}));
fs.mkdirSync(path.join(root,'public/admin'),{recursive:true});
fs.cpSync(path.join(source,'public/admin'),path.join(root,'public/admin'),{recursive:true});
fs.cpSync(path.join(source,'public/client'),path.join(root,'public/client'),{recursive:true});
// Keep CSS rules byte-for-byte; only make its external font import local.
const commonFile=path.join(root,'public/admin/css/admin-common.css');
fs.writeFileSync(commonFile,fs.readFileSync(commonFile,'utf8').replace(/https:\/\/fonts\.googleapis\.com\/[^"']+/g,'../../vendor/fonts.css'));
fs.mkdirSync(path.join(root,'public/js'),{recursive:true});
const dataJS='window.SnowaDemoData='+JSON.stringify({snapshot,routeMap,routePatterns,exportedAt:manifest.exported_at}).replace(/</g,'\\u003c')+';\n';
fs.writeFileSync(path.join(root,'public/js/laravel-demo-data.js'),dataJS);
function mapURL(raw){
  if(!/^https?:\/\//.test(raw))return raw;
  let u;try{u=new URL(raw.replace(/&amp;/g,'&'));}catch{return raw;}
  if(!['snowa.demo','localhost','127.0.0.1'].includes(u.hostname))return raw;
  const pathname=u.pathname.replace(/^\/Laravelpro\/snowa/i,'');
  if(/^\/(admin\/(?:css|js|images)|client|storage|build)\//.test(pathname))return './public'+pathname+u.search+u.hash;
  const key=normalize(pathname+u.search);
  if(routeMap[key])return routeMap[key]+u.hash;
  if(pathname.includes('/print/'))return './order-detail.html?print='+pathname.split('/').pop()+'&order='+pathname.split('/')[3];
  if(pathname==='/admin/reports/export')return './reports.html?demo_export=1'+(u.search?'&'+u.search.slice(1):'');
  const base=routeMap[normalize(pathname)];if(base)return base+(u.search?'?'+u.search.slice(1):'')+u.hash;
  return './demo-api'+pathname+u.search+u.hash;
}
for(const [file,uri] of Object.entries(manifest.pages)){
  let html=fs.readFileSync(path.join(root,'.export-cache/html',file+'.html'),'utf8');
  if(new URL(uri,'http://snowa.demo').pathname==='/admin/orders'){
    const icons=['fa-receipt','fa-circle-check','fa-circle-xmark','fa-coins'];
    let summaryIndex=0;
    html=html.replace(/<article class="summary-card">([\s\S]*?)<\/article>/g,(card,content)=>{
      const icon=icons[summaryIndex++];
      return icon?`<article class="summary-card">${content}<span class="order-stat-icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span></article>`:card;
    });
  }
  html=html.replace(/<script>\s*window\.snowaAssetBase[\s\S]*?<\/script>/,'');
  html=html.replace(/\\\//g,'/');
  html=html.replace(/https?:\/\/[^\s"'<>\\)]+/g,mapURL);
  html=html.replace(/<link[^>]+rel="preconnect"[^>]*>/g,'');
  html=html.replace(/https:\/\/fonts\.googleapis\.com\/[^"']+/g,'./public/vendor/fonts.css');
  html=html.replace('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css','./public/vendor/fontawesome/css/all.min.css');
  html=html.replace('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js','./public/vendor/qrcode.min.js');
  html=html.replace(/https:\/\/cdn\.tiny\.cloud\/[^"']+\/tinymce\.min\.js/g,'./public/vendor/tinymce/tinymce.min.js');
  // TinyMCE resolves these relative to its library directory; use the demo document base.
  html=html.replace(/document_base_url:\s*(["']\.\/public\/[^"']+["'])/g,'document_base_url: new URL($1, document.baseURI).href');
  html=html.replace(/content_css:\s*\[([\s\S]*?)\]/g,(_,contents)=>'content_css: ['+contents.replace(/(["']\.\/public\/[^"']+["'])/g,'new URL($1, document.baseURI).href')+']');
  html=html.replace(/(name=["']_token["']\s+value=["'])[^"']*/g,'$1demo-only').replace(/(data-csrf-token=["'])[^"']*/g,'$1demo-only');
  const base=file.includes('/')?'<base href="../">\n':'';
  const boot=`${base}<script>window.snowaDemoSource=${JSON.stringify(uri)};window.snowaAssetBase='./public/admin';window.snowaRoutes=${JSON.stringify(Object.fromEntries(Object.entries(manifest.pages).filter(([file])=>!file.includes('/')).map(([file])=>[file+'.html','./'+file+'.html'])))};</script>\n<script src="./public/js/laravel-demo-data.js"></script>\n<script src="./public/js/laravel-demo.js"></script>\n`;
  html=html.replace('<head>','<head>\n'+boot);
  html=html.replace('</head>','<link rel="stylesheet" href="./public/css/laravel-demo.css">\n</head>');
  // A small demo label does not change the source layout or responsive rules.
  html=html.replace('</body>','<span class="snowa-demo-label" title="Giao diện gốc Laravel · Dữ liệu mẫu">DEMO</span>\n</body>');
  const target=path.join(root,file+'.html');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html,'utf8');
}
// The Laravel version no longer has a table module. Preserve the old entry URL.
fs.writeFileSync(path.join(root,'tables.html'),'<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=sales.html"><title>SNOWA · Bán hàng</title></head><body><a href="sales.html">Mở bán hàng Snowa</a></body></html>');
fs.writeFileSync(path.join(root,'.nojekyll'),'');
fs.writeFileSync(path.join(root,'interface-manifest.json'),JSON.stringify({source:'Laravel Snowa · resources/views + public/admin',exportedAt:manifest.exported_at,pages:manifest.pages},null,2));
console.log('Synced '+Object.keys(manifest.pages).length+' rendered pages and the original desktop/mobile assets.');
