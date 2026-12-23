// Fly parallel to the ridge through a real mesh exchange and reverse.
// Inspect repeated vertical reversals separately from ordinary parallax.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {sites} from './ridge-sites.mjs';
import {RADIUS,unit,dot} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/ridge-flight';
const clips=process.env.PLANET_CLIPS==='1';
const browser=await launchBrowser(),errors=[],runs=[];
await mkdir(dir,{recursive:true});
function observe(mask){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 const {width:w,height:h}=canvas;
 p.redraw();
 const swap=p.lastSwap(),changed=swap&&swap!==window.prior;
 window.prior=swap;
 const {previousWeight:weight,lastBuild}=p.stats().terrain;
 const row={view:p.view(),time:p.environment().seconds,weight,swap:changed?{...swap,lastBuild}:null};
 if(mask){
  const pixels=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  row.top=[];row.depth=[];row.holes=0;
  for(let x=0;x<w;x++){
   let t=0,bits=0;
   for(let y=0;y<h;y++){
    const i=4*(x+y*w);
    const d=pixels[i]*65536+pixels[i+1]*256+pixels[i+2];
    if(d<16777215){row.holes+=y-t;t=y+1;bits=d;}
   }
   row.top.push(t);row.depth.push(2**(25*bits/16777215)-1);
  }
 }else row.png=canvas.toDataURL('image/png').split(',')[1];
 return {...row,error:gl.getError()};
}
// Match a resolved crest by depth. A fixed column sees different rocks
// as the pilot strafes, especially on the steep, close Voyager skyline.
function track(frames){
 const distance=(frame,x,y,z,target)=>{
  const {eye,forward,right,up,lens}=frame.view;
  const u=(x+.5-960)*lens/1080,v=(y-.5-540)*lens/1080;
  const delta=eye.map((n,k)=>(n-target.view.eye[k])*RADIUS+z*(forward[k]+right[k]*u+up[k]*v));
  const depth=dot(delta,target.view.forward);
  const a=959.5+1080*dot(delta,target.view.right)/(target.view.lens*depth);
  const b=540.5+1080*dot(delta,target.view.up)/(target.view.lens*depth);
  if(a<3||a>1916||b<0||b>1080)return null;
  let best=Infinity;
  for(let i=Math.round(a)-3;i<=Math.round(a)+3;i++){
   best=Math.min(best,Math.hypot(i-a,target.top[i]-b));
  }
  return best;
 };
 let tested=0,over=0,both=0,worst=0,longest=0;
 const repeats=new Uint32Array(1920);
 for(let i=1;i<frames.length-1;i++){
  const f=frames[i];
  for(let x=0;x<1920;x++){
   const prev=distance(f,x,f.top[x],f.depth[x],frames[i-1]);
   const next=distance(f,x,f.top[x],f.depth[x],frames[i+1]);
   if(prev===null||next===null){repeats[x]=0;continue;}
   tested++;
   worst=Math.max(worst,Math.min(prev,next));
   if(Math.max(prev,next)>2)over++;
   if(Math.min(prev,next)>2){
    both++;longest=Math.max(longest,++repeats[x]);
   }else repeats[x]=0;
  }
 }
 return {tested,over,both,worst,longest};
}
function reversals(frames){
 const runs=new Uint32Array(1920);
 let largest=0,longest=0,large=0,changes=0;
 for(let i=2;i<frames.length;i++){
  for(let x=0;x<runs.length;x++){
   const a=frames[i-1].top[x]-frames[i-2].top[x],b=frames[i].top[x]-frames[i-1].top[x];
   const amplitude=a*b<0?Math.min(Math.abs(a),Math.abs(b)):0;
   largest=Math.max(amplitude,largest);
   if(amplitude)changes++;
   if(amplitude>1)large++;
   runs[x]=amplitude>1?runs[x]+1:0;
   longest=Math.max(longest,runs[x]);
  }
 }
 return {changes,large,largest,longest};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 if(!clips)await page.route('**/src/cloud-compositor.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace(' vec4 cloud=cloudy?filteredCloud():vec4(0.);',`
   float z=round(texture(sceneDepth,uv).r*16777215.);
   outColor=vec4(floor(z/65536.),mod(floor(z/256.),256.),mod(z,256.),255.)/255.;
   return;
   vec4 cloud=cloudy?filteredCloud():vec4(0.);`);
  assert.notEqual(body,source);
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 for(const quality of (process.env.PLANET_TIERS??'high').split(',')){
  for(const [seed,site] of sites.filter(([s])=>s==='Survey-f82229cb90'||s==='Voyager')){
   const tag=quality+'-'+seed;
   if(clips)await mkdir(dir+'/'+tag,{recursive:true});
   const stats=await page.evaluate(({site,seed,quality})=>{
    document.querySelector('#seed').value=seed;
    document.querySelector('#regenerate').click();
    document.querySelector('#quality').value=quality;
    for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
    document.querySelector('#vegetation').checked=false;
    const p=planetProbe;
    p.galleryPose({site,altitude:1000,light:'morning',pitch:0,yaw:Math.PI,eastOffset:-1205});
    p.shiftTo(1040,0,1000);
    window.prior=p.lastSwap();
    return p.stats();
   },{site,seed,quality});
   assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,quality);
   const frames=[],run={tag,stats,frames};
   runs.push(run);
   await page.keyboard.press('p');
   for(let i=0;i<192;i++){
    if(i===0)await page.keyboard.down('a');
    if(i===96){await page.keyboard.up('a');await page.keyboard.down('d');}
    await page.clock.fastForward(40);
    const {png,...row}=await page.evaluate(observe,!clips);
    frames.push(row);
    assert.equal(row.error,0);
    if(i)assert.ok(Math.abs(row.time-frames[i-1].time-.04)<1e-6);
    if(png)await writeFile(dir+'/'+tag+'/'+i+'.png',Buffer.from(png,'base64'));
    else{
     assert.equal(row.holes,0);assert.ok(row.top.every(y=>y>0&&y<1080));
    }
   }
   await page.keyboard.up('d');
   await page.keyboard.press('p');
   const start=unit(frames[0].view.eye);
   const distance=r=>RADIUS*Math.hypot(...unit(r.view.eye).map((v,i)=>v-start[i]));
   run.furthest=Math.max(...frames.map(distance));
   run.returned=distance(frames.at(-1));
   run.swaps=frames.filter(r=>r.swap?.moving).length;
   run.blends=frames.filter(r=>r.weight>0&&r.weight<1).length;
   if(!clips){
    run.reversals=reversals(frames);
    run.tracked=track(frames);
    console.log(tag,run.tracked);
   }
   console.log(tag,run.swaps,run.blends,run.furthest,run.returned,run.reversals);
   assert.ok(run.furthest>1000&&run.returned<100);
   assert.ok(run.swaps>0&&run.blends>0);
  }
 }
 assert.deepEqual(errors,[]);
 for(const {tag,tracked} of runs){
  if(clips)continue;
  assert.ok(tracked.tested>350000,tag);
  if(process.env.PLANET_RECORD!=='1')assert.equal(tracked.both,0,tag+' isolated skyline samples');
 }
}finally{
 await writeFile(dir+'/runs.json',JSON.stringify({browser:browser.version(),errors,runs}));
 await browser.close();
}
