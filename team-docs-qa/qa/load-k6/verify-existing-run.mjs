import { readFile, writeFile } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const targets={'34fbf16dbd44eddd1c26395abf89669e78ef8ccc':'http://127.0.0.1:4000/api/v1','159c724d1f1d2af3692e16bf08e9cd09e3885a74':'http://127.0.0.1:4001/api/v1','c6f2361301fbd0c768e5b82469f2a2610675c2d8':'http://127.0.0.1:4002/api/v1'};
const base=targets[process.env.QA_COMMIT];
if(!base)throw Error('Unknown QA commit/isolated target');
const runId=process.argv[2];
if(!/^[0-9a-f-]{36}$/.test(runId||'')||process.env.QA_TEST_CONFIRM!=='FIXTURE_DEMO_AUTORIZADO'||!process.env.QA_DEMO_PASSWORD||!process.env.QA_COMMIT)throw Error('Requires local demo authorization, run ID and deployed commit.');
const evidence=resolve(dirname(fileURLToPath(import.meta.url)),'../evidence');
const original=JSON.parse(await readFile(resolve(evidence,'k6-postconditions-'+runId+'.json'),'utf8'));
if(original.runId!==runId||original.commit!==process.env.QA_COMMIT)throw Error('Run or deployed version mismatch');
const metrics=JSON.parse(await readFile(resolve(evidence,'k6-concurrencia-'+runId+'.json'),'utf8')).metrics;
const l=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'gerente.mch@aureakakao.ec',password:process.env.QA_DEMO_PASSWORD}),redirect:'error',signal:AbortSignal.timeout(15000)});
if(l.status!==201)throw Error('Login failed');const token=(await l.json()).accessToken;
async function get(path){const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});if(r.status!==200)throw Error('Read failed: '+path+' '+r.status);return r.json();}
const me=await get('/users/me');
const {site,warehouse,qr}=original.fixture;
if(me.role!=='GERENTE_SEDE'||me.siteId!==site)throw Error('Role/site mismatch');
const batch=await get('/erp/batches/'+encodeURIComponent(qr));
const row=batch.inventoryStocks.find(s=>s.warehouseId===warehouse);
if(row?.warehouse?.siteId!==site)throw Error('Fixture mismatch');
const all=await get('/erp/sales'),sales=all.filter(s=>s.idempotencyKey?.startsWith('qa-'+runId+'-'));
const ids=new Set(sales.map(s=>s.id));
const invoiceList=await get('/erp/invoices'),invoices=invoiceList.filter(i=>ids.has(i.salesOrderId));
const kardex=await get('/erp/kardex?warehouse_id='+encodeURIComponent(warehouse)+'&batch_id='+encodeURIComponent(batch.id)+'&limit=200');
const moves=kardex.items.filter(m=>ids.has(m.referenceId));
const report={runId,timestamp:new Date().toISOString(),commit:original.commit,originalResult:original.result,method:'read-only business queries; no replay or new sales',checks:{
  originalK6Exit0:original.k6ExitCode===0,
  k6Counts:metrics.sale_attempts?.count===30&&metrics.sales_201?.count===5&&metrics.sales_409?.count===25&&metrics.stock_conflicts?.count===25&&metrics.sales_unexpected?.count===0&&metrics.final_stock_zero?.value===1,
  initialFixture:original.before.qty===5&&original.before.sales===0&&original.before.kardex===0,
  finalStockZero:Number(row.qtyOnHand)===0,
  fiveUniqueOrders:sales.length===5&&all.filter(s=>s.items?.some(i=>i.batchId===batch.id)).length===5&&ids.size===5,
  fiveValidOrderItems:sales.length===5&&sales.every(s=>s.items?.length===1&&Number(s.items[0].qty)===1&&s.items[0].batchId===batch.id),
  validOrderStates:sales.length===5&&sales.every(s=>s.status==='CONFIRMADA'||(s.status==='FACTURADA'&&invoices.some(i=>i.salesOrderId===s.id&&i.status==='EMITIDA'))),
  fiveIssuedInvoices:invoices.length===5&&new Set(invoices.map(i=>i.salesOrderId)).size===5&&invoices.every(i=>i.status==='EMITIDA'),
  fiveMatchedMovements:kardex.total===5&&moves.length===5&&new Set(moves.map(m=>m.referenceId)).size===5&&moves.every(m=>m.movementType==='SALIDA_VENTA'&&Number(m.qtyDelta)===-1&&m.batchId===batch.id),
  balancesConsistent:moves.map(m=>Number(m.balanceAfter)).sort((a,b)=>a-b).join(',')==='0,1,2,3,4'
},observed:{statusCounts:Object.fromEntries([...new Set(sales.map(s=>s.status))].map(s=>[s,sales.filter(x=>x.status===s).length])),invoiceCount:invoices.length,stock:Number(row.qtyOnHand),sales:sales.length,kardex:moves.length,saleP95Ms:metrics.sale_latency_ms?.['p(95)']}};
report.result=Object.values(report.checks).every(Boolean)?'PASS':'FAIL';
await writeFile(resolve(evidence,'k6-readonly-retest-'+runId+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
if(report.result!=='PASS')process.exitCode=1;