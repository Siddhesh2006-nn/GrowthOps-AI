// Run against the local dev server. Only the bundled demo workspace and test media are used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:940},acceptDownloads:true});
 p.setDefaultTimeout(9000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const base='http://127.0.0.1:'+(process.env.PORT||3000);
 await p.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url().startsWith('blob:')?r.continue():r.abort());
 await p.goto(base);await p.waitForSelector('#performanceChart');
 const nav=async n=>{await p.locator('#nav button').filter({hasText:n}).first().click();await p.waitForTimeout(550);};
 const shot=async name=>{await p.waitForTimeout(450);await p.screenshot({path:'output/'+name+'.jpg',quality:89})};
 await shot('overview');await nav('Creative Studio');
 for(const [name,sec] of [['Presenter',17],['Product',20]]){
  await p.click('#sample'+name);await p.waitForFunction(()=>document.querySelector('#samplePlayer').currentTime>.32);
  const meta=await p.locator('#samplePlayer').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight,v.muted]);
  console.log(name,meta);assert.ok(Math.abs(meta[0]-sec)<.3&&meta[2]>meta[1]&&!meta[3]);
  if(sec===17){await p.locator('#samplePlayer').evaluate(v=>v.pause());await shot('studio');}
  await p.click('#sample'+name);
 }
 await p.click('#ugcExample');await p.waitForFunction(()=>document.querySelector('#ugcProduct').files.length===1);
 await p.click('#studioForm button[type=submit]');await p.waitForSelector('#hfFinish');
 await p.click('#hfFinish');await p.waitForFunction(()=>document.querySelector('#hfFinishNote').textContent.includes('Authorize'));
 await p.selectOption('#hfLength','full');
 for(const [i,n] of ['hook-authenticated','demonstration','benefit','cta'].entries()){
  await p.locator('[data-clip-file="'+i+'"]').setInputFiles('docs/evidence/wan22-final-'+n+'.mp4');
  await p.waitForFunction(i=>!!document.querySelector('[data-clip-download="'+i+'"]'),i);
 }
 await p.locator('#hfVoice').setInputFiles('docs/evidence/growthops-kokoro-narration.wav');
 await p.click('#hfFinish');
 await p.waitForFunction(()=>['Ad ready','Assembly incomplete'].includes(document.getElementById('ugcState').textContent),null,{timeout:80000});
 console.log('Assembly:',await p.innerText('#ugcStatus'));assert.equal(await p.innerText('#ugcState'),'Ad ready');
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#ugcDownload')]);await d.saveAs('output/browser-assembly.mp4');
 await nav('Leads');await shot('leads');await nav('Team access');await shot('team');await nav('Ad connections');await shot('ads');await nav('Reports');await shot('reports');
 await nav('Creative Studio');await p.setViewportSize({width:390,height:844});await shot('mobile');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
