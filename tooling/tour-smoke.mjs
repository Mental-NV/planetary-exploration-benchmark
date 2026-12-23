import {launchBrowser} from './headless-browser.mjs';
import {recordCanvas} from './canvas-clip.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-tour';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
const quality=process.env.PLANET_QUALITY??'low',fixed=quality!=='low';
const seeds=process.argv.slice(2);
const viewport=fixed?{width:1920,height:1080}:{width:640,height:400};
try {
 const page=await browser.newPage({viewport,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa'+(fixed?'&fixed1080=1':''));
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 const panel=page.locator('details:has(#quality) summary');
 await panel.click();
 await page.locator('#quality').selectOption(quality);
 await panel.click();
 const views=[];
 for(const seed of seeds.length?seeds:['Aster']){
  if(views.length||seed!=='Aster'){
   await page.locator('#seed').fill(seed);
   await page.locator('#regenerate').click();
  }
  const checks=await page.evaluate(()=>window.planetProbe.tourSample(0).scenes);
  assert.equal(checks.length,12);
  await page.keyboard.press('h');
  for(const [index,[,name,time]] of checks.entries()){
   const scene=await page.evaluate(t=>{
    const pose=planetProbe.tourSample(t);
    return {...pose,env:planetProbe.environment(),stats:planetProbe.stats(),
     error:document.querySelector('#sky').getContext('webgl2').getError()};
   },time);
   const telemetry=await page.locator('#telemetry').textContent();
   const prefix=seeds.length?encodeURIComponent(seed)+'-':'';
   const file=prefix+String(index+1).padStart(2,'0')+'.png';
   await page.screenshot({path:dir+'/'+file,timeout:45000});
   views.push({seed,name,time,file,telemetry,...scene});
   console.log(seed,telemetry,scene.worldAlt.toFixed(2),scene.sunElevation.toFixed(3));
  }
  await writeFile(dir+'/poses.json',JSON.stringify(views,null,2));
  if(process.env.PLANET_BEACH==='1'){
   const track=await page.evaluate(()=>{
    const gl=document.querySelector('#sky').getContext('webgl2');
    const rows=[];
    for(let i=0;i<=168;i++){
     const t=94+i/24;
     const {waterline,view,alt,worldAlt}=planetProbe.tourSample(t);
     if(gl.getError())throw Error('Coast draw failed');
     rows.push({t,waterline,eye:view.eye,alt,worldAlt});
    }
    return rows;
   });
   await writeFile(dir+'/beach-'+encodeURIComponent(seed)+'.json',JSON.stringify(track));
   let crossings=0,peak=0;
   for(let i=1;i<track.length;i++){
    const a=track[i-1],b=track[i];
    assert.ok(Number.isFinite(a.waterline)&&Number.isFinite(b.waterline));
    if((a.waterline<0)!==(b.waterline<0))crossings++;
    peak=Math.max(peak,24*6371000*Math.hypot(...b.eye.map((v,j)=>v-a.eye[j])));
   }
   console.log(seed,'beach crossings',crossings,'peak m/s',peak);
   assert.equal(crossings,1,seed);
   assert.ok(peak<42,seed);
  }
  await page.keyboard.press('h');
 }
 for(const scene of views){
  const {name,telemetry}=scene;
  assert.equal(scene.phase,name);
  assert.equal(scene.error,0);
  assert.equal(scene.stats.quality,quality);
  if(fixed)assert.deepEqual(scene.stats.resolution,[1920,1080]);
  assert.ok(scene.hasSea&&scene.hasMountain&&scene.hasForest,telemetry);
  assert.doesNotMatch(name,/unavailable/);
  assert.match(telemetry,/TOUR/);
  // The shot title itself contains "forest". Match the biome separately.
  if(name==='Forested valley')assert.match(telemetry,/ · (Temperate|Tropical) forest$/);
  if(name==='Cloud passage')assert.ok(scene.worldAlt>2500&&scene.worldAlt<5300,JSON.stringify(scene));
  if(name==='Low over the sea')assert.ok(scene.waterline<0&&Math.abs(scene.worldAlt-7)<1,JSON.stringify(scene));
  if(name==='Ground sunset'){
   assert.ok(scene.waterline>0&&scene.surface>0&&scene.alt<2.001);
   assert.ok(Math.abs(scene.sunElevation-.05)<.003);
  }
 }
 await page.keyboard.press('h');
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const t of [39,53,62,72,84.5,94,101,110,116]){
  const pose=await page.evaluate(t=>window.planetProbe.tourSample(t),t);
  await page.keyboard.press('Escape');
  assert.doesNotMatch(await page.locator('#telemetry').textContent(),/TOUR/);
  const after=await page.evaluate(()=>window.planetProbe.view());
  assert.ok(distance(pose.view.eye,after.eye)*6371000<.01,'eye at '+t);
  for(const axis of ['forward','right','up'])assert.ok(distance(pose.view[axis],after[axis])<1e-6,axis+' at '+t);
 }
 await page.keyboard.press('h');
 await page.keyboard.press('r');
 await page.getByRole('button',{name:'Cinematic tour'}).click();
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('TOUR'),null,{timeout:10000});
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Cinematic tour'}).waitFor();
 assert.doesNotMatch(await page.locator('#telemetry').textContent(),/TOUR/);
 if(process.env.PLANET_REAL_TOUR==='1'){
  await page.keyboard.press('r');
  const finish=process.env.PLANET_CLIPS==='1'?await recordCanvas(page,dir+'/tour.webm'):null;
  await page.evaluate(()=>{
   const label=document.querySelector('#telemetry');
   const log=window.shots=[];
   const observer=new MutationObserver(()=>{
    const [mode,name]=label.textContent.split(' · ');
    if(mode==='TOUR'&&name!==log.at(-1)?.name)log.push({name,ms:performance.now()});
    if(mode==='ORBIT'&&log.length){
     log.push({name:'Orbit',ms:performance.now()});
     observer.disconnect();
    }
   });
   observer.observe(label,{childList:true});
  });
  try{
   await page.getByRole('button',{name:'Cinematic tour'}).click();
   await page.waitForFunction(()=>window.shots.at(-1)?.name==='Orbit',null,{timeout:150000});
  }finally{
   if(finish)await finish();
  }
  const shots=await page.evaluate(()=>window.shots);
  await writeFile(dir+'/timeline.json',JSON.stringify(shots,null,2));
  assert.deepEqual(shots.slice(0,-1).map(s=>s.name),views.slice(-12).map(s=>s.name));
  const elapsed=(shots.at(-1).ms-shots[0].ms)/1000;
  assert.ok(elapsed>=90&&elapsed<=120,'tour duration '+elapsed);
  assert.match(await page.locator('#telemetry').textContent(),/ORBIT · 50,000 km/);
 }
 for(const seed of ['Voyager','Night','123']){
  await page.locator('#seed').fill(seed);
  await page.locator('#regenerate').click();
  const pass=await page.evaluate(()=>window.planetProbe.tourSample(94));
  assert.equal(pass.phase,'Low over the sea',seed);
  assert.ok(pass.waterline<0&&Math.abs(pass.worldAlt-7)<1,seed);
  assert.match(await page.locator('#telemetry').textContent(),/Ocean/,seed);
  const sunset=await page.evaluate(()=>window.planetProbe.tourSample(101));
  assert.equal(sunset.phase,'Ground sunset',seed);
  assert.ok(sunset.waterline>0&&Math.abs(sunset.sunElevation-.05)<.003,seed);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scenes:views.length,interruptionSamples:9,realTour:process.env.PLANET_REAL_TOUR==='1',errors}));
} finally { await browser.close(); }
