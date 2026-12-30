import { spawnSync } from 'node:child_process';
import { writeFile, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const targets = {'34fbf16dbd44eddd1c26395abf89669e78ef8ccc':'http://127.0.0.1:4000/api/v1','159c724d1f1d2af3692e16bf08e9cd09e3885a74':'http://127.0.0.1:4001/api/v1','c6f2361301fbd0c768e5b82469f2a2610675c2d8':'http://127.0.0.1:4002/api/v1'};
const base=targets[process.env.QA_COMMIT];
if(!base)throw Error('Unknown QA commit/isolated target');
const site = 'SEDE-MCH', warehouse = 'BOD-MCH-A', qr = 'QR-DEMO-CONC-001', customer = 'CLI-B2B-001';
const runId = randomUUID();
const folder = dirname(fileURLToPath(import.meta.url));
const evidence = resolve(folder, '../evidence');
if (process.env.QA_TEST_CONFIRM !== 'FIXTURE_DEMO_AUTORIZADO' || !process.env.QA_DEMO_PASSWORD || !process.env.QA_COMMIT) {
  throw Error('Requires explicit demo confirmation, password and deployed commit.');
}
const start = new Date().toISOString();
const login = await fetch(base+'/auth/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:'gerente.mch@aureakakao.ec',password:process.env.QA_DEMO_PASSWORD}),redirect:'error',signal:AbortSignal.timeout(15000)});
if (login.status !== 201) throw Error('Demo login failed: '+login.status);
const token = (await login.json()).accessToken;
async function get(path) {
  const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
  if (r.status!==200) throw Error('GET '+path+' HTTP '+r.status);
  return r.json();
}
const me=await get('/users/me');
if(me.role!=='GERENTE_SEDE'||me.siteId!==site)throw Error('Unexpected demo account role/site');
const ready=await get('/health/ready');
if(ready.status!=='ready')throw Error('Backend not ready');
async function snapshot() {
  const b=await get('/erp/batches/'+qr);
  const stock=b.inventoryStocks.find(s=>s.warehouseId===warehouse);
  if(!stock||stock.warehouse.siteId!==site)throw Error('Fixture mismatch');
  const sales=(await get('/erp/sales')).filter(s=>s.items?.some(i=>i.batchId===b.id));
  const kardex=await get('/erp/kardex?warehouse_id='+warehouse+'&batch_id='+encodeURIComponent(b.id)+'&limit=200');
  return {batchId:b.id,qty:Number(stock.qtyOnHand),status:b.status,blocked:stock.warehouse.dispatchBlocked,sales,kardex};
}
const before=await snapshot();
const clients=await get('/crm/customers');
if(before.qty!==5||before.status!=='DISPONIBLE'||before.blocked!==false||before.kardex.total!==0||before.sales.length!==0||!clients.some(c=>c.code===customer))throw Error('Fixture not pristine: stop; do not reset automatically');
const summaryPath=resolve(evidence,'k6-concurrencia-'+runId+'.json');
const childEnv={...process.env,QA_API_BASE:base,QA_TOKEN:token,QA_SITE_ID:site,QA_WAREHOUSE_ID:warehouse,QA_BATCH_QR:qr,QA_CUSTOMER_ID:customer,QA_RUN_ID:runId};
delete childEnv.QA_DEMO_PASSWORD;
const k6=spawnSync(process.env.QA_K6_EXE||'k6',['run','--summary-export',summaryPath,resolve(folder,'concurrencia-inventario.js')],{env:childEnv,stdio:'inherit',timeout:120000});
const report={runId,start,end:new Date().toISOString(),commit:process.env.QA_COMMIT,environment:'isolated local demo, loopback',fixture:{site,warehouse,qr,customer},before:{qty:before.qty,status:before.status,blocked:before.blocked,sales:before.sales.length,kardex:before.kardex.total},k6ExitCode:k6.status,summaryFile:'k6-concurrencia-'+runId+'.json'};
try {
 const after=await snapshot();
 const sales=after.sales.filter(s=>s.idempotencyKey?.startsWith('qa-'+runId+'-'));
 const ids=new Set(sales.map(s=>s.id));
 const moves=after.kardex.items.filter(m=>ids.has(m.referenceId));
 report.after={qty:after.qty,salesForRun:sales.length,salesTotal:after.sales.length,kardexTotal:after.kardex.total,matchedMovements:moves.length,distinctSaleReferences:new Set(moves.map(m=>m.referenceId)).size,deltas:moves.map(m=>Number(m.qtyDelta)),balances:moves.map(m=>Number(m.balanceAfter)).sort((a,b)=>a-b),types:moves.map(m=>m.movementType),confirmedSales:sales.filter(s=>s.status==='CONFIRMADA').length,invoicedSales:sales.filter(s=>s.status==='FACTURADA'&&s.invoice?.status==='EMITIDA'&&s.invoice.salesOrderId===s.id).length,validSaleItems:sales.filter(s=>s.items?.length===1&&Number(s.items[0].qty)===1&&s.items[0].batchId===after.batchId).length};
 const a=report.after;
 report.postconditionsPassed=a.qty===0&&a.salesForRun===5&&a.salesTotal===5&&a.confirmedSales+a.invoicedSales===5&&a.validSaleItems===5&&a.kardexTotal===5&&a.matchedMovements===5&&a.distinctSaleReferences===5&&a.deltas.every(x=>x===-1)&&a.types.every(x=>x==='SALIDA_VENTA')&&a.balances.join(',')==='0,1,2,3,4';
 const summary=JSON.parse(await readFile(summaryPath,'utf8'));
 const metric=(name)=>summary.metrics?.[name];
 report.metrics=Object.fromEntries(['sale_attempts','sales_201','sales_409','stock_conflicts','sales_unexpected','final_stock_zero','sale_latency_ms'].map(n=>[n,metric(n)]));
} catch(e){report.verificationError=e.message;report.postconditionsPassed=false;}
report.result=k6.status===0&&report.postconditionsPassed?'PASS':'FAIL';
await writeFile(resolve(evidence,'k6-postconditions-'+runId+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('Postconditions:',JSON.stringify(report.after),'Result:',report.result);
if(report.result!=='PASS')process.exitCode=1;