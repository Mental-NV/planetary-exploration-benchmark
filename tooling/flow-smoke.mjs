import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {basinForSeed,riverCenter,forkCenter,watershedDirection} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';
import {add,dot,scale,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/flow';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const foam=process.env.PLANET_FOAM==='1';
 if(foam)await page.route('**/src/ground.glsl',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace('vec3 localSlope=worldSlope*tangentToWorld;',
   'outColor=vec4(vec3(foam),coverage);return;$&');
  assert.notEqual(body,source);
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.evaluate(()=>{
  document.querySelector('#weather').value='0';
  document.querySelector('#adapt').checked=false;
 });
 const b=basinForSeed(seedFromText('Aster'));
 // Point the top of the image downstream using the CPU centerline, independently
 // of the velocity in the shader. GL readback starts at the bottom of the view.
 for(const [name,y,east,wind=1] of [
  ['bend',-28000],['fork',-31000],['pool',-13500],['outlet',-11500],['mouth',b.mouth],
  ['shelter',0,b.width],['open',0,0],['calm',0,0,0]
 ]){
  if(foam&&!['bend','fork','pool','outlet','mouth'].includes(name))continue;
  const center=name==='fork'?forkCenter:riverCenter;
  const x=east??center(b,y),frame=landingFrame(watershedDirection(b,x,y));
  const downstream=add(scale(b.east,center(b,y-1)-center(b,y+1)),scale(b.north,-2));
  const yaw=Math.atan2(dot(downstream,frame.east),dot(downstream,frame.north));
  const row=await page.evaluate(({x,y,yaw,wind,foam})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#wind').value=String(wind);
   p.watershedScene('Reed',y,12,x);
   p.shiftTo(0,0,12,{pitch:Math.PI/2,yaw});
   const view=p.view(),width=320,height=256;
   const read=t=>{
    const a=new Uint8Array(width*height*4);
    p.freezeAt(t);
    gl.readPixels(240,97,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a);
    return a;
   };
   const a=read(35),start=performance.now(),b=read(35.25),r=read(35);
   const readbackMs=(performance.now()-start)/2;
   let square=0,repeat=0;
   for(let i=0;i<a.length;i++){
    square+=(a[i]-b[i])**2;
    repeat=Math.max(repeat,Math.abs(a[i]-r[i]));
   }
   // Search signed vertical lags at fixed horizontal position. Compare
   // identical regions so cropping cannot bias the inferred direction.
   let lag=0,best=Infinity;
   for(let j=-44;j<=44;j++){
    let loss=0;
    for(let i=44*width;i<(height-44)*width;i+=2)
     loss+=(a[4*i+1]-b[4*(i+j*width)+1])**2;
    if(loss<best){lag=j;best=loss;}
   }
   let motion=null;
   if(foam){
    const rms=(u,v)=>{
     let sum=0;
     for(let i=1;i<u.length;i+=4)sum+=(u[i]-v[i])**2;
     return Math.sqrt(sum/(width*height));
    };
    // Each track resets while its contribution is zero. Compare a 2 ms
    // window across each wrap with the same interval on either side.
    const wraps=[36,40].map(t=>{
     const frames=[-.003,-.001,.001,.003].map(dt=>read(t+dt));
     return frames.slice(1).map((f,i)=>rms(f,frames[i]));
    });
    motion={after4:rms(a,read(39)),after8:rms(a,read(43)),wraps};
    p.freezeAt(35);
   }
   return {view,motion,lag,readbackMs,speed:lag*view.lens*12/(.25*gl.drawingBufferHeight),
    rms:Math.sqrt(square/(width*height*3)),repeat,clearance:p.eyeClearance(),
    error:gl.getError(),stats:p.stats(),env:p.environment()};
  },{x,y,yaw,wind,foam});
  samples.push({name,x,y,...row});
  console.log(name,row.lag,row.speed.toFixed(2),row.rms.toFixed(2),row.repeat,row.readbackMs.toFixed(1));
  assert.equal(row.error,0);assert.equal(row.repeat,0);
  assert.ok(Math.abs(row.clearance-12)<.01);
  assert.deepEqual(row.stats.resolution,[800,450]);
  await page.screenshot({path:dir+'/'+name+'.png'});
  if(foam)console.log(name,JSON.stringify(row.motion));
  if(process.env.PLANET_CLIPS==='1'&&['bend','open','shelter','mouth'].includes(name)){
   await mkdir(dir+'/'+name,{recursive:true});
   for(let i=0;i<60;i++){
    const data=await page.evaluate(i=>{
     planetProbe.freezeAt(35+i/24);
     return document.querySelector('#sky').toDataURL('image/png').split(',')[1];
    },i);
    await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(data,'base64'));
   }
  }
 }
 assert.deepEqual(errors,[]);
 const byName=Object.fromEntries(samples.map(r=>[r.name,r]));
 for(const name of ['bend','fork','pool','outlet','mouth'])
  assert.ok(byName[name].lag>0,name+' should flow downstream');
 assert.ok(byName.bend.speed>byName.pool.speed,'faster in the steep reach');
 if(foam){
  for(const {motion,name} of samples){
   assert.ok(motion.after4>1&&motion.after8>1,name+' repeats the foam pattern');
   for(const [left,across,right] of motion.wraps)
    assert.ok(across<=2*Math.max(left,right)+.1,name+' jumps at a track reset');
  }
 }else{
  assert.ok(byName.open.rms>byName.shelter.rms*1.5,'shelter reduces ripples');
  assert.ok(byName.open.rms>byName.calm.rms*1.5,'wind increases exposed ripples');
 }
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
