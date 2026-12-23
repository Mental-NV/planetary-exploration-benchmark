// On exposed mountain faces, check how strongly visible contrast
// depends on position inside the planet-aligned 32 m noise lattice.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {sites} from './ridge-sites.mjs';
import {RADIUS} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/strata';
const control=process.env.PLANET_COMPARE?JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8')):null;
const browser=await launchBrowser(),errors=[],rows=[];
await mkdir(dir,{recursive:true});
function inspect({seed,site,altitude,pitch,radius}){
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 document.querySelector('#seed').value=seed;
 document.querySelector('#regenerate').click();
 document.querySelector('#adapt').checked=false;
 document.querySelector('#weather').value='0';
 document.querySelector('#vegetation').checked=false;
 p.galleryPose({site,altitude,pitch,yaw:Math.PI,light:'morning'});
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 const draw=exposure=>{
  document.querySelector('#exposure').value=exposure;
  p.redraw();
  const pixels=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  return pixels;
 };
 const mask=draw(.25),color=draw(1);
 const view=p.view(),{eye,forward,right,up,lens}=view;
 const hist=Array.from({length:3},()=>Array.from({length:16},()=>({sum:0,count:0})));
 const depth=i=>mask[4*i]*65536+mask[4*i+1]*256+mask[4*i+2];
 const luma=i=>.2126*color[4*i]+.7152*color[4*i+1]+.0722*color[4*i+2];
 let count=0,square=0;
 for(let y=8;y<h-8;y+=2)for(let x=8;x<w-8;x+=2){
  const i=x+y*w,code=depth(i),z=2**(code*25/16777215)-1;
  if(z<800||z>6800)continue;
  // Skip horizon and foreground boundaries. A 3% change over
  // twelve pixels would bias the sample toward silhouette edges.
  if(Math.max(...[6,-6,6*w,-6*w].map(d=>Math.abs(depth(i+d)-code)))>28600)continue;
  const u=(x+.5-w/2)*lens/h,v=(y+.5-h/2)*lens/h;
  const contrast=Math.hypot(luma(i+6)-luma(i-6),luma(i+6*w)-luma(i-6*w));
  square+=contrast**2;count++;
  for(let k=0;k<3;k++){
   const m=radius*eye[k]+z*(forward[k]+right[k]*u+up[k]*v);
   const bin=hist[k][Math.floor(m/2)&15];
   bin.count++;bin.sum+=contrast;
  }
 }
 const modulation=hist.map(bins=>{
  let a=0,b=0,total=0;
  for(const [j,{sum,count}] of bins.entries()){
   if(!count)return null;
   const t=2*Math.PI*j/bins.length,mean=sum/count;
   a+=mean*Math.cos(t);b+=mean*Math.sin(t);total+=mean;
  }
  return 2*Math.hypot(a,b)/total;
 });
 const times=[];
 for(let i=0;i<9;i++){
  const start=performance.now();p.redraw();
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  times.push(performance.now()-start);
 }
 return {seed,altitude,view,env:p.environment(),stats:p.stats(),error:gl.getError(),hist,modulation,
  count,contrast:Math.sqrt(square/count),median:times.sort((a,b)=>a-b)[4],
  png:gl.canvas.toDataURL('image/png').split(',')[1]};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/cloud-compositor.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace(' vec3 base=radiance(uv);',`
   if(exposure<.26){
    float z=round(texture(sceneDepth,uv).r*16777215.);
    outColor=vec4(floor(z/65536.),mod(floor(z/256.),256.),mod(z,256.),255.)/255.;
    return;
   }
   vec3 base=radiance(uv);`);
  assert.notEqual(body,source);
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [seed,site] of sites)for(const altitude of [1000,240]){
  const pitch=altitude===240&&(seed==='Voyager'||seed==='Survey-f82229cb90')?-.26:0;
  const {png,...r}=await page.evaluate(inspect,{seed,site,altitude,pitch,radius:RADIUS});
  rows.push(r);
  assert.ok(r.count>90000&&r.contrast>0&&r.modulation.every(Number.isFinite),seed);
  console.log(seed,altitude,r.count,r.modulation.map(x=>x?.toFixed(3)),r.contrast?.toFixed(2),r.median.toFixed(2));
  await writeFile(dir+'/'+seed+'-'+altitude+'.png',Buffer.from(png,'base64'));
  assert.equal(r.error,0);assert.deepEqual(r.stats.resolution,[1920,1080]);
  assert.equal(r.stats.quality,'high');assert.equal(r.env.exposure,1);
 }
 assert.deepEqual(errors,[]);
 if(control){
  const match=rows=>rows.map(({view,env,count})=>({view,env,count}));
  assert.deepEqual(match(rows),match(control.rows));
  const snow=process.env.PLANET_SNOW==='1';
  const strength=sample=>sample.filter(r=>(r.seed==='123')===snow).flatMap(r=>r.modulation).reduce((a,b)=>a+b,0);
  assert.ok(strength(rows)<.5*strength(control.rows),'repeating grid on '+(snow?'snow':'exposed rock'));
  for(const [i,r] of rows.entries()){
   const ref=control.rows[i];
   if(r.seed===(snow?'123':'Voyager')){
    assert.ok(Math.max(...r.modulation)<.03,'repeating grid on '+r.seed);
    assert.ok(r.contrast>=ref.contrast,'loss of detail on '+r.seed);
   }
   if(!snow&&r.seed==='123')assert.deepEqual(r.hist,ref.hist,'snow control');
   if(snow&&r.seed!=='123'){
    // Patches of snow can also be present on a mostly bare ridge.
    assert.ok(Math.max(...r.modulation)<.03,'repeating grid on '+r.seed);
    assert.ok(Math.abs(r.contrast/ref.contrast-1)<.01,'rock contrast on '+r.seed);
   }
  }
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,rows}));
 await browser.close();
}
