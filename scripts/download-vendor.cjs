const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..'),vendor=path.join(root,'public/vendor');
fs.mkdirSync(vendor,{recursive:true});
const ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
async function download(url,file){if(fs.existsSync(file))return;const response=await fetch(url,{headers:{'User-Agent':ua},signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error(response.status+' '+url);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(await response.arrayBuffer()));}
async function main(){
  await Promise.all([
    download('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css',path.join(vendor,'fontawesome/css/all.min.css')),
    ...['fa-brands-400','fa-regular-400','fa-solid-900'].flatMap(name=>['woff2','ttf'].map(ext=>download('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/webfonts/'+name+'.'+ext,path.join(vendor,'fontawesome/webfonts',name+'.'+ext)))),
    download('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',path.join(vendor,'qrcode.min.js')),
    download('https://registry.npmjs.org/tinymce/-/tinymce-5.10.9.tgz',path.join(root,'.export-cache/tinymce.tgz'))
  ]);
  const urls=[
    'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Quicksand:wght@400;500;600;700&display=swap',
    'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap'
  ];
  const css=[];for(const url of urls){const response=await fetch(url,{headers:{'User-Agent':ua},signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('Font CSS '+response.status);css.push(await response.text());}
  const all=css.join('\n'),fontURLs=[...new Set([...all.matchAll(/https:\/\/fonts\.gstatic\.com\/[^)\s]+/g)].map(m=>m[0]))];
  for(let start=0;start<fontURLs.length;start+=8)await Promise.all(fontURLs.slice(start,start+8).map((url,i)=>download(url,path.join(vendor,'fonts','font-'+(start+i)+'.woff2'))));
  let local=all; fontURLs.forEach((url,index)=>{local=local.split(url).join('./fonts/font-'+index+'.woff2');});fs.writeFileSync(path.join(vendor,'fonts.css'),local);
  console.log('Local vendors: Font Awesome 6.5.2, QRCode.js 1.0.0, TinyMCE 5.10.9 and '+fontURLs.length+' font subsets.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
