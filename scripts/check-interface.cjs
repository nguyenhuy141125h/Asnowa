const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'interface-manifest.json'),'utf8'));
for(const file of ['laravel-demo.js','laravel-demo-data.js'])new vm.Script(fs.readFileSync(path.join(root,'public/js',file),'utf8'),{filename:file});
const missing=[];
for(const file of Object.keys(manifest.pages)){
  const html=fs.readFileSync(path.join(root,file+'.html'),'utf8');
  assert.match(html,/<html lang="vi">/);assert.ok(!html.includes('http://snowa.demo/'),'Unconverted source URL in '+file);
  assert.ok(!html.includes('localhost:8888'),'Unconverted asset URL in '+file);
  assert.ok(!html.includes('cdn.tiny.cloud'),'Remote editor dependency in '+file);
  assert.ok(!/<(?:script|link)[^>]+(?:src|href)="https?:/.test(html),'Remote script/style in '+file);
  for(const m of html.matchAll(/(?:src|href)="(\.\/public\/[^"?]+)(?:\?[^" ]*)?"/g)){if(!fs.existsSync(path.join(root,m[1])))missing.push(file+': '+m[1]);}
}
assert.deepEqual([...new Set(missing)],[]);
const source=process.argv[2]||'C:/xampp/htdocs/laravelpro/snowa';let compared=0;
if(fs.existsSync(source))for(const folder of ['css','js'])for(const file of fs.readdirSync(path.join(source,'public/admin',folder))){
  const sourceFile=path.join(source,'public/admin',folder,file);if(!fs.statSync(sourceFile).isFile())continue;
  let original=fs.readFileSync(sourceFile);if(file==='admin-common.css')original=Buffer.from(original.toString('utf8').replace(/https:\/\/fonts\.googleapis\.com\/[^"']+/g,'../../vendor/fonts.css'));
  assert.equal(crypto.createHash('sha256').update(original).digest('hex'),crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'public/admin',folder,file))).digest('hex'),'Source asset differs: '+file);compared++;
}
console.log('PASS: '+Object.keys(manifest.pages).length+' exported pages, local dependencies, '+compared+' original CSS/JS files match Laravel (font URL localized).');
