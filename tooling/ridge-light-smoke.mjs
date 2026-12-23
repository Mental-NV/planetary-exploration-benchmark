// Compare the beam blocked by a ridge on the ground and on objects. For
// before/after captures, PLANET_COLOR=1 keeps both original shader programs.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/ridge-light';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const normal=process.env.PLANET_COLOR==='1';
 if(!normal){
  const replace=async(file,match,value)=>page.route('**/src/'+file,async route=>{
   const response=await route.fetch(),source=await response.text();
   assert.ok(source.includes(match),file);
   await route.fulfill({response,body:source.replace(match,value)});
  });
  await replace('cloud-compositor.js','vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?');
  await replace('ground.glsl','outColor=vec4(sceneOutput(c),coverage);',
   'outColor=vec4((1.-shadowLight)/.62,0.,1.,coverage);');
  await replace('props-renderer.js','outColor=vec4(sceneOutput(c),1.);','outColor=vec4((1.-ridgeLight)/.62,0.,.5,1.);');
 }
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,id,x,y,hour,kind] of [
  ['Voyager','Reed',3430,35277,4.4,'shade'],
  ['Night','Reed',2500,17000,10.4,'shade'],
  ['Night','Reed',2500,17000,11.6,'sun'],
  ['Aster','Vale',11000,29597,13.1,'early'],
  ['Aster','Vale',11000,29597,13.15,'edge']
 ]){
  const row=await page.evaluate(({name,x,y,id,hour,normal})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#seed').value=name;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
   p.watershedScene(id,y,240,x);
   p.shiftTo(0,0,240,{pitch:Math.PI/2,yaw:0});
   const sun=document.querySelector('#solar');
   sun.value=hour;sun.dispatchEvent(new Event('input'));
   const read=()=>{
    const pixels=new Uint8Array(4*720*720);
    gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels;
   };
   const a=read(),times=[];
   for(let i=0;i<13;i++){
    const t=performance.now();p.redraw();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    if(i)times.push(performance.now()-t);
   }
   p.shadows(false);
   const off=read();
   if(!normal)p.shiftTo(930,-720,240);
   p.shadows(true);p.shiftTo(0,0,240);
   const back=read();
   let objects=0,occluded=0,terrain=0,objectShade=0,landShade=0,disabled=0;
   for(let i=0;i<a.length;i+=4){
    const channel=i+(normal?1:0);
    if(!normal&&a[i+2]===128){objects++;objectShade+=a[channel];if(a[channel]>127)occluded++;}
    else if(normal||a[i+2]===255){terrain++;landShade+=a[channel];}
    disabled+=off[channel];
   }
   return {objects,occluded,terrain,objectMean:objectShade/Math.max(1,objects),mean:landShade/terrain,
    disabled:disabled/(720*720),rewind:a.every((v,i)=>back[i]===v),error:gl.getError(),
    samples:times.sort((a,b)=>a-b),view:p.view(),stats:p.stats()};
  },{name,x,y,id,hour,normal});
  results.push({name,id,x,y,hour,kind,...row});
  console.log(name,kind,row.objects,row.occluded,row.objectMean.toFixed(2),row.mean.toFixed(2),row.disabled.toFixed(2),row.rewind,row.samples[6].toFixed(2));
  assert.equal(row.error,0);assert.ok(row.rewind);
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  if(!normal){
   assert.ok(row.objects>20000&&row.objects+row.terrain===720*720);
   assert.equal(row.disabled,0);
   for(const v of [row.mean,row.objectMean]){
    if(kind==='shade')assert.ok(v>250);
    if(kind==='sun')assert.ok(v<1&&row.occluded===0);
    if(kind==='early')assert.ok(v>220&&v<250);
    if(kind==='edge')assert.ok(v>50&&v<220);
   }
  }
  await page.screenshot({path:dir+'/'+name+'-'+kind+'.png'});
  if(normal&&kind==='edge'&&process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/flight',{recursive:true});
   const frames=[];
   for(let i=0;i<96;i++){
    const data=await page.evaluate(i=>{
     planetProbe.shiftTo(122*(1-Math.cos(Math.min(i,95-i)*2*Math.PI/95)),0,240);
     return document.querySelector('#sky').toDataURL('image/png').split(',')[1];
    },i);
    if(i<48)frames.push(data);
    else assert.equal(data===frames[95-i],true,'reversed frame '+i);
    await writeFile(dir+'/flight/'+i+'.png',Buffer.from(data,'base64'));
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({normal:process.env.PLANET_COLOR==='1',browser:browser.version(),errors,results},null,2));
 await browser.close();
}
