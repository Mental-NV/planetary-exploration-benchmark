// Count rasterized prop layers before depth testing. Keep the actual instance
// batches, triangle coverage, wind and discard conditions. This diagnostic
// replaces the colour pass and is unsuitable for screenshots or timings.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/prop-overdraw';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/props-renderer.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const start=source.indexOf('const fs='),end=source.indexOf('const shadowVS=');
  assert.ok(start>0&&end>start);
  const original=source.slice(start,end);
  assert.ok(original.includes('discard;')&&original.includes('outColor=vec4(sceneOutput(c),1.);'));
  // R/G count all fragments before/after discard. B/A do the same
  // for tree foliage. RGBA16F stores exact integers up to 2048.
  const fragment=original
   .replaceAll('discard;','{outColor=vec4(1.,0.,bark<0.?1.:0.,0.);return;}')
   .replace('outColor=vec4(sceneOutput(c),1.);','outColor=vec4(1.,1.,bark<0.?1.:0.,bark<0.?1.:0.);');
  const begin='gl.useProgram(p);gl.enable(gl.DEPTH_TEST);';
  const finish='gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);';
  assert.ok(source.includes(begin)&&source.includes(finish));
  const body=(source.slice(0,start)+fragment+source.slice(end))
   .replace(begin,`gl.useProgram(p);
    gl.clearBufferfv(gl.COLOR,0,new Float32Array(4));gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);`)
   .replace(finish,`gl.disable(gl.BLEND);
    if(window.layerCounts)gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,window.layerCounts);
    `+finish);
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,site,altitude,yaw,pitch,quality='high'] of [
  ['stand','temperate',2,.63,-.19],['edge','temperate',9,.63,.04],
  ['warm','tropical',2,-1.2,-.15],['canopy','temperate',100,.63,.54],
  ['low','temperate',2,.63,-.19,'low'],['return','temperate',2,.63,-.19]
 ]){
  const row=await page.evaluate(({site,altitude,yaw,pitch,quality})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#quality').value=quality;
   document.querySelector('#weather').value='0';
   const pose=p.galleryPose({site,altitude,yaw,pitch,light:'morning'});
   const n=gl.drawingBufferWidth*gl.drawingBufferHeight;
   const pixels=window.layerCounts=new Float32Array(n*4);
   p.freezeAt(35);
   window.layerCounts=null;
   const layers=[];
   for(let c=0;c<4;c++){
    const hist=[];
    let sum=0;
    for(let i=c;i<pixels.length;i+=4){
     const count=pixels[i];
     if(!Number.isInteger(count)||count<0||count>=2048)throw Error('invalid half-float count');
     hist[count]=(hist[count]??0)+1;sum+=count;
    }
    const covered=n-(hist[0]??0);
    let at=0,p95=0;
    while(at+(hist[p95]??0)<.95*n){
     at+=hist[p95]??0;p95++;
    }
    layers.push({sum,covered,mean:sum/n,p95,max:hist.length-1});
   }
   const [all,kept,leaves,keptLeaves]=layers;
   return {pose,view:p.view(),stats:p.stats(),all,kept,leaves,keptLeaves,error:gl.getError()};
  },{site:BIOMES[site],altitude,yaw,pitch,quality});
  results.push({name,...row});
  assert.equal(row.error,0);assert.ok(row.stats.hdr,'requires the HDR scene framebuffer');
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  assert.ok(row.all.sum>=row.kept.sum&&row.kept.sum>=row.keptLeaves.sum);
  assert.ok(row.all.sum>=row.leaves.sum&&row.leaves.sum>=row.keptLeaves.sum&&row.keptLeaves.sum>0);
  console.log(name,...[row.all,row.kept,row.leaves,row.keptLeaves].map(k=>[k.mean.toFixed(2),k.p95,k.max].join('/')));
 }
 for(const k of ['view','all','kept','leaves','keptLeaves'])assert.deepEqual(results[0][k],results.at(-1)[k]);
 if(process.env.PLANET_COMPARE){
  const prior=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  assert.equal(prior.browser,browser.version());
  assert.equal(prior.results.length,results.length);
  for(const [i,r] of results.entries()){
   const old=prior.results[i];
   for(const k of ['name','pose','view'])assert.deepEqual(r[k],old[k]);
   assert.equal(r.stats.quality,old.stats.quality);
   assert.deepEqual(r.stats.resolution,old.stats.resolution);
   console.log(r.name,'change in mean layers',...['all','kept','leaves','keptLeaves'].map(k=>
    (r[k].mean-old[k].mean).toFixed(3)));
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
