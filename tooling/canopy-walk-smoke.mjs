// Follow a dry tributary margin into the first trees with exposure locked.
// Compare direct reflection against an unobstructed draw at the same instant.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {basinForSeed,forkCenter,watershedDirection} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';
import {dot,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/canopy-walk';
const clips=process.env.PLANET_CLIPS==='1';
await mkdir(dir,{recursive:true});
const previous=process.env.PLANET_COMPARE&&JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
const browser=await launchBrowser(),errors=[],results=[];
async function isolate(page){
 // Remove sky fill, then show shadow coverage in red, the direct term in
 // green and a dry terrain mask in blue. Keep geometry and materials.
 const replace=async(file,pairs)=>page.route('**/src/'+file,async route=>{
  const response=await route.fetch();
  let body=await response.text();
  for(const [a,b] of pairs){
   assert.ok(body.includes(a),a);
   body=body.replace(a,b);
  }
  await route.fulfill({response,body});
 });
 await replace('cloud-compositor.js',[['vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?']]);
 await replace('props-renderer.js',[['outColor=vec4(sceneOutput(c),1.);','outColor=vec4(0.,0.,0.,1.);']]);
 await replace('ground.glsl',[
  ['return sky+vec3(shadow*l','return vec3(shadow*l'],
  ['vec3 dry=ground*lit;','vec3 dry=vec3(0.);'],
  ['outColor=vec4(sceneOutput(c),coverage);',
   'outColor=vec4(foliageShadow(localPos,.00062),min(1.,dry.g*16.),ocean==0.?1.:0.,coverage);']
 ]);
}
function sample({distance,yaw,isolated}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 const x=distance*Math.sin(yaw),y=distance*Math.cos(yaw);
 p.walkTo(x,y);
 const read=value=>{
  p.shadows(value);
  const a=new Uint8Array(4*960*384);
  gl.readPixels(480,0,960,384,gl.RGBA,gl.UNSIGNED_BYTE,a);
  return a;
 };
 const on=read(true),off=read(false),back=read(true);
 let visible=0,shade=0,highlights=0,beam=0,reflected=0,open=0,delta=0,peak=0,changed=0,sum=0,square=0;
 let partial=0,residual=0;
 for(let i=0;i<on.length;i+=4){
  const g=on[i+1];
  if(!isolated){
   sum+=g;square+=g*g;
   if(off[i+1]-g>=5)changed++;
   continue;
  }
  if(on[i+2]!==255||off[i+2]!==255)continue;
  visible++;
  if(on[i]===255){
   shade++;
   if(off[i+1]>=4){
    highlights++;
    beam+=off[i+1];
    reflected+=g;
   }
  }else if(on[i]===0){
   open++;
   delta+=Math.abs(off[i+1]-g);
   peak=Math.max(peak,Math.abs(off[i+1]-g));
  }else if(off[i+1]>=4&&off[i+1]<255){
   partial++;
   residual+=Math.abs(g-off[i+1]*(1-on[i]/255));
  }
 }
 const mean=sum/(on.length/4),stdev=Math.sqrt(square/(on.length/4)-mean*mean);
 return {distance,visible,shade,highlights,beam,reflected,open,delta,peak,partial,residual,changed,mean,stdev,
  repeat:on.every((v,i)=>v===back[i]),view:p.view(),env:p.environment(),clearance:p.eyeClearance(),
  stats:p.stats(),error:gl.getError(),png:isolated?null:canvas.toDataURL().split(',')[1]};
}
async function walk(page,name){
 await mkdir(dir+'/'+name,{recursive:true});
 await page.evaluate(()=>planetProbe.walkTo(0,0));
 await page.keyboard.press('p');
 await page.mouse.move(960,610);await page.mouse.down();
 await page.keyboard.down('w');
 const frames=[];
 for(let i=0;i<144;i++){
  await page.clock.fastForward(Math.round((i+1)*1000/24)-Math.round(i*1000/24));
  const t=Math.max(0,Math.min(1,(i-18)/104));
  await page.mouse.move(960,610-150*t*t*(3-2*t));
  const {png,...frame}=await page.evaluate(()=>{
   const p=planetProbe,canvas=document.querySelector('#sky');
   p.redraw();
   return {png:canvas.toDataURL().split(',')[1],view:p.view(),nav:p.nav(),env:p.environment(),
    clearance:p.eyeClearance(),error:canvas.getContext('webgl2').getError()};
  });
  assert.ok(frame.nav.grounded&&Math.abs(frame.clearance-2)<.01);
  assert.equal(frame.env.exposure,1);assert.equal(frame.error,0);
  await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(png,'base64'));
  frames.push(frame);
 }
 await page.keyboard.up('w');await page.mouse.up();
 const {x,y}=frames.at(-1).nav;
 assert.ok(Math.hypot(x,y)>27);
 return frames;
}
const sites=[['Aster',-32600,5.2],['Voyager',-29100,17.2]];
try{
 for(const isolated of [false,true]){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  if(clips&&!isolated)await page.clock.install();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  if(isolated)await isolate(page);
  await page.goto(demoURL+'?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  if(clips&&!isolated)await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
  await page.keyboard.press('h');
  for(const [name,y,hour] of sites){
   const b=basinForSeed(seedFromText(name)),x=forkCenter(b,y)+b.forkSide*(b.fork+12);
   const site=watershedDirection(b,x,y),frame=landingFrame(site);
   const yaw=Math.atan2(dot(b.east,frame.east),dot(b.east,frame.north));
   await page.evaluate(({name,hour,yaw,site})=>{
    document.querySelector('#seed').value=name;
    document.querySelector('#regenerate').click();
    document.querySelector('#weather').value='0';
    document.querySelector('#adapt').checked=false;
    planetProbe.galleryPose({site,altitude:2,yaw,pitch:.42});
    const slider=document.querySelector('#solar');
    slider.value=hour;slider.dispatchEvent(new Event('input'));
   },{name,hour,yaw,site});
   const samples=[];
   for(let distance=0;distance<=30;distance+=3){
    const {png,...row}=await page.evaluate(sample,{distance,yaw,isolated});
    samples.push(row);
    if(png)await writeFile(dir+'/'+name+'-'+distance+'.png',Buffer.from(png,'base64'));
    assert.equal(row.env.exposure,1);
    assert.deepEqual(row.env.sun,samples[0].env.sun);
    assert.deepEqual(row.stats.resolution,[1920,1080]);
    assert.equal(row.stats.quality,'high');assert.equal(row.error,0);
    assert.ok(Math.abs(row.clearance-2)<.01);assert.ok(row.repeat);
   }
   const total=key=>samples.reduce((n,r)=>n+r[key],0);
   const stats=Object.fromEntries(['visible','shade','highlights','beam','reflected','open','delta','partial','residual'].map(k=>[k,total(k)]));
   const result={name,x,y,hour,yaw,isolated,samples,stats};
   results.push(result);
   if(isolated){
    stats.peak=Math.max(...samples.map(r=>r.peak));
    stats.meanError=stats.residual/stats.partial;
    console.log(name,stats);
    assert.ok(stats.highlights>100000&&stats.open>500000&&stats.partial>10000);
    if(!process.env.PLANET_RECORD){
     assert.ok(stats.reflected/stats.beam<.001);
     assert.ok(stats.meanError<1);
     assert.ok(stats.peak<=1);
    }
   }else{
    assert.ok(samples.some(r=>r.changed<20000)&&samples.some(r=>r.changed>150000));
    if(clips)result.frames=await walk(page,name);
   }
   if(previous){
    const prior=previous.results.find(r=>r.name===name&&r.isolated===isolated);
    const poses=r=>r.samples.map(({view,env})=>({view,env}));
    assert.deepEqual(poses(result),poses(prior));
    if(isolated){
     for(const key of ['visible','shade','partial','open','beam','highlights'])assert.equal(stats[key],prior.stats[key]);
     assert.ok(stats.meanError<prior.stats.meanError);
    }else if(clips)assert.deepEqual(result.frames,prior.frames);
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({results,errors,browser:browser.version()},null,2));
 await browser.close();
}
