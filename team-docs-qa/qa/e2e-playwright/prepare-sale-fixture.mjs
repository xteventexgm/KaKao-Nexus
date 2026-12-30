import {writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
const base='http://127.0.0.1:4000/api/v1';
if(process.env.QA_TEST_CONFIRM!=='FIXTURE_DEMO_AUTORIZADO'||!process.env.QA_DEMO_PASSWORD)throw Error('Requires demo authorization');
const runId=randomUUID(),qr='QR-QA-WEB-'+runId.slice(0,8).toUpperCase(),warehouse='BOD-MCH-A',site='SEDE-MCH',customer='CLI-B2B-001';
const record={runId,timestamp:new Date().toISOString(),backendCommit:'34fbf16',environment:'isolated local demo; simulated reception, no physical proof',fixture:{qr,warehouse,site,customer},steps:[]};
let token;
async function req(path,body,key){
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(path!=='/auth/login')record.steps.push({path,method:body?'POST':'GET',status:r.status});
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 return r.json();
}
try{
 const l=await req('/auth/login',{email:'gerente.mch@aureakakao.ec',password:process.env.QA_DEMO_PASSWORD});token=l.accessToken;
 const me=await req('/users/me');if(me.role!=='GERENTE_SEDE'||me.siteId!==site)throw Error('Profile mismatch');
 const original=await req('/erp/batches/QR-DEMO-CONC-001');
 if(original.inventoryStocks.find(s=>s.warehouseId===warehouse)?.warehouse?.dispatchBlocked!==false)throw Error('Warehouse blocked');
 const suppliers=await req('/scm/suppliers'),supplier=suppliers.find(s=>s.code==='PROV-ORO-001');if(!supplier)throw Error('Missing demo supplier');
 const customers=await req('/crm/customers');if(!customers.some(c=>c.code===customer))throw Error('Missing demo customer');
 const batch=await req('/erp/batches',{productId:original.productId,qrCode:qr,originFarm:'FIXTURE QA SIMULADO - NO COMERCIAL',harvestDate:'2026-12-29',expiryDate:'2027-12-29'});
 const po=await req('/scm/purchase-orders',{siteId:site,supplierId:supplier.id,notes:'QA-01 fixture demo '+runId,items:[{productId:original.productId,qtyOrdered:2,unitCost:1}]},'qa-web-fixture-'+runId);
 record.purchaseOrder={number:po.purchaseOrder?.poNumber,status:po.purchaseOrder?.status,total:Number(po.purchaseOrder?.totalAmount)};
 if(po.purchaseOrder?.status!=='APROBADA'||po.purchaseOrder.items.length!==1)throw Error('Unexpected PO state');
 const reception=await req('/scm/receptions',{purchaseOrderId:po.purchaseOrder.id,notes:'Recepcion SIMULADA para fixture QA-01; sin evidencia fisica',items:[{purchaseItemId:po.purchaseOrder.items[0].id,warehouseId:warehouse,qtyReceived:2,batchId:batch.id}]});
 record.reception={status:reception.purchaseOrderStatus,complete:reception.isComplete,documentProvided:false};
 const b=await req('/erp/batches/'+qr),stock=b.inventoryStocks.find(s=>s.warehouseId===warehouse);
 record.preflight={qty:Number(stock?.qtyOnHand),status:b.status,blocked:stock?.warehouse?.dispatchBlocked,movementTypes:b.stockMovements.map(m=>m.movementType),originalFixtureStock:Number(original.inventoryStocks.find(s=>s.warehouseId===warehouse)?.qtyOnHand)};
 record.result=record.preflight.qty===2&&record.preflight.status==='DISPONIBLE'&&record.preflight.blocked===false&&record.reception.complete===true?'PASS':'FAIL';
}catch(e){record.error=e.message;record.result='FAIL';}
await writeFile(resolve('../evidence','web-sale-fixture-'+runId+'.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(record,null,2));if(record.result!=='PASS')process.exitCode=1;