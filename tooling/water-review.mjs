// Unlabelled motion study. Keep lighting, camera geometry, duration and
// capture settings the same across all three kinds of water.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {launchBrowser} from './headless-browser.mjs';
import {seedFromText} from '../src/world.js';
import {basinForSeed,riverCenter,riverHalfWidth} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/water-review';
const basin=basinForSeed(seedFromText('Aster')),bend=-28000;
const browser=await launchBrowser(),errors=[],views=[];
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,x,y] of [
  ['ocean'],['river',riverCenter(basin,bend)+riverHalfWidth(basin,bend)-36,bend],['lake',0,0]
 ]){
  await mkdir(dir+'/'+name,{recursive:true});
  const state=await page.evaluate(({name,x,y})=>{
   const p=planetProbe,pose={pitch:.68,yaw:.33},height=12;
   document.querySelector('#weather').value='0';
   if(name==='ocean')p.galleryPose({site:'sea',altitude:height,light:'noon',...pose});
   else p.watershedScene('Reed',y,height,x);
   p.shiftTo(0,0,height,pose);
   return {view:p.view(),env:p.environment(),stats:p.stats(),clearance:p.eyeClearance(),
    label:document.querySelector('#telemetry').textContent};
  },{name,x,y});
  assert.match(state.label,name==='ocean'?/Ocean/:/Inland water/);
  assert.ok(Math.abs(state.clearance-12)<.001);
  assert.equal(state.env.exposure,1);assert.equal(state.stats.quality,'high');
  assert.deepEqual(state.stats.resolution,[1920,1080]);
  let first;
  for(let i=0;i<=96;i++){
   const {data,error,view}=await page.evaluate(t=>{
    const canvas=document.querySelector('#sky');
    planetProbe.freezeAt(t);
    return {data:canvas.toDataURL('image/png').split(',')[1],error:canvas.getContext('webgl2').getError(),view:planetProbe.view()};
   },35+(i%96)/24);
   assert.equal(error,0);assert.deepEqual(view,state.view);
   if(i===0)first=data;
   if(i===24)assert.ok(first!==data,name+' did not move');
   if(i===96)assert.ok(first===data,name+' failed rewind');
   else await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(data,'base64'));
  }
  execFileSync('ffmpeg',['-loglevel','error','-n','-framerate','24','-i',dir+'/'+name+'/%d.png',
   '-pix_fmt','yuv420p','-crf','16','-map_metadata','-1',dir+'/'+name+'.mp4']);
  views.push({name,x,y,...state});
  console.log(name,state.label);
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/water.json',JSON.stringify({seed:'Aster',revision:process.env.PLANET_REVISION??'working-tree',
  fps:24,frames:96,startSeconds:35,browser:browser.version(),errors,views},null,2));
 await browser.close();
}
