// Match the actual outgoing and first incoming skyline at a worker commit.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {edgeDistance} from './edge-distance.js';
import {sites} from './ridge-sites.mjs';
import {streamRadius} from '../src/navigation.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/ridge-swap';
const browser=await launchBrowser(),errors=[],rows=[];
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/main.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace('   commit();\n   rejectedStream=null;',`
   paused=true;
   render();
   function snapshot(){
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const pixels=new Uint8Array(4*w*h);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const top=[];
    let holes=0;
    for(let x=0;x<w;x++){
     let t=0;
     for(let y=0;y<h;y++){
      const i=4*(x+y*w);
      if(pixels[i]>100||pixels[i+2]>100){holes+=y-t;t=y+1;}
     }
     top.push(t);
    }
    return {top,holes,eye:lastView.eye,view:lastView,weight:ground.previousWeight(),error:gl.getError()};
   }
   const prior=snapshot();
   commit();
   rejectedStream=null;`).replace('   if(qa)lastSwap=',`
   window.pair=[prior,snapshot()];
   if(qa)lastSwap=`);
  assert.ok(body.includes('const prior=snapshot();')&&body.includes('window.pair='));
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1&edges');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const quality of (process.env.PLANET_TIERS??'high').split(',')){
  for(const [seed,site] of sites)for(const altitude of [240,1000])for(const sign of [1,-1]){
   const tag=[quality,seed,altitude,sign>0?'west':'east'].join('-');
   const distance=sign*(streamRadius(altitude)+5);
   await page.evaluate(({site,altitude,quality,distance,seed})=>{
    window.pair=null;
    const p=planetProbe;
    if(document.querySelector('#seed').value!==seed){
     document.querySelector('#seed').value=seed;
     document.querySelector('#regenerate').click();
    }
    document.querySelector('#quality').value=quality;
    for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
    document.querySelector('#vegetation').checked=false;
    // The southern Voyager and Survey ridges can fill the frame
    // at 240 m. Aim uphill to keep the silhouette in view.
    const pitch=altitude===240&&(seed==='Voyager'||seed==='Survey-f82229cb90')?-.26:0;
    p.galleryPose({site,altitude,pitch,yaw:Math.PI,eastOffset:-distance});
    p.shiftTo(distance,0,altitude);
   },{site,altitude,quality,distance,seed});
   await page.keyboard.press('p');
   await page.waitForFunction(()=>window.pair!==null,null,{timeout:30000});
   const {pair:[a,b],stats}=await page.evaluate(()=>({pair:window.pair,stats:planetProbe.stats()}));
   const edge=({top})=>top.map((y,x)=>y>0&&y<1080?x+(y-1)*1920:null).filter(p=>p!==null);
   const from=edge(a),to=edge(b);
   const forward=edgeDistance(from,to,1920,1080),reverse=edgeDistance(to,from,1920,1080);
   const shift=6371000*Math.hypot(...a.eye.map((v,i)=>v-b.eye[i]));
   rows.push({tag,a,b,shift,forward,reverse,terrain:stats.terrain,triangles:stats.ground.triangles});
   console.log(tag,a.holes,b.holes,from.length,to.length,forward.p95,forward.max,reverse.max);
   assert.deepEqual([a.error,b.error],[0,0]);assert.deepEqual([a.weight,b.weight],[0,1]);
   assert.equal(stats.quality,quality);assert.deepEqual(stats.resolution,[1920,1080]);
  }
 }
 assert.deepEqual(errors,[]);
 for(const {tag,a,b,shift,forward,reverse} of rows){
  assert.ok(shift<.01);assert.ok(forward.count>0&&reverse.count>0,tag);
  assert.equal(a.view.lens,b.view.lens);
  for(const key of ['forward','right','up']){
   assert.ok(Math.hypot(...a.view[key].map((x,i)=>x-b.view[key][i]))<1e-8,tag+' '+key);
  }
  assert.equal(a.holes+b.holes,0,tag);
  if(process.env.PLANET_RECORD!=='1')assert.ok(Math.max(forward.max,reverse.max)<=2,tag);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,errors}));
 await browser.close();
}
