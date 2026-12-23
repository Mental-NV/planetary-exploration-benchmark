import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {dot,unit} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/exposure';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],frames=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto((process.env.PLANET_URL??'http://127.0.0.1:4173')+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 await page.evaluate(()=>{
  document.querySelector('#weather').value='0';
  document.querySelector('#adapt').checked=true;
  planetProbe.galleryPose({site:[1,0,0],altitude:50000,light:'dawn'});
  planetProbe.shiftTo(0,0,50000,{yaw:Math.PI,pitch:.25});
 });
 const capture=()=>page.evaluate(()=>({view:planetProbe.view(),env:planetProbe.environment(),
  stats:planetProbe.stats(),error:document.querySelector('#sky').getContext('webgl2').getError()}));
 await page.keyboard.press('p');
 await page.mouse.wheel(0,-1500);
 await page.waitForFunction(()=>planetProbe.nav().speedScale===6,null,{polling:10});
 await page.keyboard.down('Shift');await page.keyboard.down('w');
 for(let i=0;i<500;i++){
  await page.clock.fastForward(50);
  const {view,env,stats,error}=await capture();
  assert.equal(error,0);assert.equal(stats.quality,'high');assert.deepEqual(stats.resolution,[1920,1080]);
  const solar=dot(unit(view.eye),env.sun);
  frames.push({view,env,solar});
  if(i===0||i===499)await page.screenshot({path:dir+'/'+i+'.png'});
 }
 await page.keyboard.press('p');
 const frozen=await capture();
 await page.clock.fastForward(500);
 assert.deepEqual((await capture()).env,frozen.env);
 await page.evaluate(()=>{
  document.querySelector('#adapt').checked=false;
  document.querySelector('#exposure').value='1.25';
 });
 await page.keyboard.press('p');
 await page.clock.fastForward(50);
 const manual=await capture(),end=frames.at(-1);
 const maxStep=Math.max(...frames.slice(1).map((f,i)=>Math.abs(f.env.exposure-frames[i].env.exposure)));
 console.log({from:frames[0].solar,to:end.solar,exposure:end.env.exposure,manual:manual.env.exposure,maxStep});
 assert.equal(manual.env.exposure,1.25);
 assert.deepEqual(errors,[]);
 assert.ok(frames.every(f=>f.env.solarHours===end.env.solarHours));
 assert.ok(frames[0].solar>0&&end.solar<-.35&&maxStep<.04);
 assert.ok(end.env.exposure>1.65&&end.env.exposure<1.8);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),frames,errors},null,2));
 await browser.close();
}
