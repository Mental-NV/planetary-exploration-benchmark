// Real-time C2 round trip and coordinate replay against npm start.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {RADIUS,cross,dot,unit} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/target';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.PLANET_CHROMIUM??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 headless:true
});
const errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:960,height:650},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 const flight=page.locator('#flight'),environment=page.getByText('Environment & telemetry',{exact:true});
 async function capture(name){
  const state=await page.evaluate(name=>({
   name,seed:document.querySelector('#seed').value,destination:document.querySelector('#destination').value,
   target:planetProbe.target(),view:planetProbe.view(),nav:planetProbe.nav(),clearance:planetProbe.eyeClearance(),
   stats:planetProbe.stats(),environment:planetProbe.environment(),error:document.querySelector('#sky').getContext('webgl2').getError(),
   summary:document.querySelector('#status').textContent,button:document.querySelector('#flight').textContent,
   coordinates:document.querySelector('#coordinates').value,marker:!document.querySelector('#marker').hidden
  }),name);
  samples.push(state);
  await page.screenshot({path:dir+'/'+name+'.png'});
  assert.equal(state.error,0);
  return state;
 }
 await capture('startup');
 await environment.click();
 await page.locator('#weather').selectOption('0');
 await page.locator('#destination').selectOption('Reed river mouth');
 await environment.click();
 const selected=await capture('selected');
 assert.match(selected.summary,/Reed river mouth bank/);
 assert.equal(selected.button,'Descend to selected site');
 async function visit(name){
  assert.equal(await flight.textContent(),selected.button);
  await flight.click();
  await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:45000});
  const arrival=await capture(name),a=selected.target,b=unit(arrival.view.eye);
  const metres=RADIUS*Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
  arrival.errorMetres=metres;
  console.log(name,{metres,clearance:arrival.clearance});
  assert.ok(arrival.nav.grounded&&Math.abs(arrival.clearance-2)<.01&&metres<5);
  assert.equal(arrival.button,'Return to orbit');
 }
 await visit('bank');
 await flight.click();
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:40000});
 const returned=await capture('returned');
 assert.deepEqual(returned.target,selected.target);
 assert.equal(returned.destination,selected.destination);
 assert.ok(returned.marker);
 assert.equal(returned.button,selected.button);
 assert.equal(returned.summary,selected.summary);
 assert.equal(returned.coordinates,selected.coordinates);
 for(const seed of ['Night','Aster']){
  await page.locator('#seed').fill(seed);
  await page.locator('#regenerate').click();
  assert.equal(await page.evaluate(()=>planetProbe.target()),null);
  assert.equal(await flight.textContent(),'Descend');
 }
 await environment.click();
 await page.locator('#coordinates').fill(selected.coordinates);
 await page.locator('#locate').click();
 await environment.click();
 assert.equal(await page.locator('#destination').inputValue(),'pin');
 await visit('replay');
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/report.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
