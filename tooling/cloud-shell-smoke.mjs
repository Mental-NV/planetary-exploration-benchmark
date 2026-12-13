import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-cloud-shell';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:639,height:399},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('p');
 const q=async({pitch,altitude=3450,weather='.38',diagnostic=1})=>page.evaluate(config=>{
  const c=document.querySelector('canvas'),g=c.getContext('webgl2');
  document.querySelector('#weather').value=config.weather;
  document.querySelector('#quality').value='high';
  const p=window.planetProbe,pose=p.galleryPose({altitude:config.altitude,site:'sea',pitch:config.pitch*Math.PI/180,cloudDiagnostic:config.diagnostic});
  const sample=p.cloudCenter();
  return {pitch:config.pitch,altitude:pose.worldAltitude,...sample,error:g.getError(),lost:g.isContextLost()};
 },{pitch,altitude,weather,diagnostic});
 const inspect=async(pitch,altitude=3450)=>{
  const raw=await q({pitch,altitude}),occupied=await q({pitch,altitude,diagnostic:2}),cloud=await q({pitch,altitude,diagnostic:0});
  const km=({rgba})=>(rgba[0]*256+rgba[1])/10;
  assert.equal(raw.error,0);assert.equal(occupied.error,0);assert.equal(cloud.error,0);
  assert.equal(raw.lost,false);assert.equal(cloud.lost,false);
  assert.ok(raw.size.every(n=>n%2===1),'must sample the exact center ray');
  return {pitch,altitude,clipped:raw.rgba[2]===255,intervalKm:km(raw),occupiedKm:km(occupied),alpha:cloud.rgba[3]};
 };
 const poses=[];
 for(const pitch of [1.40,1.41634,1.41834,1.44,1.65,1.94,2.1])poses.push(await inspect(pitch));
 const [a,b]=poses.slice(1,3);
 assert.equal(a.clipped,false);assert.equal(b.clipped,false);
 const jump=Math.abs(b.intervalKm-a.intervalKm);
 assert.ok(jump<3,JSON.stringify(poses));
 // Miss the cavity, then cross its tangent and get two disjoint segments.
 assert.equal(a.intervalKm,a.occupiedKm);
 assert.ok(b.intervalKm-b.occupiedKm>0&&b.intervalKm-b.occupiedKm<50);
 assert.ok(poses[3].intervalKm-poses[3].occupiedKm>50);
 assert.ok(poses.every(p=>p.occupiedKm<=p.intervalKm));
 const ground=await inspect(10,7);
 assert.equal(ground.clipped,true);assert.equal(ground.intervalKm,0);assert.equal(ground.occupiedKm,0);assert.equal(ground.alpha,0);
 assert.ok(poses.at(-1).clipped&&poses.at(-1).intervalKm<poses[0].intervalKm,'sea ends the visible chord');
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/shell-metrics.json',JSON.stringify({jump,poses,ground,errors},null,2));
 console.log(JSON.stringify({jump,poses,ground,errors}));
} finally { await browser.close(); }
