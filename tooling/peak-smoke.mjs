// At depth discontinuities compare opacity on the crest with nearby
// pixels on the same face. Use clear air as the fixed-pose color control.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {sites} from './ridge-sites.mjs';
const dir=process.env.PLANET_EVIDENCE??'evidence/peaks';
await mkdir(dir,{recursive:true});
const baseline=process.env.PLANET_COMPARE?JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8')):null;
const errors=[],rows=[],layers=[],motion=[],browser=await launchBrowser();
const views=[[1.75,-.08],[3.14,-.18],[3.25,-.1],[2.34,-.16],[.77,-.18],[3.53,-.13]];

function sample({weather,altitude}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 document.querySelector('#weather').value=weather;
 const w=canvas.width,h=canvas.height;
 const read=value=>{
  document.querySelector('#exposure').value=String(value);p.redraw();
  const bytes=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return bytes;
 };
 const mask=read(.25);
 p.shiftTo(0,0,altitude,{roll:Math.PI});
 const flipped=read(.25);
 p.shiftTo(0,0,altitude,{roll:0});
 const rgb=read(1);
 const depth=i=>256*mask[4*i+1]+mask[4*i+2];
 const opacity=i=>mask[4*i];
 const luma=i=>.2126*rgb[4*i]+.7152*rgb[4*i+1]+.0722*rgb[4*i+2];
 const close=[],distant=[],foreground=[],background=[],rollFront=[],rollBack=[];
 // Compare the same cloudy rays after reversing the sampling pattern.
 function compare(i,values){
  const j=w*h-1-i,q=256*flipped[4*j+1]+flipped[4*j+2];
  if(Math.abs(depth(i)-q)<2)values.push(Math.abs(opacity(i)-flipped[4*j]));
 }
 let cuts=0,visible=0,veiled=0,opaque=0,clear=0;
 const levels=metres=>65535*Math.log2(1+metres)/25;
 const inner=levels(600),near=levels(3500),far=levels(8000),limit=levels(40000);
 for(let i=8*w;i<(h-8)*w;i++){
  const z=depth(i),back=depth(i+w);
  if(opacity(i)===0)clear++;
  if(opacity(i)>=245)opaque++;
  if(z>=inner&&z<near)close.push(luma(i));
  if(z>=far&&z<limit)distant.push(luma(i));
  // Doubling the distance advances 1/25 of the log depth range.
  if(z<inner||z>far||back-z<65535/25)continue;
  cuts++;
  compare(i,rollFront);compare(i+w,rollBack);
  const front=i-4*w,rear=i+5*w;
  if(Math.abs(depth(front)-z)>160||Math.abs(depth(rear)-back)>160)continue;
  if(Math.abs(luma(front)-luma(rear))>12)visible++;
  if(opacity(rear)-opacity(front)>=32)veiled++;
  // Exclude the end of a wisp or a second nearby silhouette.
  if(Math.abs(opacity(front-2*w)-opacity(front))<=3&&Math.abs(opacity(rear+2*w)-opacity(rear))<=3){
   foreground.push(opacity(i)-opacity(front));
   background.push(opacity(rear)-opacity(i+w));
  }
 }
 const describe=values=>{
  let sum=0,square=0,peak=0,above=0;
  for(const v of values){sum+=v;square+=v*v;peak=Math.max(peak,Math.abs(v));if(v>=8)above++;}
  const n=values.length||1,mean=sum/n;
  return {count:values.length,mean,rms:Math.sqrt(square/n),stdev:Math.sqrt(Math.max(0,square/n-mean*mean)),peak,above};
 };
 return {cuts,visible,veiled,opaque,clear,near:describe(close),far:describe(distant),
  front:describe(foreground),back:describe(background),rollFront:describe(rollFront),rollBack:describe(rollBack),
  stats:p.stats(),view:p.view(),env:p.environment(),
  error:gl.getError(),png:canvas.toDataURL().split(',')[1]};
}
function aggregate(rows,key){
 const samples=rows.filter(r=>r.weather!=='0').map(r=>r[key]);
 const sum=f=>samples.reduce((n,r)=>n+f(r),0),count=sum(r=>r.count);
 return {count,above:sum(r=>r.above),rms:Math.sqrt(sum(r=>r.count*r.rms**2)/count),peak:Math.max(...samples.map(r=>r.peak))};
}
async function traverse(page){
 // Use the ordinary renderer for the timed views and recording.
 await page.unrouteAll();
 await page.reload();
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 await page.keyboard.press('h');
 await mkdir(dir+'/crest',{recursive:true});
 const [name,site]=sites[3],[yaw,pitch]=views[3];
 await page.evaluate(({name,site,yaw,pitch})=>{
  document.querySelector('#seed').value=name;document.querySelector('#regenerate').click();
  document.querySelector('#weather').value='.38';
  planetProbe.galleryPose({site,altitude:60,yaw,pitch,light:'morning'});
 },{name,site,yaw,pitch});
 for(let i=0;i<96;i++){
  const step=Math.min(i,95-i);
  const {png,...frame}=await page.evaluate(({step,yaw,pitch})=>{
   const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
   p.shiftTo(.8*step,0,60,{yaw:yaw+.002*step,pitch});
   p.freezeAt(35+step/24);
   const t=performance.now();p.redraw();
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   return {ms:performance.now()-t,view:p.view(),env:p.environment(),error:gl.getError(),png:canvas.toDataURL().split(',')[1]};
  },{step,yaw,pitch});
  assert.equal(frame.error,0);motion.push(frame);
  const bytes=Buffer.from(png,'base64');
  if(i>=48)assert.ok(bytes.equals(await readFile(dir+'/crest/'+step+'.png')),'rewind '+i);
  await writeFile(dir+'/crest/'+i+'.png',bytes);
 }
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/cloud-compositor.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace(' vec3 base=radiance(uv);',`
   if(exposure<.26){
    float q=round(texture(sceneDepth,uv).r*65535.);
    outColor=vec4(cloud.a,floor(q/256.)/255.,mod(q,256.)/255.,1.);return;
   }
   $&`);
  assert.notEqual(body,source);
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [index,yaw,pitch,altitude] of [...views.map(([yaw,pitch],i)=>[i,yaw,pitch,60]),
  [0,2.79,0,140],[2,4.19,0,140],[4,.38,0,140],[5,3.7,0,270]]){
  const [name,site]=sites[index],crest=altitude===60;
  await page.evaluate(({name,site,yaw,pitch,altitude})=>{
   document.querySelector('#seed').value=name;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
   document.querySelector('#adapt').checked=false;
   planetProbe.galleryPose({site,altitude,yaw,pitch,light:'morning'});
  },{name,site,yaw,pitch,altitude});
  const fixed=await page.evaluate(()=>planetProbe.view());
  for(const weather of crest?['0','.38','.72','1']:['0','.72']){
   const {png,...r}=await page.evaluate(sample,{weather,altitude});
   (crest?rows:layers).push({name,weather,...r});
   assert.equal(r.error,0);assert.deepEqual(r.view,fixed);
   assert.equal(r.env.weatherAmount,Number(weather));assert.equal(r.env.exposure,1);
   assert.deepEqual(r.stats.resolution,[1920,1080]);assert.equal(r.stats.quality,'high');
   if(weather==='0')assert.equal(r.clear,1920*(1080-16));
   if(crest)assert.ok(r.rollFront.count>1000&&r.rollBack.count>1000);
   else{
    assert.ok(r.near.count>100000&&r.far.count>5000);
    if(weather==='0')assert.ok(r.far.mean-r.near.mean>10);
    console.log(name,weather,r.near.count,r.far.count,r.near.mean.toFixed(1),r.far.mean.toFixed(1));
   }
   await writeFile(dir+'/'+(crest?'':'layers-')+name+'-'+weather+'.png',Buffer.from(png,'base64'));
  }
 }
 for(const key of ['front','back','rollFront','rollBack']){
  const summary=aggregate(rows,key);
  console.log(key,summary);
  if(baseline){
   const prior=aggregate(baseline.rows,key);
   if(key.startsWith('roll'))assert.equal(summary.count,prior.count);
   assert.ok(summary.rms<prior.rms&&summary.above<prior.above,key);
  }
 }
 if(process.env.PLANET_CLIPS==='1')await traverse(page);
 if(baseline){
  const poses=list=>list.map(({view,env})=>({view,env}));
  for(const [a,b] of [[rows,baseline.rows],[layers,baseline.layers],[motion,baseline.motion]])assert.deepEqual(poses(a),poses(b));
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({rows,layers,motion,errors,browser:browser.version()},null,2));
 await browser.close();
}
