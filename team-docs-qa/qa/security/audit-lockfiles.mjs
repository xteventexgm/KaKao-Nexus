import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const project=dirname(root);
const cli=process.env.QA_NPM_CLI||'C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js';
const components=[
 {name:'backend',ref:'34fbf16',dir:resolve(project,'entorno QA backend 34fbf16/team-core/backend')},
 {name:'web',ref:'d2111b4',dir:resolve(project,'entorno QA web d2111b4/team-core/web')},
 {name:'mobile',ref:'d2111b4',dir:resolve(root,'team-core/mobile')},
 {name:'qa-playwright',ref:'c5b4081',dir:resolve(root,'team-docs-qa/qa/e2e-playwright')}
];
function run(dir,extra){
 return new Promise((done)=>{
  let stdout='';const p=spawn(process.execPath,[cli,'audit','--package-lock-only','--json','--fetch-retries=0','--fetch-timeout=25000',...extra],{cwd:dir,windowsHide:true,stdio:['ignore','pipe','ignore']});
  p.stdout.on('data',d=>stdout+=d);p.on('error',e=>done({exitCode:null,error:e.code||'spawn failed'}));
  p.on('close',code=>{try{const j=JSON.parse(stdout);if(!j.metadata?.vulnerabilities) return done({exitCode:code,error:j.error?.code||'audit response unavailable'});const packages=Object.entries(j.vulnerabilities||{}).map(([name,v])=>({name,severity:v.severity,direct:v.isDirect,range:v.range,via:v.via.map(x=>typeof x==='string'?{dependency:x}:{source:x.source,title:x.title,url:x.url,severity:x.severity,range:x.range}),fixAvailable:v.fixAvailable}));done({exitCode:code,counts:j.metadata.vulnerabilities,packages});}catch{done({exitCode:code,error:'unparseable audit output'});}});
 });
}
const timestamp=new Date().toISOString();
const results=await Promise.all(components.map(async c=>{
 try {
  const lock=await readFile(resolve(c.dir,'package-lock.json'));const sha256=createHash('sha256').update(lock).digest('hex');
  const full=await run(c.dir,[]),production=await run(c.dir,['--omit=dev']);
  const unchanged=sha256===createHash('sha256').update(await readFile(resolve(c.dir,'package-lock.json'))).digest('hex');
  console.log(c.name,JSON.stringify({full:full.counts||full.error,production:production.counts||production.error,unchanged}));
  return {component:c.name,ref:c.ref,lockSha256:sha256,unchanged,full,production};
 }catch(e){return {component:c.name,ref:c.ref,error:e.code||'audit failed'};}
}));
const report={timestamp,method:'npm audit --package-lock-only --json; full and --omit=dev; advisory registry results, no fixes',results};
await writeFile(resolve(root,'team-docs-qa/qa/evidence/npm-audit-2026-12-29.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});