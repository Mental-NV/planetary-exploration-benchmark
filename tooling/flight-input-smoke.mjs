import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {dot} from '../src/world.js';

const browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto(demoURL+'?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 const controls=page.getByText('Environment & telemetry',{exact:true});
 await controls.click();
 await page.locator('#quality').selectOption('low');
 await controls.click();
 await page.mouse.click(700,300);
 for(const fullscreen of [true,false]){
  await page.keyboard.press('f');
  await page.waitForFunction(expected=>!!document.fullscreenElement===expected,fullscreen);
 }

 const pose=()=>page.evaluate(()=>planetProbe.galleryPose({site:'sea',altitude:100,yaw:0}));
 const nav=()=>page.evaluate(()=>planetProbe.nav());
 const bank=async()=>{
  const {eye,right,up}=await page.evaluate(()=>planetProbe.view());
  return Math.atan2(dot(eye,right),dot(eye,up));
 };
 await pose();
 await page.mouse.move(700,300);
 await page.mouse.wheel(0,-200);
 await page.waitForFunction(()=>planetProbe.nav().speedScale>1);
 const scale=(await nav()).speedScale;
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Math.ceil((Date.now()+1000)/16)*16)));
 await page.keyboard.press('p');
 async function hold(key,ms=320){
  await page.keyboard.down(key);
  await page.clock.runFor(ms);
  await page.keyboard.up(key);
 }

 await hold('w');
 const adjusted=(await nav()).y;
 await pose();
 await page.keyboard.press('p');

 // Read bank from the drawn camera while the eye is on the site normal.
 await hold('e');
 const right=await bank();
 assert.ok(right>.29&&right<.34);
 await page.clock.runFor(320);
 assert.equal(await bank(),right);
 await hold('q',640);
 const left=await bank();
 assert.ok(left<-.29&&left>-.34);
 await page.locator('#horizon').evaluate(el=>el.click());
 await page.clock.runFor(1008);
 const level=await bank();
 assert.ok(Math.abs(level)<.003);

 // Release long enough for horizontal momentum to settle between presses.
 async function displacement(key){
  await page.clock.runFor(720);
  const a=await nav();
  await hold(key);
  const b=await nav();
  return [b.x-a.x,b.y-a.y];
 }
 let forward;
 for(const [key,arrow,x,y] of [['w','ArrowUp',0,1],['s','ArrowDown',0,-1],['a','ArrowLeft',-1,0],['d','ArrowRight',1,0]]){
  const [dx,dy]=await displacement(key);
  if(key==='w')forward=dy;
  assert.ok(dx*x+dy*y>6&&Math.abs(dx*y-dy*x)<.01,key+' direction');
  const [ax,ay]=await displacement(arrow);
  assert.ok(Math.hypot(ax-dx,ay-dy)<.01,arrow+' differs from '+key);
 }
 assert.ok(Math.abs(adjusted/forward-scale)<.01&&Math.abs(scale-Math.exp(.3))<1e-6);
 await page.keyboard.down('Shift');
 const [,boosted]=await displacement('w');
 await page.keyboard.up('Shift');
 const boost=boosted/forward;
 assert.ok(Math.abs(boost-2.3)<.01);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({fullscreen:true,scale,adjusted,right,left,level,forward,boost,errors}));
}finally{await browser.close()}
