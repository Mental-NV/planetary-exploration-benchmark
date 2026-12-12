import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-weather';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.keyboard.press('p');
 const setWeather=(v)=>page.locator('#weather').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));},v);
 for(const [label,alt] of [['deep-space',50000000],['above',15000],['inside',3450],['below',2]]){
  await page.evaluate(a=>window.planetProbe.sample(a),alt);
  await setWeather('0');
  const clear=await page.screenshot({path:dir+'/'+label+'-clear.png'});
  const clip={x:690,y:400,width:240,height:160};
  const clearGround=label==='inside'||label==='below'?await page.screenshot({clip}):null;
  await setWeather('1');
  const storm=await page.screenshot({path:dir+'/'+label+'-storm.png'});
  assert.notDeepEqual(clear,storm);
  if(clearGround){
   const stormGround=await page.screenshot({clip});
   if(label==='inside')assert.notDeepEqual(clearGround,stormGround,'visible ground must be obscured from inside the clouds');
   else assert.deepEqual(clearGround,stormGround,'near ground below the cloud layer must stay in front');
  }
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scenes:4,settings:['clear','storm'],different:true,errors}));
} finally { await browser.close(); }
