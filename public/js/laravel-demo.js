/* Demo adapter. Layouts, CSS, breakpoints and page interactions come from Laravel. */
(() => {
  'use strict';
  const data=window.SnowaDemoData;
  if(!data)return;
  const D=window.SnowaDemo={data,ready:false},snapshot=data.snapshot,KEY='snowa-laravel-interface-demo-v1';
  const originalFetch=window.fetch.bind(window);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=value=>new Intl.NumberFormat('vi-VN').format(Math.round(Number(value)||0))+' ₫';
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
  let state;try{state=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}
  if(!state||!Array.isArray(state.orders)||!Array.isArray(state.customers))state={orders:[],customers:[],statuses:{},forms:{}};
  state.statuses ||= {};state.forms ||= {};
  D.state=state;
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{D.toast('Trình duyệt không lưu được dữ liệu. Thay đổi chỉ giữ trong trang đang mở.');}};
  D.toast=message=>{let el=document.querySelector('.demo-feedback');if(!el){el=document.createElement('div');el.className='demo-feedback';el.setAttribute('role','status');document.body.append(el);}el.textContent=message;clearTimeout(D.toastTimer);D.toastTimer=setTimeout(()=>el.remove(),4000);};
  const key=uri=>{const u=new URL(uri,document.baseURI);u.searchParams.sort();return u.pathname.replace(/\/$/,'')+(u.searchParams.size?'?'+u.searchParams:'');};
  const baseURI=()=>new URL(window.snowaDemoSource||'/admin/dashboard','http://snowa.demo');
  const routeFor=url=>{
    const u=new URL(url,document.baseURI),base=new URL(document.baseURI),rel=u.pathname.slice(base.pathname.lastIndexOf('/')+1);
    const known=Object.entries(data.routeMap).find(([,file])=>new URL(file,document.baseURI).pathname===u.pathname);
    const source=new URL(known?known[0]:(u.pathname.includes('/demo-api/')?u.pathname.split('/demo-api')[1]:baseURI().pathname),'http://snowa.demo');
    u.searchParams.forEach((value,name)=>source.searchParams.set(name,value));return source;
  };
  const fileFor=uri=>{
    const u=new URL(uri,'http://snowa.demo');const direct=data.routeMap[key(u)];if(direct)return direct;
    for(const names of [['period'],['category_id','type'],['category_id'],['page']]){const partial=new URL(u.pathname,'http://snowa.demo');names.forEach(name=>{if(u.searchParams.has(name)&&u.searchParams.get(name)!=='all')partial.searchParams.set(name,u.searchParams.get(name));});const result=data.routeMap[key(partial)];if(result)return result;}
    return data.routeMap[u.pathname]||null;
  };
  const customers=()=>{const result=[...snapshot.customers];state.customers.forEach(c=>{const i=result.findIndex(x=>String(x.id)===String(c.id));if(i>=0)result[i]=c;else result.push(c);});return result;};
  const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
  D.download=()=>{
    const rows=[...snapshot.orders,...state.orders],csv='\ufeff'+[['Mã đơn','Ngày','Khách hàng','Tạm tính','Giảm giá','Điểm dùng','Thực thu'],...rows.map(o=>[o.order_code,o.created_at,o.customer?.name||'Khách lẻ',o.subtotal,o.discount_amount,o.points_used,o.total_amount])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='snowa-demo-don-hang.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);D.toast('Đã xuất dữ liệu đơn hàng mẫu (CSV).');
  };
  const overlayData=doc=>{
    const tbody=doc.querySelector('.page-orders table tbody');
    if(tbody){state.orders.slice().reverse().forEach(o=>{if(tbody.querySelector('[data-demo-order="'+o.id+'"]'))return;const row=doc.createElement('tr');row.dataset.demoOrder=o.id;row.innerHTML=`<td><strong>${esc(o.order_code)}</strong></td><td>${esc(o.customer?.name||'Khách lẻ')}</td><td>${esc(o.customer?.phone||'—')}</td><td>${o.order_type==='dine-in'?'Tại quán':'Mang đi'}</td><td>${new Date(o.created_at).toLocaleString('vi-VN')}</td><td>${o.items.reduce((s,l)=>s+l.quantity,0)}</td><td><strong>${money(o.total_amount)}</strong></td><td>${o.payment.payment_method==='momo'?'MoMo · mô phỏng':'Tiền mặt'}</td><td><span class="status-pill is-complete">Hoàn thành</span></td><td><a class="order-detail-button" href="./order-detail.html?demo_order=${o.id}"><i class="fa-regular fa-eye" aria-hidden="true"></i> Chi tiết</a></td>`;tbody.prepend(row);});}
    const customerTable=doc.querySelector('.page-customers table tbody');
    if(customerTable){state.customers.filter(c=>String(c.id).startsWith('demo-')).forEach(c=>{const template=customerTable.querySelector('tr');if(!template)return;const row=template.cloneNode(true);row.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.textContent=c.name;});const cells=row.querySelectorAll('td');if(cells[0])cells[0].textContent=c.name;if(cells[1])cells[1].textContent=c.phone;row.dataset.demoCustomer=c.id;customerTable.prepend(row);});}
  };
  const filterDocument=(doc,source)=>{
    overlayData(doc);const q=norm(source.searchParams.get('q')||''),category=source.searchParams.get('category_id'),type=source.searchParams.get('type'),status=source.searchParams.get('status');
    const orderBody=doc.querySelector('.page-orders table tbody');
    if(orderBody&&(q||(status&&status!=='all'))){orderBody.innerHTML=[...snapshot.orders,...state.orders].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(o=>`<tr><td><strong>${esc(o.order_code)}</strong></td><td>${esc(o.customer?.name||'Khách lẻ')}</td><td>${esc(o.customer?.phone||'—')}</td><td>${o.order_type==='dine-in'?'Tại quán':'Mang đi'}</td><td>${new Date(o.created_at).toLocaleString('vi-VN')}</td><td>${o.items.reduce((s,l)=>s+Number(l.quantity),0)}</td><td><strong>${money(o.total_amount)}</strong></td><td>${o.payment?.payment_method==='cash'?'Tiền mặt':'Chuyển khoản / MoMo QR'}</td><td><span class="status-pill is-complete">${o.status==='cancelled'?'Đã hủy':o.status==='pending'?'Chờ xử lý':'Hoàn thành'}</span></td><td><a class="order-detail-button" href="${String(o.id).startsWith('demo-')?'./order-detail.html?demo_order='+o.id:(data.routeMap['/admin/orders/detail/'+o.id]||'./order-detail.html')}"><i class="fa-regular fa-eye" aria-hidden="true"></i> Chi tiết</a></td></tr>`).join('');}
    doc.querySelectorAll('.pos-product').forEach(card=>{const p=snapshot.products.find(p=>String(p.id)===card.dataset.product);const visible=(!q||norm(card.textContent).includes(q))&&(!category||category==='all'||String(p?.category_id)===category)&&(!type||type==='all'||card.dataset.productType===type);card.hidden=!visible;});
    doc.querySelectorAll('table tbody tr').forEach(row=>{if(row.querySelector('td[colspan]'))return;let visible=!q||norm(row.textContent).includes(q);if(source.pathname==='/admin/orders'){
      const code=row.querySelector('td strong')?.textContent,order=[...snapshot.orders,...state.orders].find(o=>o.order_code===code);if(order){if(status&&status!=='all')visible&&=order.status===status;const method=source.searchParams.get('payment_method');if(method&&method!=='all')visible&&=order.payment?.payment_method===method;const period=source.searchParams.get('period');if(period==='today')visible&&=new Date(order.created_at).toDateString()===new Date().toDateString();}
    }row.hidden=!visible;});
    doc.querySelectorAll('form[method="GET"] input,form[method="GET"] select').forEach(input=>{if(source.searchParams.has(input.name)&&input.type!=='submit')input.value=source.searchParams.get(input.name);});
    const count=doc.querySelectorAll('.pos-product:not([hidden])').length;if(doc.querySelector('.pos-product-grid')){const label=doc.querySelector('.pos-section-heading p');if(label)label.textContent=count+' sản phẩm đang bán phù hợp';}
  };
  window.fetch=async(input,options={})=>{
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,document.baseURI),method=String(options.method||input?.method||'GET').toUpperCase(),source=routeFor(url);
    if(source.pathname.endsWith('/inventory/options'))return json(snapshot.inventory.filter(i=>i.status).map(({id,name,unit,current_stock})=>({id,name,unit,current_stock})));
    if(source.pathname.endsWith('/sales/customers/search')){const q=norm(source.searchParams.get('q'));return json({customers:customers().filter(c=>c.status&&norm(c.name+' '+c.phone).includes(q)).slice(0,20)});}
    if(source.pathname.endsWith('/sales/customers')&&method==='POST'){
      const form=options.body,read=name=>form instanceof FormData?form.get(name):JSON.parse(form||'{}')[name];let phone=String(read('phone')||'').replace(/\D/g,''),name=String(read('name')||'').trim();
      if(!name||!/^\d{9,15}$/.test(phone))return json({message:'Vui lòng nhập tên và số điện thoại hợp lệ.'},422);if(customers().some(c=>c.phone===phone))return json({message:'Số điện thoại đã tồn tại.'},422);
      const customer={id:'demo-'+Date.now(),name,phone,points_balance:0,status:true};state.customers.push(customer);save();return json({customer},201);
    }
    if(method!=='GET'&&method!=='HEAD'){
      const control=[...document.querySelectorAll('[data-status-control]')].find(c=>c.querySelector('form')?.action===url.href),id=source.pathname;
      if(control){const active=control.dataset.active!=='1';state.statuses[id]=active;save();return json({success:true,active,message:'Đã cập nhật trạng thái trong bản demo.'});}
      return json({success:true,message:'Đã lưu thao tác trong bản demo.',active:true});
    }
    const isFragment=options.headers&&(options.headers['X-Requested-With']==='XMLHttpRequest'||options.headers.get?.('X-Requested-With')==='XMLHttpRequest');
    if(isFragment||url.pathname.includes('/demo-api/')){
      const file=fileFor(source);if(!file)return json({message:'Dữ liệu này cần máy chủ Laravel.'},404);
      const response=await originalFetch(new URL(file,document.baseURI),{signal:options.signal});if(!response.ok)return response;
      const doc=new DOMParser().parseFromString(await response.text(),'text/html');filterDocument(doc,source);
      return new Response('<!doctype html>'+doc.documentElement.outerHTML,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    }
    return originalFetch(input,options);
  };
  function completeOrder(form){
    const values=new FormData(form),items=[];
    for(let i=0;values.has(`items[${i}][quantity]`);i++){
      const variantId=values.get(`items[${i}][product_variant_id]`),toppingId=values.get(`items[${i}][topping_id]`),product=snapshot.products.find(p=>p.variants.some(v=>String(v.id)===variantId));
      const variant=product?.variants.find(v=>String(v.id)===variantId),allToppings=snapshot.toppings||snapshot.products.flatMap(p=>p.toppings),topping=allToppings.find(t=>String(t.id)===toppingId),selected=[];
      for(let t=0;values.has(`items[${i}][topping_ids][${t}]`);t++){const id=values.get(`items[${i}][topping_ids][${t}]`);const found=allToppings.find(t=>String(t.id)===id);if(found)selected.push(found);}
      const unit=Number(variant?.price??topping?.price??0)+selected.reduce((sum,t)=>sum+Number(t.price),0),quantity=Number(values.get(`items[${i}][quantity]`));
      if(!Number.isInteger(quantity)||quantity<1||quantity>999)throw Error('Số lượng món không hợp lệ.');
      items.push({product_variant_id:variantId,topping_id:toppingId,product_name:product?.name||topping?.name||'Topping',variant_name:variant?.name||'Gọi riêng',quantity,unit_price:unit,total_price:unit*quantity,note:values.get(`items[${i}][note]`)||'',toppings:selected});
    }
    if(!items.length)throw Error('Đơn hàng chưa có món.');
    const subtotal=items.reduce((sum,l)=>sum+l.total_price,0),promotions=JSON.parse(document.querySelector('.pos-screen')?.dataset.promotions||'[]'),promo=promotions.find(p=>String(p.id)===values.get('promotion_id'));
    let discount=Number(values.get('discount_amount')||0);if(promo&&subtotal>=promo.minimum_subtotal)discount=Math.min(promo.maximum_discount??Infinity,promo.discount_type==='percent'?Math.round(subtotal*promo.discount_value/100):promo.discount_value);discount=Math.min(subtotal,Math.max(0,discount));
    const customer=customers().find(c=>String(c.id)===values.get('customer_id')),points=Math.min(Math.max(0,Number(values.get('points_to_use')||0)),Number(customer?.points_balance||0),subtotal-discount),total=subtotal-discount-points;
    const order={id:'demo-'+Date.now(),order_code:'DH-DEMO-'+String(state.orders.length+1).padStart(4,'0'),created_at:new Date().toISOString(),customer_id:customer?.id,customer:customer?{...customer}:null,order_type:values.get('order_type'),subtotal,discount_amount:discount,points_used:points,points_discount:points,total_amount:total,status:'completed',payment_status:'paid',items,payment:{payment_method:values.get('payment_method'),amount:total,status:'completed'},note:values.get('note')||''};
    if(customer){const updated={...customer,points_balance:Number(customer.points_balance)-points+Math.floor(total*Number(snapshot.settings?.loyalty_earn_percent??1)/100)},index=state.customers.findIndex(c=>String(c.id)===String(customer.id));if(index>=0)state.customers[index]=updated;else state.customers.push(updated);}
    state.orders.push(order);save();
    const user=document.querySelector('.pos-screen')?.dataset.posUser||'guest',draftKey='snowa-pos-drafts-v1:'+user;
    try{const drafts=JSON.parse(sessionStorage.getItem(draftKey)||'{}'),tab=String(values.get('draft_tab'));if(drafts.drafts)delete drafts.drafts[tab];drafts.tabIds=(drafts.tabIds||[]).filter(id=>String(id)!==tab);sessionStorage.setItem(draftKey,JSON.stringify(drafts));}catch{}
    document.getElementById('pos-payment-confirm-dialog')?.close();
    let dialog=document.getElementById('demo-completed');if(!dialog){dialog=document.createElement('dialog');dialog.id='demo-completed';dialog.className='static-dialog pos-payment-confirm-dialog';document.body.append(dialog);}
    dialog.innerHTML=`<div class="pos-payment-confirm-content"><div class="dialog-top"><div><span class="eyebrow">ĐƠN HÀNG HOÀN TẤT · DEMO</span><h2><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Đã thanh toán</h2></div></div><p class="dialog-hint">Đơn <strong>${esc(order.order_code)}</strong> · ${money(total)}</p><p class="dialog-hint">${order.payment.payment_method==='momo'?'Thanh toán MoMo được mô phỏng, không thu tiền thật.':'Giao dịch mẫu đã lưu trong trình duyệt.'}</p><div class="dialog-actions pos-order-completed-actions"><a class="button-primary" href="./order-detail.html?demo_order=${order.id}&print=receipt"><i class="fa-solid fa-receipt" aria-hidden="true"></i> Hóa đơn khách</a><a class="button-light" href="./order-detail.html?demo_order=${order.id}&print=preparation"><i class="fa-solid fa-kitchen-set" aria-hidden="true"></i> Phiếu pha chế</a><a class="pos-order-completed-details" href="./order-detail.html?demo_order=${order.id}">Xem chi tiết đơn</a><a class="button-primary" href="./sales.html"><i class="fa-solid fa-plus" aria-hidden="true"></i> Xong, tạo đơn mới</a></div></div>`;
    dialog.addEventListener('cancel',event=>{event.preventDefault();location.href=new URL('./sales.html',document.baseURI).href;},{once:true});dialog.showModal();
  }
  const saveForm=form=>{
    window.tinymce?.triggerSave();
    const values=[...new FormData(form)].filter(([name,value])=>!['_token','password','password_confirmation','current_password'].includes(name)&&!(value instanceof File));state.forms[window.snowaDemoSource+'|'+form.getAttribute('action')]=values;save();D.toast('Đã lưu nội dung biểu mẫu trong bản demo trên trình duyệt.');
  };
  document.addEventListener('submit',event=>{
    const form=event.target;if(!(form instanceof HTMLFormElement))return;
    if(form.id==='pos-order-submit'){event.preventDefault();event.stopImmediatePropagation();try{completeOrder(form);}catch(error){const b=document.querySelector('[data-confirm-payment]');if(b){b.disabled=false;b.textContent='Xác nhận thanh toán';}D.toast(error.message);}return;}
    if(form.id==='employee-login'){event.preventDefault();event.stopImmediatePropagation();location.href=new URL('./index.html',document.baseURI).href;return;}
    if(form.matches('.topbar-logout-form')){event.preventDefault();event.stopImmediatePropagation();location.href=new URL('./login.html',document.baseURI).href;return;}
    if(form.matches('[data-server-form]')&&!form.matches('[data-ajax-status]')&&String(form.method).toLowerCase()!=='get'){
      event.preventDefault();event.stopImmediatePropagation();saveForm(form);
    }
  },true);
  function renderNewDetail(order){
    const title=document.querySelector('.od3-title-row h1');if(!title)return;title.textContent=order.order_code;document.title='SNOWA · '+order.order_code;
    const subtitle=document.querySelector('.od3-title-block>p');if(subtitle)subtitle.textContent='Tạo lúc '+new Date(order.created_at).toLocaleString('vi-VN')+' · '+order.items.reduce((s,l)=>s+l.quantity,0)+' món';
    const facts=document.querySelectorAll('.od3-fact');if(facts[0]){facts[0].querySelector('strong').textContent=order.customer?.name||'Khách lẻ';const phone=facts[0].querySelector('div>span');if(phone)phone.textContent=order.customer?.phone||'';}if(facts[1])facts[1].querySelector('strong').textContent=order.order_type==='dine-in'?'Tại quán':'Mang đi';
    document.querySelector('.od3-item-list').innerHTML=order.items.map(l=>`<article class="od3-item"><div class="od3-item-identity"><span class="od3-item-placeholder" aria-hidden="true"><i class="fa-solid fa-utensils"></i></span><div class="od3-item-copy"><strong>${esc(l.product_name)}</strong><span>${esc(l.variant_name)}${l.toppings.length?' · '+esc(l.toppings.map(t=>t.name).join(', ')):''}</span>${l.note?`<small>${esc(l.note)}</small>`:''}</div></div><div class="od3-item-quantity"><span>${money(l.unit_price)}</span></div><div class="od3-item-quantity"><span>×${l.quantity}</span></div><strong class="od3-item-total">${money(l.total_price)}</strong></article>`).join('');
    document.querySelector('.od3-item-count').textContent=order.items.reduce((s,l)=>s+l.quantity,0)+' món';
    const note=document.querySelector('.od3-order-note p');if(note)note.textContent=order.note||'Không có ghi chú.';
    const panel=document.querySelector('.od3-payment-card');panel.querySelectorAll('.od3-amount-row,.od3-grand-total,.od3-method-row,.od3-paid-at').forEach(el=>el.remove());panel.insertAdjacentHTML('beforeend',`<div class="od3-amount-row"><span>Tạm tính</span><strong>${money(order.subtotal)}</strong></div><div class="od3-amount-row"><span>Ưu đãi & điểm</span><strong>−${money(order.discount_amount+order.points_used)}</strong></div><div class="od3-grand-total"><span>Tổng thanh toán</span><strong>${money(order.total_amount)}</strong></div><div class="od3-method-row"><span>Phương thức</span><strong>${order.payment.payment_method==='momo'?'MoMo · mô phỏng':'Tiền mặt'}</strong></div><div class="od3-paid-at"><i class="fa-regular fa-circle-check" aria-hidden="true"></i> Đã thanh toán · bản demo</div>`);
  }
  D.print=order=>{
    const frame=document.createElement('iframe');frame.title='Hóa đơn demo';frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.append(frame);
    const doc=frame.contentDocument;doc.open();doc.write(`<!doctype html><html lang="vi"><head><title>${esc(order.order_code)}</title><style>body{width:72mm;margin:5mm;font:12px/1.7 Arial}h1,h2,p{text-align:center}h1{font-size:22px}h2{font-size:15px}table{width:100%;font-size:11px;border-collapse:collapse}td{padding:8px 0;border-bottom:1px dashed #aaa}small{font-size:9px}.total{font-size:16px;font-weight:bold}</style></head><body><h1>SNOWA</h1><h2>PHIẾU DEMO</h2><p>${esc(order.order_code)}<br>${new Date(order.created_at).toLocaleString('vi-VN')}</p><table>${order.items.map(l=>`<tr><td>${esc(l.product_name)}<br><small>${esc(l.variant_name||'')} · ${esc(l.note||'')}</small></td><td>×${l.quantity}</td><td>${money(l.total_price)}</td></tr>`).join('')}</table><p class="total">Tổng: ${money(order.total_amount)}</p><p>DỮ LIỆU MẪU · KHÔNG CÓ GIÁ TRỊ THANH TOÁN<br>Cảm ơn bạn đã ghé SNOWA!</p></body></html>`);doc.close();setTimeout(()=>{frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),1000);},150);
  };
  document.addEventListener('click',event=>{
    const a=event.target.closest('a');if(!a)return;const url=new URL(a.href,document.baseURI);
    if(url.pathname.endsWith('/reports.html')&&url.searchParams.has('demo_export')){event.preventDefault();event.stopImmediatePropagation();D.download();return;}
    if(a.matches('.od3-print-button')||url.searchParams.has('print')){
      event.preventDefault();event.stopImmediatePropagation();const params=new URLSearchParams(location.search),order=state.orders.find(o=>o.id===(url.searchParams.get('demo_order')||params.get('demo_order')))||snapshot.orders.find(o=>String(o.id)===(url.searchParams.get('order')||baseURI().pathname.split('/').pop()));if(order)D.print(order);return;
    }
    if(url.pathname.includes('/demo-api/')&&!a.matches('[data-ajax-filter-link]')){event.preventDefault();event.stopImmediatePropagation();const file=fileFor(routeFor(url));if(file)location.href=new URL(file,document.baseURI).href;else D.toast('Màn hình này cần dữ liệu và máy chủ Laravel. Các trang demo được mở từ menu bên trái.');}
  },true);
  document.addEventListener('DOMContentLoaded',()=>{
    overlayData(document);
    const params=new URLSearchParams(location.search),order=state.orders.find(o=>o.id===params.get('demo_order'));if(order)renderNewDetail(order);
    document.querySelectorAll('form[data-server-form]').forEach(form=>{const values=state.forms[window.snowaDemoSource+'|'+form.getAttribute('action')];if(!values)return;const groups={};values.forEach(([name,value])=>(groups[name]||=[]).push(value));Object.entries(groups).forEach(([name,values])=>{form.querySelectorAll('[name="'+CSS.escape(name)+'"]').forEach((input,index)=>{if(input.type==='checkbox'||input.type==='radio')input.checked=values.includes(input.value);else if(input.type!=='file')input.value=values[index]??values[0];});});});
    if(location.search&&!order)filterDocument(document,routeFor(location.href));
    document.querySelectorAll('[data-status-control]').forEach(control=>{const form=control.querySelector('form');if(!form)return;const stored=state.statuses[routeFor(form.action).pathname];if(stored===undefined)return;control.dataset.active=stored?'1':'0';const badge=control.querySelector('[data-status-indicator]'),label=control.querySelector('[data-status-label]'),button=control.querySelector('[data-status-button]');badge?.classList.toggle('is-active',stored);badge?.classList.toggle('is-inactive',!stored);if(label)label.textContent=stored?control.dataset.activeLabel:control.dataset.inactiveLabel;if(button)button.title=stored?control.dataset.deactivateLabel:control.dataset.activateLabel;});
    if(window.tinymce)window.tinymce.editors.forEach(editor=>{const textarea=document.getElementById(editor.id);if(!textarea)return;if(editor.initialized)editor.setContent(textarea.value);else editor.on('init',()=>editor.setContent(textarea.value));});
    D.ready=true;
  });
})();
