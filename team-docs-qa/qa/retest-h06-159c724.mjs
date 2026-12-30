import { writeFile } from 'node:fs/promises';
const base='http://127.0.0.1:4001/api/v1', commit='159c724d1f1d2af3692e16bf08e9cd09e3885a74';
if(process.env.QA_TEST_CONFIRM!=='FIXTURE_DEMO_AUTORIZADO'||!process.env.QA_DEMO_PASSWORD)throw Error('Requiere autorizacion de fixture aislado');
const checks=[]; let error=null;
async function req(path,token,body){
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
 let data;try{data=await r.json()}catch{data=null}
 return {http:r.status,data,trace:r.headers.get('x-trace-id')};
}
function check(id,ok,observed){checks.push({id,result:ok?'PASS':'FAIL',observed});console.log(id,ok?'PASS':'FAIL');if(!ok)throw Error('Fallo en '+id);}
async function login(email,role,site){
 const r=await req('/auth/login',null,{email,password:process.env.QA_DEMO_PASSWORD});
 if(r.http!==201||!r.data?.accessToken)throw Error('Login demo fallido');
 const token=r.data.accessToken, me=await req('/users/me',token);
 if(me.http!==200||me.data?.role!==role||(site&&me.data?.siteId!==site))throw Error('Perfil demo incorrecto');
 return token;
}
async function batch(qr,t){const r=await req('/erp/batches/'+qr,t);return {http:r.http,status:r.data?.status,stocks:(r.data?.inventoryStocks||[]).map(x=>({warehouse:x.warehouseId,qty:Number(x.qtyOnHand)}))};}
const qty=(b,w)=>b.stocks.find(x=>x.warehouse===w)?.qty;
try{
 const mch=await login('gerente.mch@aureakakao.ec','GERENTE_SEDE','SEDE-MCH');
 const gg=await login('gerencia@aureakakao.ec','GERENTE_GENERAL');
 const auditor=await login('auditor@aureakakao.ec','AUDITOR');
 const qr='QR-MCH-QUAR-001', web='QR-MCH-WEB-001', conc='QR-DEMO-CONC-001';
 const before=await batch(qr,mch), wb=await batch(web,mch), cb=await batch(conc,mch);
 check('QUARANTINE-FIXTURE',before.http===200&&before.status==='CUARENTENA_CALIDAD'&&qty(before,'BOD-MCH-B')===25,before);
 check('WEB-FIXTURE',wb.http===200&&wb.status==='DISPONIBLE'&&qty(wb,'BOD-MCH-B')===50,wb);
 check('CONCURRENCY-FIXTURE',cb.http===200&&cb.status==='DISPONIBLE'&&qty(cb,'BOD-MCH-A')===5,cb);
 const release=await req('/erp/batches/'+qr+'/request-release',mch,{reason:'QA demo: retest independiente liberacion de cuarentena 159c724'});
 const code=release.data?.approvalCode;
 check('REQUEST-RELEASE',release.http===201&&typeof code==='string'&&code.length>0,{http:release.http,approvalCode:code});
 const ap='/approvals/'+encodeURIComponent(code);
 let a=await req(ap,mch);
 check('APPROVAL-PENDING',a.http===200&&a.data?.status==='PENDIENTE'&&a.data?.approvalType==='LIBERACION_CUARENTENA',{http:a.http,status:a.data?.status,type:a.data?.approvalType});
 const deny=await req(ap+'/decide',mch,{decision:'APROBADA'});
 a=await req(ap,mch);
 check('SOD-DENIED',deny.http===403&&a.data?.status==='PENDIENTE',{http:deny.http,status:a.data?.status,traceId:deny.trace});
 const audit=await req('/audit/logs?action=ACCESS_DENIED&trace_id='+encodeURIComponent(deny.trace||''),auditor);
 check('SOD-AUDIT',typeof deny.trace==='string'&&deny.trace!=='unknown'&&deny.data?.trace_id===deny.trace&&audit.http===200&&(audit.data?.items||[]).filter(x=>x.action==='ACCESS_DENIED'&&x.traceId===deny.trace).length===1,{http:audit.http,traceId:deny.trace});
 const bb=await batch(qr,mch);check('STILL-QUARANTINED',bb.status==='CUARENTENA_CALIDAD',bb);
 const approve=await req(ap+'/decide',gg,{decision:'APROBADA',decisionNote:'QA demo: verificacion de workflow por gerente general'});
 check('APPROVAL-GG',approve.http===201,{http:approve.http,traceId:approve.trace});
 a=await req(ap,mch);check('APPROVAL-FINAL',a.http===200&&a.data?.status==='APROBADA',{http:a.http,status:a.data?.status});
 const after=await batch(qr,mch);check('RELEASED-STOCK',after.http===200&&after.status==='DISPONIBLE'&&qty(after,'BOD-MCH-B')===25,after);
 const wa=await batch(web,mch), ca=await batch(conc,mch);
 check('OTHER-FIXTURES-UNCHANGED',JSON.stringify(wa)===JSON.stringify(wb)&&JSON.stringify(ca)===JSON.stringify(cb),{web:wa,concurrency:ca});
}catch(e){error=e.message;console.log('DETENIDO',error)}
await writeFile(process.env.QA_REPORT_PATH||'retest-h06.json',JSON.stringify({commit,timestamp:new Date().toISOString(),environment:base,checks,error,scope:'API local demo, sin biometria fisica ni UI'},null,2)+'\n',{flag:'wx'});
if(error||checks.length!==12)process.exitCode=1;