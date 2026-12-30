import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const commit='159c724d1f1d2af3692e16bf08e9cd09e3885a74';
const base='http://127.0.0.1:4001/api/v1';
if (process.env.QA_TEST_CONFIRM!=='FIXTURE_DEMO_AUTORIZADO'||!process.env.QA_DEMO_PASSWORD) throw Error('Solo fixtures QA autorizados');
const results=[], cors=[], seen=new Set();
async function req(path,token,method='GET',body,extra={}) {
  const res=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...extra},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
  let data; try{data=await res.json()}catch{data=null}
  return {status:res.status,trace:res.headers.get('x-trace-id'),origin:res.headers.get('access-control-allow-origin'),data};
}
async function login(email,role,site) {
  const r=await req('/auth/login',null,'POST',{email,password:process.env.QA_DEMO_PASSWORD});
  if(r.status!==201||!r.data?.accessToken) throw Error('Login demo fallido: '+role);
  const token=r.data.accessToken;
  const me=await req('/users/me',token);
  if(me.status!==200||me.data?.role!==role||(site&&me.data?.siteId!==site))throw Error('Perfil demo incorrecto');
  return {token,id:me.data.id};
}
let error=null;
try {
  const uio=await login('gerente.uio@aureakakao.ec','GERENTE_SEDE','SEDE-UIO');
  const mch=await login('gerente.mch@aureakakao.ec','GERENTE_SEDE','SEDE-MCH');
  const auditor=await login('auditor@aureakakao.ec','AUDITOR');
  const approval='/approvals/APR-2027-0042';
  const before=await req(approval,mch.token);
  if(before.status!==200||before.data?.requestedBy!==mch.id||before.data?.status!=='PENDIENTE')throw Error('Aprobacion demo no cumple precondiciones');
  const scenarios=[
    ['H04-QR-CROSS-SITE','/erp/batches/QR-DEMO-CONC-001',uio.token],
    ['H04-KARDEX-CROSS-SITE','/erp/kardex?warehouse_id=BOD-MCH-A',uio.token],
    ['QA05-DASHBOARD-CROSS-SITE','/dashboard/kpis?site_id=SEDE-MCH',uio.token],
    ['QA08-AI-TOOLS-CROSS-SITE','/ai-tools/kpis?site_id=SEDE-MCH',uio.token],
    ['QA-05-CROSS-SEDE','/dashboard/kpis?site_id=SEDE-MCH',uio.token],
    ['QA-08-AI-TOOL-CROSS-SEDE','/ai-tools/kpis?site_id=SEDE-MCH',uio.token],
    ['QA-06-AUDITOR-POST','/erp/products',auditor.token,'POST',{sku:'QA-'+randomUUID(),name:'PRODUCTO DEMO QA',category:'QA_TEST',unitCostUsd:1,unitPriceUsd:1}],
    ['QA-07-SOD',approval+'/decide',mch.token,'POST',{decision:'APROBADA',verificationMethod:'WEB',decisionNote:'Retest SoD QA demo'}]
  ];
  for(const [id,path,token,method='GET',body] of scenarios){
    const r=await req(path,token,method,body);
    const valid=typeof r.trace==='string'&&/^[A-Za-z0-9._:-]{1,128}$/.test(r.trace)&&r.trace.toLowerCase()!=='unknown';
    const unique=valid&&!seen.has(r.trace); if(valid)seen.add(r.trace);
    let matches=0, auditStatus=null;
    if(valid){
      const a=await req('/audit/logs?action=ACCESS_DENIED&trace_id='+encodeURIComponent(r.trace),auditor.token);
      auditStatus=a.status; matches=(a.data?.items||[]).filter(x=>x.action==='ACCESS_DENIED'&&x.traceId===r.trace).length;
    }
    const sameBody=valid&&r.data?.trace_id===r.trace;
    const postcondition=id!=='QA-07-SOD'||(await req(approval,mch.token)).data?.status==='PENDIENTE';
    const pass=r.status===403&&valid&&unique&&sameBody&&auditStatus===200&&matches===1&&postcondition;
    results.push({id,status:r.status,traceId:r.trace,bodyTraceMatches:sameBody,unique,auditStatus,auditMatches:matches,postcondition,result:pass?'PASS':'FAIL'});
    console.log(id,pass?'PASS':'FAIL','HTTP',r.status,'auditMatches',matches);
  }
  for(const [id,origin,expected] of [['CORS-LOOPBACK','http://127.0.0.1:3000',true],['CORS-UNAPPROVED','https://qa-unapproved.invalid',false]]){
    for(const method of ['GET','OPTIONS']){
      const r=await req('/health/live',null,method,undefined,{Origin:origin,...(method==='OPTIONS'?{'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}:{})});
      const pass=expected?(r.status>=200&&r.status<300&&r.origin===origin):(r.status<500&&r.origin===null);
      cors.push({id,method,status:r.status,allowOrigin:r.origin,result:pass?'PASS':'FAIL'});
      console.log(id,method,pass?'PASS':'FAIL',r.status);
    }
  }
}catch(e){error=e.message;console.log('Ejecucion detenida:',error);}
const report={commit,timestamp:new Date().toISOString(),environment:base,results,cors,error};
await writeFile(process.env.QA_REPORT_PATH||'h07-'+randomUUID()+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
if(error||results.length!==8||cors.length!==4||[...results,...cors].some(x=>x.result!=='PASS'))process.exitCode=1;