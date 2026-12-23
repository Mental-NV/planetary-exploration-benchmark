// Keep fixed wet and dry probes on a bank through live worker replacements.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,dot,seedFromText,toGeo,scale} from '../src/world.js';
import {orbitalPick,projectMarker} from '../src/navigation.js';
import {landingFrame,relief} from '../src/landing.js';
import {basinForSeed,localWaterLevel,orbitalDatum,riverCenter,riverHalfWidth,watershedDirection,waterlineFor,WORLD_VERSION} from '../src/inland-water.js';

// Choose integer clicks on both sides from the actual orbit view. Keep
// the application's selected directions as additional fixed mesh probes.
async function bankPicks(page,seed,basin,bank){
 const [lat,lon]=toGeo(bank);
 await page.mouse.move(960,540);
 await page.mouse.down();
 await page.mouse.move(960-(lon-.53)/.005,540+(lat-.31)/.005);
 await page.mouse.up();
 await page.mouse.wheel(0,-3500);
 await page.waitForFunction(()=>planetProbe.nav().alt===400000);
 const {eye,forward,right,up,lens}=await page.evaluate(()=>planetProbe.view());
 const view={worldCamera:eye,f:forward,r:right,up,lens};
 const project=d=>projectMarker(scale(d,1+orbitalDatum(d,basin)/RADIUS),view,1920,1080);
 const [cx,cy]=project(bank).map(Math.round),candidates=[];
 for(let x=cx-3;x<=cx+3;x++)for(let y=cy-3;y<=cy+3;y++){
  const d=orbitalPick(eye,forward,right,up,lens,x,y,1920,1080,basin);
  const line=waterlineFor(d,basin,relief(d,seed,basin));
  if(Math.abs(line)>.05)candidates.push({x,y,line,r:Math.hypot(x-cx,y-cy)});
 }
 candidates.sort((a,b)=>a.r-b.r);
 const picks=[];
 for(const wet of [false,true]){
  const rays=candidates.filter(c=>(c.line<0)===wet).slice(0,2);
  assert.equal(rays.length,2);
  for(const {x,y} of rays){
   const click=async waves=>{
    await page.evaluate(waves=>{
     document.querySelector('#waves').value=waves;
     planetProbe.redraw();
    },waves);
    await page.mouse.dblclick(x,y);
    return page.evaluate(()=>({d:planetProbe.target(),label:document.querySelector('#status').textContent}));
   };
   const calm=await click('0'),rough=await click('3');
   assert.deepEqual(calm,rough);
   const {d,label}=rough;
   const [px,py]=project(d),error=Math.hypot(px-x,py-y);
   const line=waterlineFor(d,basin,relief(d,seed,basin));
   assert.ok(error<1&&Math.abs(line)>.05);
   assert.equal(line<0,wet);
   assert.equal(/Inland water|Ocean/.test(label),wet,label);
   picks.push({x,y,d,label,error,line,level:localWaterLevel(d,basin)});
  }
 }
 return picks;
}

