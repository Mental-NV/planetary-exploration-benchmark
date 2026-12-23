// Exercise each control in isolation. Read the canvas in the event turn,
// before the browser discards the WebGL drawing buffer for presentation.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/environment';
const port=process.env.PLANET_PORT??4173;
const browser=await launchBrowser(),errors=[],results=[];
try {
 await mkdir(dir,{recursive:true});
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.getByText('Environment & telemetry',{exact:true}).click();
 assert.match(await page.locator('#flight-data').textContent(),/0 m\/s · .*solar time · 0.0% air density/);
 async function check(id,value){
  const field=page.locator('#'+id);
  await field.scrollIntoViewIfNeeded();
  assert.ok(await field.isVisible()&&await field.isEnabled());
  const row=await field.evaluate((el,value)=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   const key=el.type==='checkbox'?'checked':'value',initial=el[key];
   const draw=v=>{
    el[key]=v;
    if(el[key]===initial&&v!==initial)throw Error('Value did not change');
    el.dispatchEvent(new Event(el.type==='range'?'input':'change',{bubbles:true}));
   };
   const read=()=>{
    const pixels=new Uint8Array(1920*1080*4);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError())throw Error('Read failed');
    return pixels;
   };
   p.freezeAt(35);
   const before=read(),view=p.view(),env=p.environment();
   draw(value);
   const actual=el[key],after=read(),changedView=p.view(),changedEnv=p.environment();
   draw(initial);
   const restored=read();
   let changed=0,visible=0,drift=0,max=0;
   for(let i=0;i<before.length;i+=4){
    let delta=0;
    for(let j=i;j<i+3;j++){
     delta=Math.max(delta,Math.abs(before[j]-after[j]));
     drift=Math.max(drift,Math.abs(before[j]-restored[j]));
    }
    if(delta)changed++;
    if(delta>=4)visible++;
    max=Math.max(max,delta);
   }
   return {id:el.id,label:el.labels[0].firstChild.textContent.trim(),initial,actual,changed,visible,max,drift,
    view,env,changedView,changedEnv,restoredView:p.view(),restoredEnv:p.environment(),size:p.stats().resolution};
  },value);
  results.push(row);console.log(id,row.initial,row.actual,row.changed,row.visible,row.max,row.drift);
  assert.deepEqual(row.size,[1920,1080]);
  assert.notEqual(row.initial,row.actual);
  assert.equal(row.env.seconds,35);assert.equal(row.changedEnv.seconds,35);
  assert.deepEqual(row.view,row.restoredView);assert.deepEqual(row.env,row.restoredEnv);
  assert.deepEqual(row.view.eye,row.changedView.eye);assert.deepEqual(row.view.forward,row.changedView.forward);
  if(id==='fov'){
   assert.equal(Number(row.actual),value);
   assert.ok(Math.abs(row.view.lens*value/Number(row.initial)-row.changedView.lens)<1e-10);
  }
  else assert.deepEqual(row.view,row.changedView);
  assert.ok(row.visible>100,id+' has no visible effect');
  assert.equal(row.drift,0,id+' did not restore the frame');
 }
 for(const [id,value] of [
  ['exposure',2],['fov',.65],['fov',1],['fov',1.5],['solar',18],['weather','0'],['weather','.72'],['weather','1'],
  ['cloud-density',0],['quality','low'],['quality','medium'],['quality','ultra']
 ])await check(id,value);
 await page.evaluate(()=>planetProbe.galleryPose({site:'sea',altitude:3450,pitch:.08,light:'morning'}));
 await check('wind',0);
 await page.evaluate(()=>planetProbe.galleryPose({site:'sea',altitude:2,pitch:.25,light:'morning'}));
 await check('waves',0);
 await page.evaluate(()=>planetProbe.galleryPose({site:'Temperate forest',altitude:2,yaw:.63,pitch:.23,light:'morning'}));
 await check('terrain-detail',0);
 await check('vegetation-density',0);
 await check('vegetation',false);
 await check('wind',0);
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
