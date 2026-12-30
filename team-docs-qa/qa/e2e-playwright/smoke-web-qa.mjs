import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
if(process.env.QA_TEST_CONFIRM!=='FIXTURE_DEMO_AUTORIZADO'||!process.env.QA_DEMO_PASSWORD)throw Error('Local demo only');
const base='http://localhost:3000', api='http://localhost:4000/api/v1';
const report={timestamp:new Date().toISOString(),webCommit:'d2111b4',backendCommit:'34fbf16',environment:'local QA, read-only business data',checks:[],indicators:[]};
const b=await chromium.launch({headless:true,timeout:15000});
try{
 const page=await b.newPage({viewport:{width:1600,height:1000},reducedMotion:'reduce'});
 page.setDefaultTimeout(60000);
 const r=await page.goto(base+'/login');
 report.checks.push({id:'WEB-LOGIN-PAGE',http:r.status(),result:r.status()===200?'PASS':'FAIL'});
 await page.locator('#email').fill('gerente.mch@aureakakao.ec');
 await page.locator('#password').fill(process.env.QA_DEMO_PASSWORD);
 const login=page.waitForResponse(r=>r.url()===api+'/auth/login'&&r.request().method()==='POST');
 const kpis=page.waitForResponse(r=>r.url().startsWith(api+'/dashboard/kpis')&&r.request().method()==='GET');
 await page.getByRole('button',{name:/Iniciar sesi/i}).click();
 const lr=await login;report.checks.push({id:'WEB-LOGIN-API',http:lr.status(),result:lr.status()===201?'PASS':'FAIL'});
 await page.waitForURL('**/dashboard');
 await page.getByRole('heading',{name:'Centro Gerencial'}).waitFor();
 report.checks.push({id:'WEB-DASHBOARD-NAV',result:'PASS'});
 const kr=await kpis;const data=await kr.json();
 const grid=page.getByRole('region',{name:'Diez indicadores gerenciales'});
 await grid.getByText('KPI-09',{exact:true}).waitFor();
 const count=await grid.locator('span').filter({hasText:/^KPI-\d{2}$/}).count();
 report.checks.push({id:'WEB-KPI-LOAD',http:kr.status(),apiCount:data.kpis?.length,uiCount:count,result:kr.status()===200&&data.kpis?.length===10&&count===10?'PASS':'FAIL'});
 for(const code of ['KPI-05','KPI-09','KPI-10']){
  const metric=data.kpis.find(k=>k.code===code);
  const card=grid.getByText(code,{exact:true}).locator('../../..');
  const rendered=(await card.innerText()).replace(/\s+/g,' ').trim();
  const noDataIndicated=/sin datos|sin muestras|no disponible|n\/d|no medido/i.test(rendered);
  report.indicators.push({code,value:metric?.value,hasData:metric?.hasData,denominator:metric?.denominator,status:metric?.status,rendered,noDataIndicated,result:metric?.hasData===false&&!noDataIndicated?'FAIL':metric?.hasData===false?'PASS':'NOT_APPLICABLE'});
 }
 const prefix=process.env.QA_EVIDENCE_PREFIX||'web-smoke-'+Date.now();
 const dest=resolve('../evidence',prefix);
 await grid.screenshot({path:dest+'-kpis.png',animations:'disabled'});
 await writeFile(dest+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report,null,2));
 if(report.checks.some(x=>x.result==='FAIL')||report.indicators.some(x=>x.result==='FAIL'))process.exitCode=1;
}finally{await b.close();}