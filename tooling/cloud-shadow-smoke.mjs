// Isolate cloud attenuation at the drawn receiver, before tone mapping.
// The reference integrates both shells independently in each terrain pixel.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/cloud-shadow';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const replace=async(file,match,value)=>page.route('**/src/'+file,async route=>{
  const response=await route.fetch(),source=await response.text();
  assert.ok(source.includes(match),file);
  await route.fulfill({response,body:source.replace(match,value)});
 });
 await replace('cloud-compositor.js','vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?');
 await replace('ground.glsl','outColor=vec4(sceneOutput(c),coverage);',
  'outColor=vec4(terrainCloud(worldFragment,relativeWorld),cloudOcclusion(worldFragment,sun),1.,coverage);');
 await replace('props-renderer.js','outColor=vec4(sceneOutput(c),1.);','outColor=vec4((1.-skyLight)/.53,0.,.5,1.);');
 await page.goto('http://127.0.0.1:4173/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 for(const [site,altitude,weather,light] of [
  ['Tropical forest',200,'0','morning'],['Tropical forest',200,'1','morning'],
  ['Temperate forest',320,'.72','morning'],['Temperate forest',850,'.38','noon'],
  ['sea',900,'1','morning'],['mountain',3600,'1','noon'],['land',4000,'.72','morning'],
  ['Tropical forest',200,'1','night']
 ]){
  const row=await page.evaluate(({site,altitude,weather,light})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#weather').value=weather;
   document.querySelector('#waves').value='0';
   const pose=p.galleryPose({site,altitude,light,pitch:Math.PI/2,yaw:0});
   const read=(trees,t,roll=0)=>{
    document.querySelector('#vegetation').checked=trees;
    p.shiftTo(0,0,altitude,{roll});p.freezeAt(t);
    const bytes=new Uint8Array(4*720*720);
    gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
   };
   const a=read(false,35),b=read(true,35),turned=read(false,35,Math.PI/2);
   const moved=read(false,395),back=read(false,35);
   let total=0,peak=0,trees=0,lit=0,overlap=0,maximum=0,motion=0,rotate=0,terrain=0;
   for(let i=0;i<720*720;i++){
    const k=4*i,j=4*((719-i%720)*720+Math.floor(i/720));
    if(a[k+2]!==255)continue;
    terrain++;
    const delta=Math.abs(a[k]-a[k+1]);
    total+=delta*delta;peak=Math.max(peak,delta);
    maximum=Math.max(maximum,a[k+1]);
    motion+=Math.abs(a[k]-moved[k]);
    rotate+=Math.abs(a[k]-turned[j]);
    if(b[k+2]===128){
     trees++;
     lit+=b[k];
     overlap+=Math.abs(a[k+1]-b[k]);
    }
   }
   return {pose,terrain,peak,maximum,rms:Math.sqrt(total/terrain),motion:motion/terrain,rotate:rotate/terrain,
    trees,treeMean:lit/Math.max(1,trees),difference:overlap/Math.max(1,trees),
    rewind:a.every((v,i)=>back[i]===v),error:gl.getError()};
  },{site,altitude,weather,light});
  results.push({site,altitude,weather,light,...row});
  console.log(site,altitude,weather,light,row.terrain,row.peak,row.maximum,row.rms.toFixed(3),
   row.motion.toFixed(2),row.rotate.toFixed(3),row.trees,row.treeMean.toFixed(2),row.difference.toFixed(2));
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.equal(r.error,0);assert.ok(r.rewind);
  assert.ok(r.terrain===720*720&&r.rms<1&&r.peak<=5&&r.rotate<.1);
  if(r.light==='night'||r.weather==='0')assert.ok(!r.maximum&&!r.treeMean&&!r.motion);
  if(r.trees)assert.ok(r.difference<3);
 }
 const storm=results[1];
 assert.ok(storm.trees>1000&&storm.treeMean>20);
 assert.ok(results.some(r=>r.motion>5));
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
