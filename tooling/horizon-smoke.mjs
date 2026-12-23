import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-horizon';
const alts=(process.env.PLANET_HORIZON_ALT??'13000,10000,8000').split(',').map(Number);
const phases=(process.env.PLANET_HORIZON_PHASES??'descent').split(',');
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.keyboard.press('h');
 await page.evaluate(()=>{
  for(const [id,value,event] of [['weather','0','change'],['quality','low','change'],['vegetation',false,'change']]){
   const el=document.getElementById(id);
   if(typeof value==='boolean')el.checked=value;else el.value=value;
   el.dispatchEvent(new Event(event,{bubbles:true}));
  }
 });
 const samples=[];
 for(const phase of phases)for(const alt of alts){
  const poses=[];
  for(const mode of ['sky','far','near','normal']){
   const state=await page.evaluate(([a,m,p])=>window.planetProbe.horizonScene(a,m,p),[alt,mode,phase]);
   await page.screenshot({path:dir+'/'+phase+'-'+alt+'-'+mode+'.png',timeout:45000});
   poses.push(state);
  }
  for(const p of poses){
   assert.deepEqual(p.camera,poses[0].camera);
   const limb=alt>=4200&&alt<18000;
   assert.equal(p.rings>0,p.mode==='near'||p.mode==='normal'&&alt<18000||p.mode==='far'&&limb);
  }
  const composite=await page.evaluate(([alt,phase])=>{
   const g=document.querySelector('canvas').getContext('webgl2');
   const {drawingBufferWidth:w,drawingBufferHeight:h}=g;
   const layers=['sky','far','near','normal'].map(mode=>{
    window.planetProbe.horizonScene(alt,mode,phase);
    const rgba=new Uint8Array(w*h*4);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,rgba);
    return rgba;
   });
   const [sky,far,near,actual]=layers;
   const t=Math.max(0,Math.min(1,(alt-4200)/11800));
   const a=1-t*t*(3-2*t);
   let count=0,maxDelta=0,above8=0;
   for(let i=0;i<actual.length;i+=4){
    if(Math.max(...[0,1,2].map(j=>Math.abs(sky[i+j]-near[i+j])))<12)continue;
    count++;
    const d=Math.max(...[0,1,2].map(j=>Math.abs(actual[i+j]-((1-a)*far[i+j]+a*near[i+j]))));
    maxDelta=Math.max(maxDelta,d);if(d>8)above8++;
   }
   return {count,maxDelta,above8,alpha:a,glError:g.getError()};
  },[alt,phase]);
  assert.ok(composite.count>1000);
  assert.equal(composite.glError,0);
  assert.equal(composite.above8,0,JSON.stringify({alt,phase,...composite}));
  if(alt>4200&&alt<16000){
   // The reflection pass adds a draw below 13 km. Terrain batches
   // still require equal depth and colour submissions.
   const reflection=Number(alt<13000);
   assert.ok(poses[2].draws>reflection);
   assert.equal(poses[3].draws-reflection,2*(poses[2].draws-reflection));
  }else if(alt>=16000&&alt<18000){
   assert.equal(poses[3].draws,poses[1].draws);
   assert.ok(poses[3].rings<poses[2].rings);
  }
  samples.push({poses,composite});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({samples,errors}));
} finally { await browser.close(); }
