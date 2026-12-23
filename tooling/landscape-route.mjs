// Fixed geographic checkpoints. Steer between them with the demo controls.
// Camera and terrain probes only observe the live journey.
import {appendFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {seedFromText,RADIUS,unit,toGeo,fromGeo} from '../src/world.js';
import {WORLD_VERSION,basinForSeed,glacierCenter,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';
import {identities} from './instance-identities.mjs';

const seed='Voyager',quality=process.env.PLANET_QUALITY??'high';
const dir=process.env.PLANET_EVIDENCE??'evidence/cold-'+quality;
const worldSeed=seedFromText(seed),b=basinForSeed(worldSeed);
const point=(x,y)=>watershedDirection(b,x,y);
const center=y=>point(riverCenter(b,y),y);
const west=(y,inland)=>point(riverCenter(b,y)-riverHalfWidth(b,y)-inland,y);
const ice=point(glacierCenter(b,3300),b.length*2.4+3300);
const route=[
 ['ice',ice],['source',center(38000)],['valley',center(33000)],['bend',center(29000)],
 ['inlet',center(22500)],['narrows',center(14000)],['lake',point(5000,3500)],
 ['cove',point(0,-7000)],['spillway',center(-17000)],['outlet',center(-22000)],
 ['forest',west(-29100,310)],['reach',center(-35500)],['fork',center(-42000)],
 ['valley-floor',center(-46500)],['lower',center(-51300)],['last-bend',center(-56000)],
 ['shoal',center(-59700)],['beach',west(-61450,48)]
];
const walk=west(-60380,85);
const metres=(a,b)=>2*RADIUS*Math.asin(Math.min(1,Math.hypot(...a.map((v,i)=>v-b[i]))/2));
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],stops=[];
let page,recording=false,log;
async function begin({R,clips}){
 const p=planetProbe,canvas=document.querySelector('#sky');
 const data=window.routeLog={samples:[],swaps:[],inputs:[],phase:'descent',frames:0,maxGap:0};
 const origin=performance.now();
 const normal=a=>a.map(x=>x/Math.hypot(...a));
 const distance=(a,b)=>R*Math.hypot(...a.map((v,i)=>v-b[i]));
 let last=origin,prev=0,swap=null;
 function observe(){
  const now=performance.now(),dt=now-last,nav=p.nav(),view=p.view(),clearance=p.eyeClearance();
  last=now;data.frames++;data.maxGap=Math.max(data.maxGap,dt);
  if(clearance!==null&&clearance<1.99)data.penetration={now,nav,clearance};
  if(data.phase==='walk'&&(!nav.grounded||Math.abs(clearance-2)>.01))data.contact={now,nav,clearance};
  if(p.lastSwap()&&p.lastSwap()!==swap){
   swap=p.lastSwap();
   data.swaps.push({ms:now-origin,phase:data.phase,jump:distance(swap.priorView.eye,swap.nextView.eye),...swap});
  }
  if(now-prev>99||dt>100){
   prev=now;
   data.samples.push({ms:now-origin,phase:data.phase,dt,nav,view,clearance,stream:p.stats().terrain});
  }
  requestAnimationFrame(observe);
 }
 requestAnimationFrame(observe);
 if(clips){
  const recorder=new MediaRecorder(canvas.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4200000});
  let written=Promise.resolve();
  recorder.ondataavailable=e=>{
   if(e.data.size)written=written.then(()=>new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(e.data);
   })).then(chunk=>window.writeChunk(chunk));
  };
  window.finishVideo=()=>new Promise(resolve=>{recorder.onstop=()=>resolve(written);recorder.stop();});
  recorder.start(1000);
 }
 // The pointer is held on the canvas throughout manual flight. Smooth
 // feedback controls heading, clearance and braking over a fixed course.
 let px=960,py=540;
 const held=new Set();
 const key=(key,on)=>{
  if(held.has(key)===on)return;
  if(on)held.add(key);else held.delete(key);
  window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key}));
  data.inputs.push({ms:performance.now()-origin,key,on});
 };
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const clamp=(v,limit)=>Math.max(-limit,Math.min(limit,v));
 window.navigate=async({name,points,height,pitch,face,walk})=>{
  data.phase=name;
  let index=0,previous=performance.now(),start=previous,stopped=null;
  key('shift',true);
  while(true){
   await new Promise(requestAnimationFrame);
   const now=performance.now(),dt=Math.min(.05,(now-previous)/1000);
   previous=now;
   const nav=p.nav(),{eye,forward,right}=p.view(),d=normal(eye);
   if(now-start>90000||data.contact||data.penetration)throw Error('Route stalled at '+name+' '+index+' '+JSON.stringify(nav));
   const base=2.3*(nav.grounded?4.7:Math.max(7,nav.alt*.28));
   let travel=points[index],range=travel?distance(d,travel):0;
   if(travel&&index<points.length-1&&range<Math.max(90,Math.min(1100,base*2.8))){
    travel=points[++index];range=distance(d,travel);
   }
   const final=index===points.length-1;
   if(travel&&final&&range<Math.max(1.1,base*nav.speedScale*.098)){
    stopped=now;index++;travel=null;
   }
   const target=travel??face;
   const tangent=v=>normal(v.map((x,i)=>x-d[i]*dot(d,v)));
   const error=target?Math.atan2(dot(target,tangent(right)),dot(target,tangent(forward))):0;
   const turn=clamp(error,1.35*dt),tilt=clamp(pitch+Math.asin(clamp(dot(d,forward),1)),.55*dt);
   if(Math.abs(turn)>.001||Math.abs(tilt)>.001){
    px-=turn/.004;py+=tilt/.004;
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:px,clientY:py}));
    data.inputs.push({ms:now-origin,px,py});
   }
   const scale=travel&&final?Math.min(6,Math.max(.2,range/(base*.4))):6;
   if(Math.abs(nav.speedScale-scale)>.01){
    const deltaY=Math.log(nav.speedScale/scale)/.0015;
    canvas.dispatchEvent(new WheelEvent('wheel',{deltaY}));
    data.inputs.push({ms:now-origin,deltaY});
   }
   const climb=!walk&&nav.alt<height*.98,descend=!walk&&(height===2?!nav.grounded:nav.alt>height*1.02);
   key(' ',climb);key('control',descend);
   key('w',!!travel&&Math.abs(error)<.7);
   if(!travel&&!climb&&!descend&&Math.abs(error)<.006&&Math.abs(tilt)<.003&&(!stopped||now-stopped>850))break;
  }
  key('shift',false);
 };
}

