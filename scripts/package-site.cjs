const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.site');
fs.mkdirSync(out,{recursive:true});
for(const file of fs.readdirSync(root).filter(file=>file.endsWith('.html')||file==='interface-manifest.json'||file==='.nojekyll'))fs.copyFileSync(path.join(root,file),path.join(out,file));
for(const directory of ['public','demo-snapshots'])fs.cpSync(path.join(root,directory),path.join(out,directory),{recursive:true});
console.log('Static demo packaged in .site; Laravel fixture database, caches and tooling are excluded.');