const dir=process.env.PLANET_EVIDENCE??'evidence/water-stream';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,id,station,side] of [
  ['Voyager','Vale','steep',1],['Aster','Reed','junction',-1],
  ['Survey-f82229cb90','Vale','mouth',1],['Survey-c56a77f85c','Reed','mouth',-1]
 ]){
  const seed=seedFromText(name),primary=basinForSeed(seed),b=id==='Reed'?primary:primary.secondary;
  const y=station==='steep'?-1.3*b.length:station==='junction'?b.junction:b.mouth;
  const bank=t=>riverCenter(b,t)+side*riverHalfWidth(b,t);
  const origin=bank(y)-1360,frame=landingFrame(watershedDirection(b,origin,y));
  const yaw=Math.atan2(dot(b.east,frame.east),dot(b.east,frame.north));
  const points=[];
  for(const dy of [-64,-16,0,16,64])for(const dx of [-200,-100,-50,-20,-10,-5,5,10,20,50,100,200]){
   const d=watershedDirection(b,bank(y+dy)+dx,y+dy);
   const line=waterlineFor(d,primary,relief(d,seed,primary));
   if(Math.abs(line)>.05)points.push({d,dy,dx,line,level:localWaterLevel(d,primary)});
  }
  for(const quality of (process.env.PLANET_TIERS??'low,high').split(',')){
   await page.evaluate(({name,quality})=>{
    document.querySelector('#seed').value=name;
    document.querySelector('#regenerate').click();
    document.querySelector('#weather').value='0';
    document.querySelector('#waves').value='3';
    document.querySelector('#quality').value=quality;
   },{name,quality});
   const picks=await bankPicks(page,seed,primary,watershedDirection(b,bank(y),y));
   await page.evaluate(({id,y,origin,yaw,points,east,radius})=>{
    const p=planetProbe;
    p.watershedScene(id,y,100,origin);
    p.shiftTo(0,0,100,{yaw,pitch:.7});
    p.streamTrace(true);
    const state=window.crossing={frames:0,samples:0,blends:0,max:0,progress:0,furthest:0,minClearance:Infinity,swaps:[],wrong:[]};
    const roots=state.roots={total:0,blending:0,wet:0,max:0,byKind:{}};
    const labels=state.labels={wet:0,dry:0,edge:0,wrong:0};
    const dirs=points.map(v=>v.d),lo=points.map(v=>v.level),hi=lo.slice();
    let last=null;
    function observe(){
     if(state.done)return;
     const eye=p.view().eye;
     state.progress=radius*eye.reduce((sum,n,i)=>sum+n*east[i],0)/Math.hypot(...eye)-origin;
     state.furthest=Math.max(state.furthest,state.progress);
     state.minClearance=Math.min(state.minClearance,p.eyeClearance());
     const swap=p.lastSwap(),{previousWeight:weight,lastBuild}=p.stats().terrain;
     const changed=swap!==last;
     if(changed){
      last=swap;
      const jump=radius*Math.hypot(...swap.priorView.eye.map((v,i)=>v-swap.nextView.eye[i]));
      state.swaps.push({progress:state.progress,jump,lastBuild,weight,moving:swap.moving});
     }
     const scheduled=state.frames++%12===0;
     if(changed||weight>0||scheduled){
      state.samples++;
      if(weight>0&&weight<1)state.blends++;
      const {waterline}=p.terrainAt([eye.map(v=>v/Math.hypot(...eye))])[0];
      if(Math.abs(waterline)<=.05)labels.edge++;
      else{
       labels[waterline<0?'wet':'dry']++;
       if(/Inland water|Ocean/.test(document.querySelector('#telemetry').textContent)!==(waterline<0))labels.wrong++;
      }
      if(changed||scheduled||weight>0&&state.frames%6===0){
       for(const {kind,waterline,error} of p.rootSamples()){
        roots.total++;
        if(weight>0&&weight<1)roots.blending++;
        roots.byKind[kind]=(roots.byKind[kind]??0)+1;
        if(waterline<0)roots.wet++;
        roots.max=Math.max(roots.max,Math.abs(error));
       }
      }
      p.terrainAt(dirs).forEach(({metres,waterline},i)=>{
       const {level,line,dx,dy}=points[i];
       if((waterline<0)!==(line<0)&&state.wrong.length<10)
        state.wrong.push({dx,dy,line,waterline,weight,progress:state.progress});
       if(line>=0)return;
       lo[i]=Math.min(lo[i],metres);hi[i]=Math.max(hi[i],metres);
       if(hi[i]-lo[i]>state.max){
        state.max=hi[i]-lo[i];
        state.worst={dx,dy,line,level,low:lo[i],high:hi[i],progress:state.progress,weight};
       }
      });
     }
     requestAnimationFrame(observe);
    }
    observe();
   },{id,y,origin,yaw,points:[...points,...picks],east:b.east,radius:RADIUS});
   await page.mouse.move(960,540);
   await page.mouse.wheel(0,-1500);
   await page.keyboard.press('p');
   await page.keyboard.down('Shift');
   await page.keyboard.down('w');
   await page.waitForFunction(()=>crossing.progress>=2720,null,{timeout:45000});
   await page.keyboard.up('w');
   await page.keyboard.down('s');
   await page.waitForFunction(()=>crossing.progress<=40,null,{timeout:45000});
   await page.keyboard.up('s');
   await page.keyboard.up('Shift');
   await page.waitForTimeout(1000);
   await page.waitForFunction(()=>!planetProbe.stats().terrain.pending&&!planetProbe.stats().terrain.previousWeight);
   const row=await page.evaluate(()=>{
    crossing.done=true;
    return {...crossing,stats:planetProbe.stats(),refused:planetProbe.streamTrace('stop').refusals};
   });
   const hover=await page.evaluate(({point,radius})=>{
    const p=planetProbe,{d,level}=point;
    p.galleryPose({site:d,altitude:2});
    return ['0','3'].map(waves=>{
     document.querySelector('#waves').value=waves;
     p.shiftTo(0,0,2);
     return {waves,level,height:(Math.hypot(...p.camera())-1)*radius,clearance:p.eyeClearance(),
      telemetry:document.querySelector('#telemetry').textContent,grounded:p.nav().grounded};
    });
   },{point:picks.find(p=>p.line<0),radius:RADIUS});
   results.push({name,id,station,quality,count:points.length,picks,hover,...row});
   console.log(name,id,quality,row.furthest,row.progress,row.swaps.length,row.blends,row.max,row.wrong.length,
    row.roots.total,row.roots.wet,row.roots.max,row.labels.wrong);
  }
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.equal(r.stats.worldVersion,WORLD_VERSION);
  assert.equal(r.stats.quality,r.quality);
  assert.deepEqual(r.stats.resolution,[1920,1080]);
  assert.ok(r.furthest>=2720&&Math.abs(r.progress)<80);
  assert.ok(r.swaps.length>=2&&r.swaps.every(s=>s.jump<.05)&&r.blends>0);
  assert.ok(!r.refused.length&&r.minClearance>=2);
  assert.ok(!r.roots.wet&&r.roots.max<.01&&!r.labels.wrong&&r.labels.wet&&r.labels.dry);
  for(const h of r.hover){
   assert.ok(!h.grounded&&Math.abs(h.height-h.level-2)<.01&&Math.abs(h.clearance-2)<.01,JSON.stringify(h));
   assert.match(h.telemetry,/Inland water|Ocean/);
  }
  assert.equal(r.hover[0].height,r.hover[1].height);
  assert.ok(!r.wrong.length&&r.max<=.05,JSON.stringify({name:r.name,id:r.id,worst:r.worst,wrong:r.wrong[0]}));
 }
 assert.ok(results.some(r=>r.roots.blending>0));
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
