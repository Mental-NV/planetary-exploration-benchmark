// Frozen diagnostic: preserve the world camera and light while changing terrain frames.
// Compare the wave-only signal (wave on less wave off), not the whole mesh image.
const chromium=process.env.PLANET_CHROMIUM?null:(await import('@sparticuz/chromium')).default;
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const quality=process.env.PLANET_QUALITY??'low',fixed=process.env.PLANET_FIXED1080==='1';
assert.ok(['low','medium','high','ultra'].includes(quality),'Unknown quality preset');
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-water-rebase';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:process.env.PLANET_CHROMIUM??await chromium.executablePath(),args:chromium?.args,headless:true});
try{
 const page=await browser.newPage({viewport:fixed?{width:1920,height:1080}:{width:480,height:300}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
 const start='window.planetProbe={';
 assert.ok(source.includes(start));
 await page.route('**/src/main.js',route=>route.fulfill({contentType:'text/javascript',
  body:source.replace(start,`window.planetProbe={
   waterReframe(dx,dy){
    const old=landing,eye=previousCamera,heading={...nav};
    setLanding(localDirection(old,dx,dy));
    const p=worldToSite(landing,relief(landing.d,seed),scale(eye,RADIUS));
    Object.assign(nav,rebaseView(old,landing,heading),{x:p[0],y:p[1],grounded:false});
    alt=p[2]-ground.heightAt(p[0],p[1]);settled=true;render();
    return lastView;
   },
   waterRead(wave){
    tuning.waves.value=String(wave);render();
    const bytes=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==0)throw Error('water readback failed');
    return {w:canvas.width,h:canvas.height,bytes};
   },`)}));
 await page.goto('http://127.0.0.1:'+Number(process.env.PLANET_PORT??4173)+'/?qa'+(fixed?'&fixed1080=1':''));
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error');
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.evaluate(quality=>{
  document.querySelector('#quality').value=quality;
  document.querySelector('#weather').value='0';
  document.querySelector('#vegetation').checked=false;
 },quality);
 await page.keyboard.press('h');
 const rows=[];
 for(const [site,light,yaw] of [['sea','noon',1.3],['sea','morning',.7],['land','noon',1.3]]){
  const row=await page.evaluate(({site,light,yaw})=>{
   const p=window.planetProbe;
   p.galleryPose({site,light,yaw,altitude:7,pitch:.35});
   const a=p.view(),env=p.environment();
   const originOff=p.waterRead(0),originOn=p.waterRead(3);
   const frames=[];
   for(const [dx,dy] of [[120,180],[3100,-900]]){
    p.galleryPose({site,light,yaw,altitude:7,pitch:.35});
    const b=p.waterReframe(dx,dy);
    const off=p.waterRead(0),on=p.waterRead(3);
    const {w,h}=on;
    let signal=0,diff=0,n=0;
    // The lower center is well below the horizon and free of ground controls.
    for(let y=Math.floor(h*.06);y<h*.49;y++)for(let x=Math.floor(w*.13);x<w*.87;x++)for(let c=0;c<3;c++){
     const k=(y*w+x)*4+c;
     const v=originOn.bytes[k]-originOff.bytes[k],u=on.bytes[k]-off.bytes[k];
     signal+=(v*v+u*u)/2;diff+=(v-u)**2;n++;
    }
    const eyeM=Math.hypot(...a.eye.map((v,k)=>v-b.eye[k]))*6371000;
    const basis=Math.max(...['forward','right','up'].map(key=>Math.hypot(...a[key].map((v,k)=>v-b[key][k]))));
    frames.push({env:p.environment(),dx,dy,eyeM,basis,w,h,signalRms:Math.sqrt(signal/n),reframeRms:Math.sqrt(diff/n)});
   }
   return {site,light,frames,env,quality:p.stats().quality};
  },{site,light,yaw});
  assert.equal(row.quality,quality);
  for(const frame of row.frames){
   assert.deepEqual(frame.env,row.env);
   if(fixed)assert.deepEqual([frame.w,frame.h],[1920,1080]);
  }
  rows.push(row);
  await page.screenshot({path:dir+'/'+site+'-'+light+'.png'});
 }
 assert.deepEqual(errors,[]);
 for(const {site,frames} of rows)for(const f of frames){
  assert.ok(f.eyeM<.001&&f.basis<1e-8,JSON.stringify(f));
  if(site==='sea')assert.ok(f.signalRms>1,'ocean control needs visible waves');
  else assert.equal(f.signalRms,0,'dry control changed with wave slider');
 }
 await writeFile(dir+'/result.json',JSON.stringify({browser:browser.version(),quality,fixed,rows,errors},null,2));
 console.log(JSON.stringify(rows));
 if(process.env.PLANET_ALLOW_UNSTABLE_WAVES!=='1')
  for(const {site,frames} of rows)if(site==='sea')for(const f of frames)
   assert.ok(f.reframeRms<f.signalRms*.35,JSON.stringify(f));
}finally{await browser.close();}
