const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.md':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
function createServer(){return http.createServer((req,res)=>{
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end('Bad request');return;}
  const filename=path.resolve(root,'.'+pathname.replace(/\/$/,'/index.html'));
  const rel=path.relative(root,filename);
  if(rel.startsWith('..')||path.isAbsolute(rel)||rel.split(/[\\/]/).some(x=>x.startsWith('.'))||!(path.extname(filename).toLowerCase() in types)){res.writeHead(404);res.end('Not found');return;}
  fs.readFile(filename,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data);});
});}
module.exports={createServer};
if(require.main===module){const server=createServer();server.listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('SNOWA demo: http://127.0.0.1:'+server.address().port));}
