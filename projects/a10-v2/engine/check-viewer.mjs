import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const project=resolve(process.argv[2]||'.');
const load=createRequire(join(project,'package.json'));
const {chromium}=load(process.env.CAR_PLAYWRIGHT||'playwright-core');
const out=fs.mkdtempSync(join(project,'web-check-'));
console.log('Output',out);
const spec=JSON.parse(fs.readFileSync(join(project,'spec.json'),'utf8'));
const browser=await chromium.launch({headless:true,timeout:160000,executablePath:process.env.CAR_CHROME,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND']});
try{
 const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1190,height:744},reducedMotion:'reduce'});
 const errors=[],externals=[],layout=[],timings=[];
 await ctx.route(/^https?:/,r=>{externals.push(r.request().url());r.abort()});
 const p=await ctx.newPage();
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('console',v=>{if(['error','warning'].includes(v.type())){console.log(v.type(),v.text().slice(0,280));if(v.type()==='error')errors.push(v.text())}});
 const start=Date.now();
 p.setDefaultTimeout(320000);
 p.on('domcontentloaded',()=>console.log('DOM ready',Date.now()-start));
 p.on('load',()=>console.log('window ready',Date.now()-start));
 p.on('console',v=>{if(v.type()==='log')console.log('client',v.text().slice(0,120))});
 await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{
   const el=document.getElementById('loading');
   if(el)new MutationObserver(()=>console.log('progress',el.textContent,Math.round(performance.now()))).observe(el,{childList:true});
 }));
 await p.goto(pathToFileURL(join(project,'index.html')).href,{waitUntil:'commit'});
 await p.waitForSelector('#loading.ready,#cover.error',{state:'attached'});
 assert(await p.locator('#loading.ready').count(),await p.locator('#loading').textContent());
 console.log('startup',Date.now()-start);
 const checkLayout=async label=>{
   let results=await p.evaluate(()=>{
     const rect=s=>document.querySelector(s).getBoundingClientRect();
     const keys=['.identity','nav','.actions','#color','#doors','#hint'];
     const result=[];
     for(let i=0;i<keys.length;i++){
       const a=rect(keys[i]);if(!a.width||!a.height)continue;
       if(a.x<-.5||a.right>innerWidth+.5||a.y<0||a.bottom>innerHeight)result.push('viewport '+keys[i]);
       for(let j=i+1;j<keys.length;j++){
          const b=rect(keys[j]);
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)result.push('collision '+keys[i]+' / '+keys[j]);
       }
     }
     for(let b of document.querySelectorAll('button')){
       const r=b.getBoundingClientRect();if(!r.width||!r.height)continue;
       if(r.left<-.5||r.right>innerWidth+.5)result.push('button '+(b.textContent||b.title)+' overflow');
       if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))result.push('covered '+(b.textContent||b.title));
     }
     return result;
   });
   if(results.length)console.log('layout issue',label,results);
   layout.push({label,results});
 };
 const snap=async(label)=>{
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   await checkLayout(label);
   await p.screenshot({path:join(out,label+'.png')});
   timings.push([label,Date.now()-start]);console.log(label,Date.now()-start)
 };
 const controls=p.locator('[data-door]');
 const ids=await controls.evaluateAll(el=>el.map(b=>b.dataset.door));
 assert.deepEqual(ids.slice().sort(),[...spec.doors].sort());
 assert.deepEqual(await p.locator('.paint').evaluateAll(a=>a.map(e=>e.title)),['橡果棕','海苔绿','莓莓蓝','星河银','苔原灰','摩根粉']);
 await p.evaluate(()=>{for(const sw of document.querySelectorAll('.paint')){sw.click();if(document.querySelector('#tone').textContent!==sw.title||sw.getAttribute('aria-pressed')!=='true')throw Error('swatch')}document.querySelector('.paint').click()});
 console.log('all 6 finish selectors passed');
 const states=ids.map(()=>'closed');
 const check=async()=>{
  await p.waitForFunction(ls=>Array.from(document.querySelectorAll('[data-door]')).every((el,i)=>el.dataset.state===ls[i]),states);
  assert.deepEqual(await controls.evaluateAll(el=>el.map(b=>b.dataset.state)),states);
 };
 const view=async i=>{
   const btn=p.locator('[data-view="'+i+'"]');
   await btn.click();assert.equal(await btn.getAttribute('aria-pressed'),'true');
 };
 await check();await snap('front');
 if(process.argv.includes('--fast')){
   for(const v of [1,7,3,8,9,4,6]){await view(v);await snap('view'+v)}
   await view(2);await snap('rear');await p.locator('#all').click();states.fill('open');await check();await snap('open');
 }else{
   await view(7);await snap('handle');
   await controls.nth(2).click();states[2]='open';await check();await snap('door');
   await view(7);states[2]='closed';await check();
   await view(2);await snap('rear');await p.locator('#all').click();states.fill('open');await check();await snap('open');
   for(let i=0;i<ids.length;i++){await controls.nth(i).click();states[i]='closed';await check()}
   await view(1);await snap('side');
   await p.mouse.click(508,380);
   console.log('physical pick',await controls.evaluateAll(el=>el.map(b=>b.dataset.state)));
   if(await p.locator('[data-door][aria-pressed=true]').count()){
      await snap('driver-side-open');
      await p.locator('[data-door][aria-pressed=true]').first().click();await check();
   }
   await p.mouse.move(600,370);await p.mouse.wheel(0,-180);await snap('zoom');
   await p.locator('#reset').click();
   await view(3);await snap('cockpit');
   await p.mouse.move(560,350);await p.mouse.down();await p.mouse.move(680,420);await p.mouse.up();
   await snap('cockpit-drag');await p.locator('#reset').click();await snap('cockpit-reset');
   await view(8);await snap('console');await view(9);await snap('switch');
   if(spec.seats.length>1){await view(4);await snap('lounge')}
   if(spec.seats.length>2){await view(5);await snap('row3')}
   await view(6);await snap('top');
   await p.locator('.paint').nth(2).click();await p.locator('#light').click();
   await view(0);await snap('paint');
   await p.locator('.paint').first().click();await p.locator('#light').click();
   await p.emulateMedia({reducedMotion:'no-preference'});
   await controls.first().click();
   await p.waitForSelector('[data-door][data-state="moving"]',{timeout:65000});
   await controls.first().evaluate(b=>b.click());await check();console.log('reverse passed');
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.setViewportSize({width:390,height:844});await view(7);await snap('mobile-handle');
   await view(0);await snap('mobile-front');
   await view(3);await snap('mobile-cockpit');
   await view(0);await p.locator('#all').click();states.fill('open');await check();await snap('mobile-open');
   for(const [w,h] of [[320,568],[360,800],[430,900],[768,1024],[840,390],[1024,680],[1280,800],[1580,920]]){
     await p.setViewportSize({width:w,height:h});await checkLayout(w+'x'+h)
   }
 }
 const result={name:spec.name,timings,layout,externals,errors};
 fs.writeFileSync(join(out,'test.json'),JSON.stringify(result,null,2));
 assert.deepEqual(errors,[]);assert.deepEqual(externals,[]);assert(layout.every(x=>!x.results.length),'layout issues');
 console.log('PASS');
}finally{await browser.close()}
