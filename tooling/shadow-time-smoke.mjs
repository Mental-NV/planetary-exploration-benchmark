// Sample the day cycle at 60 Hz with wind, waves, time and exposure held.
// Read back both direct light and the corresponding shadowed image.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/shadow-time';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
function inspect({site,rate}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
 document.querySelector('#adapt').checked=false;
 document.querySelector('#exposure').value='1';
 const pose=p.galleryPose({site,altitude:2,yaw:0,pitch:.1,light:'morning'});
 const trees=p.propInstances(50).filter(r=>r[0]==='broadleaf'&&r[4]>.85);
 const tree=trees.sort((a,b)=>Math.hypot(a[1],a[2])-Math.hypot(b[1],b[2]))[0];
 if(site==='Grassland')p.shiftTo(0,0,2,{yaw:0,pitch:1.41});
 else p.shiftTo(tree[1],tree[2]+3.1,2,{yaw:Math.PI,pitch:.46});
 const view=p.view(),solar=document.querySelector('#solar');
 // The normal slider steps by .05 h. Allow the same fractional values
 // the renderer uses when solar time advances on each animation tick.
 solar.step='any';
 const frame=new Uint8Array(4*720*720);
 function draw(step){
  const hour=(pose.solarHours+step*rate/(60*3600))%24;
  solar.value=hour;
  const start=performance.now();
  solar.dispatchEvent(new Event('input'));
  gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,frame);
  const ms=performance.now()-start;
  if(Math.abs(p.environment().solarHours-hour)>1e-8)throw Error('solar time mismatch');
  const green=new Uint8Array(720*720);
  for(let i=0;i<green.length;i++)green[i]=frame[4*i+1];
  return {green,ms,work:p.stats().propShadows};
 }
 // Include at least one full far-map interval even on the old build.
 const steps=rate===90?144:48;
 p.shadows(false);
 const control=Array.from({length:steps+1},(_,i)=>draw(i).green);
 const casters=p.shadows(true);
 const first=draw(0),start=canvas.toDataURL().split(',')[1];
 let prior=first.green,shade=0;
 for(let j=0;j<prior.length;j++)if(control[0][j]-prior[j]>=4)shade++;
 const samples=[];
 for(let i=1;i<=steps;i++){
  const {green,ms,work}=draw(i);
  let large=0,sum=0,peak=0;
  for(let j=0;j<green.length;j++){
   const d=Math.abs((control[i][j]-green[j])-(control[i-1][j]-prior[j]));
   if(d>=8)large++;
   sum+=d*d;peak=Math.max(peak,d);
  }
  samples.push({step:i,large,rms:Math.sqrt(sum/green.length),peak,ms,...work});
  prior=green;
 }
 const replay=draw(0),steady=draw(0);
 return {start,pose,view,tree,casters,shade,steady:steady.work,samples,
  rewind:first.green.every((v,i)=>v===replay.green[i]&&v===steady.green[i]),
  error:gl.getError(),stats:p.stats(),environment:p.environment()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const name of ['temperate','grass','tropical'])for(const rate of [90,900]){
  const {start,...r}=await page.evaluate(inspect,{site:BIOMES[name],rate});
  const sorted=k=>r.samples.map(s=>s[k]).sort((a,b)=>a-b);
  const max=k=>sorted(k).at(-1),median=k=>sorted(k)[r.samples.length/2];
  const summary={maxLarge:max('large'),maxRms:max('rms'),medianLarge:median('large'),
   medianMs:median('ms'),drawn:r.samples.filter(s=>s.draws).length,maxTriangles:max('triangles')};
  console.log(name,rate,r.shade,summary);
  results.push({name,rate,...r,...summary});
  await writeFile(dir+'/'+name+'-'+rate+'.png',Buffer.from(start,'base64'));
  assert.ok(r.rewind);assert.equal(r.steady.draws,0);assert.equal(r.error,0);
  assert.equal(r.stats.quality,'high');assert.deepEqual(r.stats.resolution,[1920,1080]);
  assert.ok(r.casters&&r.shade>500);
  if(!process.env.PLANET_RECORD)assert.equal(summary.drawn,r.samples.length,name+' moving contact tile');
  if(rate===900&&name==='temperate'&&process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/flight',{recursive:true});
   const outbound=[];
   for(let i=0;i<96;i++){
    const step=Math.min(i,95-i);
    const png=await page.evaluate(hour=>{
     const solar=document.querySelector('#solar');
     solar.value=hour;solar.dispatchEvent(new Event('input'));
     return document.querySelector('#sky').toDataURL().split(',')[1];
    },(r.pose.solarHours+step*rate/(60*3600))%24);
    if(i<48)outbound.push(png);
    else assert.ok(png===outbound[step],'replay at step '+step);
    await writeFile(dir+'/flight/'+i+'.png',Buffer.from(png,'base64'));
   }
  }
 }
 if(process.env.PLANET_COMPARE){
  const base=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  for(const r of results){
   const b=base.results.find(x=>r.name===x.name&&x.rate===r.rate);
   assert.deepEqual(r.view,b.view);
   assert.deepEqual(r.environment,b.environment);
   assert.ok(r.shade>=.9*b.shade,r.name+' contact area');
   assert.ok(r.maxLarge<=b.maxLarge*(r.name==='tropical'?1:.5),r.name+' peak changed area');
   assert.ok(r.maxRms<=b.maxRms*1.1,r.name+' peak shadow change');
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