try{
 const clips=process.env.PLANET_CLIPS==='1';
 page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 if(clips){
  const path=dir+'/flight.webm';
  await writeFile(path,'',{flag:'wx'});
  await page.exposeFunction('writeChunk',chunk=>appendFile(path,Buffer.from(chunk,'base64')));
 }
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.locator('#seed').fill(seed);await page.locator('#regenerate').click();
 await page.locator('summary').first().click();
 await page.locator('#quality').selectOption(quality);
 await page.locator('#weather').selectOption('0');
 const [lat,lon]=toGeo(ice);
 await page.locator('#coordinates').fill([lat,lon].map(v=>(v*180/Math.PI).toFixed(8)).join(', '));
 await page.locator('#locate').click();await page.locator('#local-light').selectOption('noon');
 await page.locator('summary').first().click();
 await page.mouse.move(960,540);await page.mouse.down();
 await page.mouse.move(960+(.53-lon)/.005,540+(lat-.31)/.005,{steps:10});await page.mouse.up();
 await page.mouse.wheel(0,-3500);
 await page.waitForFunction(()=>planetProbe.nav().alt===400000);
 const stop=async(name,anchor)=>{
  const state=await page.evaluate(anchor=>{
   const p=planetProbe,nav=p.nav(),stats=p.stats();
   return {ms:performance.now(),view:p.view(),nav,stats,env:p.environment(),target:p.target(),
    clearance:p.eyeClearance(),label:document.querySelector('#telemetry').textContent,
    support:anchor?p.terrainAt([anchor])[0]:null,
    instances:anchor&&nav.alt<150?p.propInstances(Math.hypot(nav.x,nav.y)+150):[],
    error:document.querySelector('#sky').getContext('webgl2').getError()};
  },anchor);
  state.name=name;
  if(anchor){
   state.miss=metres(anchor,unit(state.view.eye));
   state.roots=[...identities({...state,point:fromGeo(...state.nav.geo)},anchor,worldSeed,60)];
  }
  delete state.instances;stops.push(state);
  console.log(name,state.label,'miss',state.miss?.toFixed(2),'roots',state.roots?.length);
  await page.screenshot({path:dir+'/'+name+'.png'});
  assert.equal(state.error,0);assert.equal(state.stats.worldVersion,WORLD_VERSION);
  assert.deepEqual(state.stats.resolution,[1920,1080]);assert.equal(state.stats.quality,quality);
  if(anchor)assert.ok(state.miss<25,name+' approach '+state.miss);
  return state;
 };
 const orbit=await stop('orbit');
 assert.ok(metres(orbit.target,ice)<1);
 await page.evaluate(begin,{R:RADIUS,clips});recording=clips;
 await page.locator('#flight').click();await page.keyboard.press('h');
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const landing=await stop('ice',ice);assert.ok(landing.nav.grounded&&landing.miss<5);
 await page.mouse.move(960,540);await page.mouse.down();
 const go=async(name,points,height,pitch,face,walking=false)=>{
  await page.evaluate(args=>window.navigate(args),{name,points,height,pitch,face,walk:walking});
  return stop(name,points.at(-1));
 };
 const path=(a,z)=>route.slice(a,z+1).map(v=>v[1]);
 const at=i=>route[i][1];
 await go('lift',[],1000,.37,at(1));
 await go('valley',path(1,4),1000,.39,at(5));
 await go('lake',path(5,8),1000,.44,at(9));
 await go('canopy',path(9,10),1000,.50,at(11));
 await go('trees',[],100,.28,at(11));
 const forest=await stop('forest',at(10));
 await go('climb',[],1000,.36,at(11));
 await go('junction',path(11,12),1000,.48,at(13));
 await go('bend',path(13,15),1000,.42,at(16));
 await go('coast',path(16,17),1000,.55,center(b.mouth-1000));
 await go('breakers',[],100,.21,center(b.mouth-1000));
 await go('land',[],2,.16,center(b.mouth-1000));
 const beach=await stop('bank',at(17));
 const uphill=await go('walk',[walk],2,.13,center(-60400),true);
 assert.ok(metres(unit(beach.view.eye),unit(uphill.view.eye))>=1000);
 await go('return-lift',[],1000,.42,at(16));
 await go('return-bend',path(15,16).reverse(),1000,.39,at(14));
 await go('return-junction',path(12,14).reverse(),1000,.44,at(11));
 await go('return-canopy',path(10,11).reverse(),1000,.46,at(9));
 await go('return-trees',[],100,.28,at(9));
 const back=await stop('return-forest',at(10));
 await go('return-climb',[],1000,.37,at(9));
 await go('return-lake',path(8,9).reverse(),1000,.43,at(7));
 await go('return-valley',path(4,7).reverse(),1000,.34,at(3));
 await go('return-ice',path(0,3).reverse(),1000,.4,at(1));
 await go('touchdown',[],2,.15,at(1));
 await stop('ice-again',ice);
 await page.mouse.up();
 await page.evaluate(()=>routeLog.phase='ascent');
 await page.keyboard.press('h');await page.locator('#flight').click();
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const end=await stop('finish');
 assert.deepEqual(end.target,orbit.target);assert.ok(end.nav.alt>49999999);
 assert.ok(forest.roots.length>0&&back.roots.length===forest.roots.length);
 const returned=new Map(back.roots);
 for(const [id,{kind,size,variation,d}] of forest.roots){
  const other=returned.get(id);assert.ok(other&&metres(d,other.d)<.05,id);
  assert.deepEqual([kind,size,variation],[other.kind,other.size,other.variation],id);
 }
 assert.deepEqual(errors,[]);
}finally{
 if(recording)await page.evaluate(()=>window.finishVideo());
 log=await page?.evaluate(()=>window.routeLog).catch(()=>null);
 await writeFile(dir+'/route.json',JSON.stringify({seed,quality,route,walk,stops,log,errors,
  revision:process.env.PLANET_REVISION??'working-tree',browser:browser.version()}));
 await browser.close();
}
const worst=Math.max(...log.swaps.map(s=>s.jump));
console.log('frames',log.frames,'swaps',log.swaps.length,'max jump',worst);
assert.ok(log.swaps.length>0&&worst<=.12&&!log.contact&&!log.penetration);
