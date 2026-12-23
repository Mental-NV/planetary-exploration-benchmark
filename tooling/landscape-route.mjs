// Fixed geographic checkpoints. Steer between them with the demo controls.
// Camera and terrain probes only observe the live journey.
import {appendFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {seedFromText,RADIUS,unit,toGeo,fromGeo} from '../src/world.js';
import {WORLD_VERSION,basinForSeed,glacierCenter,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';
import {landingFrame,localDirection} from '../src/landing.js';
import {identities} from './instance-identities.mjs';

const course=process.env.PLANET_ROUTE??'cold',quality=process.env.PLANET_QUALITY??'high';
const dir=process.env.PLANET_EVIDENCE??'evidence/'+course+'-'+quality;
const courses={cold:coldRoute,dry:dryRoute,tropical:tropicalRoute,alpine:alpineRoute};
assert.ok(Object.hasOwn(courses,course),'Unknown landscape route '+course);
const {seed,route,walk,fly}=courses[course]();
const worldSeed=seedFromText(seed),[startName,origin]=route[0];

function coldRoute(){
 const seed='Voyager',b=basinForSeed(seedFromText(seed));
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
 async function fly({go,stop}){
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
  return [forest,back];
 }
 return {seed,route,walk,fly};
}

function dryRoute(){
 const seed='Aster',site=landingFrame(fromGeo(-3.5*Math.PI/180,104.5*Math.PI/180));
 const north=y=>localDirection(site,0,y);
 const plateau=north(-3100),apron=north(-1510),sand=north(-150),walk=north(180);
 const route=[['plateau',plateau],['apron',apron],['sand',sand]];
 async function fly({go,stop}){
  await go('lift',[],1000,.43,sand);
  await go('gorge',[apron],1000,.59,plateau);
  await go('wall',[],100,-.10,plateau);
  await go('rockfall',[],2,.02,plateau);
  const first=await stop('apron',apron);
  await go('dunes',[],100,.23,sand);
  await go('sand-pass',[sand],100,.34,walk);
  await go('land',[],2,.08,walk);
  await stop('sand',sand);
  await go('walk',[walk],2,.06,north(800),true);
  await go('return-lift',[],100,.27,sand);
  await go('return-sand',[sand],100,.23,apron);
  await go('return-wall',[apron],100,-.15,plateau);
  await go('return-rockfall',[],2,.025,sand);
  const back=await stop('return-apron',apron);
  await go('return-gorge',[],1000,.59,plateau);
  await go('rim',[plateau],1000,.42,sand);
  await go('touchdown',[],2,.05,sand);
  return [first,back];
 }
 return {seed,route,walk,fly};
}

function tropicalRoute(){
 const seed='Night',shore=landingFrame(fromGeo(3.972892*Math.PI/180,-4.1244085*Math.PI/180));
 // Rotate the shore frame so the walk heads inland along the local slope.
 const dx=-.810064,dy=.586341;
 const at=(s,l=0)=>localDirection(shore,s*dx+l*dy,s*dy-l*dx);
 const cape=at(-1700,5500),tip=at(-4400,5250),bay=at(-1500),beach=at(10),walk=at(1660);
 const route=[['cape',cape],['tip',tip],['bay',bay],['beach',beach],['grove',walk]];
 async function fly({go,stop}){
  await go('lift',[],1000,.43,tip);
  await go('headland',[tip],1000,.54,cape);
  await go('bay',[bay],1000,.54,beach);
  await go('shoal',[],100,.19,beach);
  await go('shore',[beach],100,.44,bay);
  await go('land',[],2,.15,bay);
  await stop('beach',beach);
  const first=await go('walk',[walk],2,.06,at(1800),true);
  await stop('grove',walk);
  await go('canopy',[],100,.39,at(3560));
  await go('inland',[at(3560)],100,.23,walk);
  const back=await go('return-grove',[walk],100,.59,beach);
  await go('return-beach',[beach],100,.39,bay);
  await go('return-shoal',[bay],100,.32,tip);
  await go('return-lift',[],1000,.38,tip);
  await stop('return-bay',bay);
  await go('return-tip',[tip],1000,.52,cape);
  await go('return-cape',[cape],1000,.56,bay);
  await go('touchdown',[],2,.14,bay);
  return [first,back];
 }
 return {seed,route,walk,fly};
}

function alpineRoute(){
 const seed='123',b=basinForSeed(seedFromText(seed));
 const at=(x,y)=>watershedDirection(b,x,y);
 const glacier=s=>at(glacierCenter(b,s),b.length*2.4+s);
 const channel=y=>at(riverCenter(b,y),y);
 const rim=glacier(9500),ice=glacier(1600),toe=glacier(400),inlet=channel(21500);
 const cove=at(b.width,0),open=at(14500,-8250),spill=channel(-15700);
 const shore=at(-b.width,0),walk=at(-b.width-530,0);
 const route=[['rim',rim],['ice',ice],['toe',toe],['inlet',inlet],['cove',cove],
  ['open',open],['spill',spill],['shore',shore]];
 async function fly({go,stop}){
  await go('lift',[],1000,.55,ice);
  await go('glacier',[glacier(6000),glacier(3300),ice],1000,.54,toe);
  await go('ice',[],100,.46,toe);
  await go('margin',[toe],100,.35,inlet);
  await go('valley',[],1000,.36,inlet);
  await go('inlet',[inlet],1000,.42,cove);
  await go('cove',[channel(12000),at(17950,5950),cove],1000,.65,open);
  await go('shelter',[],100,.27,open);
  await go('exposed',[],1000,.47,open);
  await go('open',[open],1000,.43,spill);
  await go('spill',[at(8100,-9900),spill],1000,.56,shore);
  await go('western',[at(-13200,-6450),at(-20200,0),shore],1000,.44,open);
  await go('bank',[],100,.21,open);
  await go('land',[],2,.11,open);
  const first=await stop('shore',shore);
  await go('walk',[walk],2,.06,at(-b.width-900,0),true);
  await go('return-bank',[],100,.27,shore);
  const back=await go('return-shore',[shore],100,.24,open);
  await go('return-lift',[],1000,.42,spill);
  await go('return-spill',[at(-20200,0),at(-13200,-6450),spill],1000,.45,open);
  await go('return-open',[at(8100,-9900),open],1000,.44,cove);
  await go('return-cove',[cove],1000,.54,inlet);
  await go('return-inlet',[at(17950,5950),channel(12000),inlet],1000,.33,toe);
  await go('return-valley',[toe],1000,.35,rim);
  await go('return-glacier',[ice,glacier(3300),glacier(6000),rim],1000,.48,ice);
  await go('touchdown',[],2,.14,ice);
  return [first,back];
 }
 return {seed,route,walk,fly};
}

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
 const [lat,lon]=toGeo(origin);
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
 assert.ok(metres(orbit.target,origin)<1);
 await page.evaluate(begin,{R:RADIUS,clips});recording=clips;
 await page.locator('#flight').click();await page.keyboard.press('h');
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const landing=await stop(startName,origin);assert.ok(landing.nav.grounded&&landing.miss<5);
 await page.mouse.move(960,540);await page.mouse.down();
 const go=async(name,points,height,pitch,face,walking=false)=>{
  await page.evaluate(args=>window.navigate(args),{name,points,height,pitch,face,walk:walking});
  return stop(name,points.at(-1));
 };
 const [first,back]=await fly({go,stop});
 const returnedSite=await stop(startName+'-again',origin);
 assert.ok(returnedSite.nav.grounded&&returnedSite.miss<5);
 await page.mouse.up();
 await page.evaluate(()=>routeLog.phase='ascent');
 await page.keyboard.press('h');await page.locator('#flight').click();
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const end=await stop('finish');
 assert.deepEqual(end.target,orbit.target);assert.ok(end.nav.alt>49999999);
 assert.ok(first.roots.length>0&&back.roots.length===first.roots.length);
 const returned=new Map(back.roots);
 for(const [id,{kind,size,variation,d}] of first.roots){
  const other=returned.get(id);assert.ok(other&&metres(d,other.d)<.05,id);
  assert.deepEqual([kind,size,variation],[other.kind,other.size,other.variation],id);
 }
 assert.deepEqual(errors,[]);
}finally{
 if(recording)await page.evaluate(()=>window.finishVideo());
 log=await page?.evaluate(()=>window.routeLog).catch(()=>null);
 await writeFile(dir+'/route.json',JSON.stringify({course,seed,quality,route,walk,stops,log,errors,
  revision:process.env.PLANET_REVISION??'working-tree',browser:browser.version()}));
 await browser.close();
}
const worst=Math.max(...log.swaps.map(s=>s.jump));
console.log('frames',log.frames,'swaps',log.swaps.length,'max jump',worst);
assert.ok(log.swaps.length>0&&worst<=.12&&!log.contact&&!log.penetration);
