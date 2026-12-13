'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/desempenho-recursos.json'),'utf8'));
const references=new Set();
for(const item of manifest.paginas){
 const file=path.join(root,item.arquivo),html=fs.readFileSync(file,'utf8');
 // O limite permite pequenas correções sem perder o ganho de carregamento.
 assert.ok(Buffer.byteLength(html)<item.antes_bytes*0.85,item.arquivo+': redução mínima de 15%');
 for(const match of html.matchAll(/new URL\("(\.\.\/)?assets\/documentos\/([a-f0-9]+\.webp)", document\.baseURI\)\.href/g)){
  const relative=(match[1]||'')+'assets/documentos/'+match[2];
  const target=path.resolve(path.dirname(file),relative);
  assert.ok(fs.existsSync(target),item.arquivo+': recurso presente');
  references.add(path.relative(root,target).split(path.sep).join('/'));
 }
 let index=0;
 for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
  if(/\bsrc\s*=/.test(match[1])||/\btype\s*=\s*["'](?:application\/ld\+json|application\/json|module)/i.test(match[1]))continue;
  new vm.Script(match[2],{filename:item.arquivo+':script'+(++index)});
 }
}
assert.equal(references.size,Object.keys(manifest.assets).length,'todos os recursos externos são referenciados');
for(const [name,item] of Object.entries(manifest.assets)){
 const bytes=fs.readFileSync(path.join(root,name));
 assert.equal(bytes.toString('ascii',0,4),'RIFF',name+': contêiner válido');
 assert.equal(bytes.toString('ascii',8,12),'WEBP',name+': formato válido');
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item.sha256,name+': integridade');
}
console.log('PASS — redução de peso, sintaxe JavaScript e integridade dos '+references.size+' recursos compartilhados');
