// Smoke de API en entorno QA local aislado. No ejecuta mutaciones de negocio.
import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const commit = process.env.QA_COMMIT || '34fbf16dbd44eddd1c26395abf89669e78ef8ccc';
const targets = {'34fbf16dbd44eddd1c26395abf89669e78ef8ccc':'http://127.0.0.1:4000/api/v1','159c724d1f1d2af3692e16bf08e9cd09e3885a74':'http://127.0.0.1:4001/api/v1'};
const base = targets[commit];
if (!base) throw new Error('Referencia QA no autorizada');
if (process.env.QA_TEST_CONFIRM !== 'FIXTURE_DEMO_AUTORIZADO' || !process.env.QA_DEMO_PASSWORD) throw new Error('Requiere autorización local y contraseña demo en variable de proceso');
const results = [];
async function req(path, token, body) {
  const res = await fetch(base + path, {method: body ? 'POST' : 'GET', headers: {...(token ? {Authorization:'Bearer '+token}:{}), ...(body ? {'Content-Type':'application/json'}:{})}, ...(body ? {body:JSON.stringify(body)}:{}), redirect:'error', signal:AbortSignal.timeout(15000)});
  let data; try {data = await res.json()} catch {data = null}
  return {status:res.status, traceId:res.headers.get('x-trace-id'),data};
}
function record(id, r, expected, check=true, observations={}) {
  const status = r.status === expected && check ? 'PASS' : 'FAIL';
  results.push({id,expectedHttp:expected,observedHttp:r.status,status,traceId:r.traceId,observations});
  console.log(id,status,r.status);
}
async function login(email,role,site) {
  const r=await req('/auth/login',null,{email,password:process.env.QA_DEMO_PASSWORD});
  record('LOGIN-'+site,r,201,typeof r.data?.accessToken==='string');
  if(r.status!==201 || !r.data?.accessToken) throw new Error('Login demo falló: '+site);
  const token=r.data.accessToken; const profile=await req('/users/me',token);
  const match=profile.data?.role===role && profile.data?.siteId===site;
  record('PROFILE-'+site,profile,200,match,{roleMatches:profile.data?.role===role,siteMatches:profile.data?.siteId===site});
  if(!match) throw new Error('Perfil no corresponde a fixture');
  return token;
}
let executionError=null;
try {
  const health=await req('/health/live'); record('HEALTH-LIVE',health,200,health.data?.status==='ok');
  const ready=await req('/health/ready'); const checks=ready.data?.checks; record('HEALTH-READY',ready,200,ready.data?.status==='ready' && ['postgres','redis','rabbitmq'].every(x=>checks?.[x]?.status==='up'),{postgres:checks?.postgres?.status,redis:checks?.redis?.status,rabbitmq:checks?.rabbitmq?.status});
  record('AUTH-NO-TOKEN',await req('/users/me'),401);
  const mch=await login('gerente.mch@aureakakao.ec','GERENTE_SEDE','SEDE-MCH');
  const uio=await login('gerente.uio@aureakakao.ec','GERENTE_SEDE','SEDE-UIO');
  const qr='/erp/batches/QR-DEMO-CONC-001';
  record('H04-QR-OWN-SITE',await req(qr,mch),200);
  record('H04-QR-CROSS-SITE',await req(qr,uio),403);
  const k='/erp/kardex?warehouse_id=BOD-MCH-A';
  record('H04-KARDEX-OWN-SITE',await req(k,mch),200);
  record('H04-KARDEX-CROSS-SITE',await req(k,uio),403);
  record('QA05-DASHBOARD-CROSS-SITE',await req('/dashboard/kpis?site_id=SEDE-MCH',uio),403);
  record('QA08-AI-TOOLS-CROSS-SITE',await req('/ai-tools/kpis?site_id=SEDE-MCH',uio),403);
  const pub=await req('/public/batches/QR-DEMO-CONC-001');
  const keys=(obj)=>obj && typeof obj==='object'?Object.entries(obj).flatMap(([k,v])=>[k,...keys(v)]):[];
  const financial=keys(pub.data).filter(k=>/cost|price|margin|revenue|precio|costo/i.test(k));
  record('PUBLIC-QR',pub,200,pub.data?.qrCode==='QR-DEMO-CONC-001' && !financial.length,{financialFieldsPresent:financial.length>0});
  const kpis=await req('/dashboard/kpis?site_id=SEDE-MCH',mch); const selected=Array.isArray(kpis.data?.kpis)?kpis.data.kpis.filter(x=>['KPI-03','KPI-05','KPI-08','KPI-09','KPI-10'].includes(x.code)).map(({code,value,hasData,denominator})=>({code,value,hasData,denominator})):[];
  const climate=selected.find(x=>x.code==='KPI-09');
  record('H02-KPI09-NO-SAMPLES',kpis,200,climate?.hasData===false && climate.denominator===0 && climate.value!==100,{kpis:selected});
} catch(e) { executionError=e.message; console.log('Execution stopped:',executionError); }
const report={runId:randomUUID(),timestamp:new Date().toISOString(),commit,environment:'QA local loopback; demo seed; sin mutaciones de negocio',results,executionError};
await writeFile(process.env.QA_REPORT_PATH||('smoke-'+report.runId+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('PASS',results.filter(x=>x.status==='PASS').length,'FAIL',results.filter(x=>x.status==='FAIL').length);
if(executionError||results.some(x=>x.status==='FAIL')) process.exitCode=1;