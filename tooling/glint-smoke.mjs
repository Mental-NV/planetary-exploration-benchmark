// Compare the direct solar term from each real water pass before
// atmospheric scattering and exposure. Full-color motion is separate.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {fromGeo,dot} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {solarViewHours,sunAtHour} from '../src/tour.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/glint';
const url='http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
const site=fromGeo(.12,-2.524),frame=landingFrame(site);
const hour=Math.round(solarViewHours(site,.105).dawn*20)/20,sun=sunAtHour(hour);
const yaw=Math.atan2(dot(sun,frame.east),dot(sun,frame.north));
async function start(diagnostic){
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const intercept=async(file,edit)=>page.route('**/src/'+file,async route=>{
  const response=await route.fetch(),source=await response.text(),body=edit(source);
  assert.notEqual(body,source,file);
  await route.fulfill({response,body});
 });
 if(diagnostic){
  // The normal far view retains a geometric limb. Exclude that overlap
  // here so no foreground triangle can act as its own orbital control.
  await intercept('main.js',s=>s.replace("&&viewIsolation!=='sky'&&alt>=4200",
   "&&viewIsolation!=='sky'&&viewIsolation!=='far'&&alt>=4200"));
  await intercept('cloud-compositor.js',s=>s.replace('vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?'));
  // Measure just the contribution added to water, including shadowing.
  await intercept('ground.glsl',s=>s.replace(/ sea\+=.*?;/,
   ' vec3 beforeSun=sea;$&float beam=(sea.r-beforeSun.r)*ocean;outColor=vec4(beam/(1.+beam),ocean,1.,coverage);return;'));
  await intercept('orbit.glsl',s=>s.replace('c=albedo*','c=vec3(0.)*')
   .replace('c=atmosphericLight(c,','if(p.x<=0.)c=vec3(0.);outColor=vec4(c.r/(1.+c.r),0.,0.,1.);return;c=atmosphericLight(c,'));
 }
 await page.goto(url);
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.evaluate(({site,yaw,hour})=>{
  document.querySelector('#weather').value='0';
  planetProbe.galleryPose({site,altitude:15500,yaw,pitch:.136});
  const solar=document.querySelector('#solar');
  solar.value=hour;solar.dispatchEvent(new Event('input'));
 },{site,yaw,hour});
 return page;
}

try{
 const page=await start(true);
 for(const waves of [0,1,3])for(const alt of [4200,4500,8000,10000,12999,13000,15500]){
  const row=await page.evaluate(({alt,waves})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#waves').value=waves;
   const width=960,height=320;
   function sample(mode){
    p.horizonScene(alt,mode,'survey');
    const data=new Uint8Array(width*height*4);
    gl.readPixels(480,380,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data;
   }
   const far=sample('far'),near=sample('near');
   const field=(data)=>{
    let sum=0,x=0,y=0,xx=0,yy=0,peak=0;
    for(let i=0;i<width*height;i++){
     if(near[4*i+1]<254)continue;
     const v=data[4*i];peak=Math.max(v,peak);
     const u=i%width,w=Math.floor(i/width);
     sum+=v;x+=v*u;y+=v*w;xx+=v*u*u;yy+=v*w*w;
    }
    if(!sum)return {sum,peak};
    x/=sum;y/=sum;
    return {sum,x,y,peak,sigmaX:Math.sqrt(xx/sum-x*x),sigmaY:Math.sqrt(yy/sum-y*y)};
   };
   const a=field(far),b=field(near);
   let count=0,total=0,max=0;
   for(let i=0;i<far.length;i+=4){
    if(near[i+1]<254)continue;
    const d=Math.abs(near[i]-far[i]);
    count++;total+=d*d;max=Math.max(max,d);
   }
   return {count,far:a,near:b,delta:a.sum&&b.sum?Math.hypot(a.x-b.x,a.y-b.y):null,rms:Math.sqrt(total/count),max,
    error:gl.getError(),view:p.view()};
  },{alt,waves});
  results.push({alt,waves,...row});
  console.log(waves,alt,row.count,row.far.peak,row.near.peak,row.delta?.toFixed(3)??'absent',row.rms.toFixed(3),row.max);
 }
 await page.close();
 if(process.env.PLANET_CLIPS==='1'){
  const normal=await start(false);
  await mkdir(dir+'/flight',{recursive:true});
  const frames=[];
  for(let i=0;i<96;i++){
   const altitude=18000*Math.pow(1/24,(1-Math.cos(Math.min(i,95-i)*2*Math.PI/95))*.5);
   const {data,error}=await normal.evaluate(alt=>{
    const canvas=document.querySelector('#sky');
    planetProbe.horizonScene(alt,'normal','survey');
    return {data:canvas.toDataURL('image/png').split(',')[1],error:canvas.getContext('webgl2').getError()};
   },altitude);
   assert.equal(error,0);
   if(i<48)frames.push(data);
   else assert.equal(data===frames[95-i],true,'reversed frame '+i);
   await writeFile(dir+'/flight/'+i+'.png',Buffer.from(data,'base64'));
  }
  await normal.close();
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.equal(r.error,0);assert.ok(r.count>100000&&r.far.peak>60);
  if(!process.env.PLANET_BASELINE){
   assert.ok(r.delta!==null&&r.delta<1&&r.rms<1&&r.near.peak>60,JSON.stringify(r));
   if(r.waves)assert.ok(r.far.sigmaY>r.far.sigmaX,'expected an elongated path of reflected light');
  }
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({site,hour,yaw,browser:browser.version(),errors,results},null,2));
 await browser.close();
}
