import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,WORLD_VERSION} from '../src/inland-water.js';
import {seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/watershed';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
const errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error');
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.locator('#weather').evaluate(el=>{el.value='0';el.dispatchEvent(new Event('change'));});
 const primary=basinForSeed(seedFromText('Aster'));
 for(const b of [primary,primary.secondary]){
  for(const [name,y,h] of [['old-bank',-65500,1800],['estuary',b.mouth-3000,1800],['landing',b.mouth+6500,250]]){
   const state=await page.evaluate(([id,y,h])=>{
    planetProbe.watershedScene(id,y,h);
    return {view:planetProbe.view(),environment:planetProbe.environment(),stats:planetProbe.stats(),
     error:document.querySelector('#sky').getContext('webgl2').getError()};
   },[b.id,y,h]);
   assert.equal(state.error,0);
   assert.equal(state.stats.worldVersion,WORLD_VERSION);
   assert.deepEqual(state.stats.resolution,[1920,1080]);
   samples.push({id:b.id,name,y,h,...state});
   await page.screenshot({path:dir+'/'+b.id+'-'+name+'.png'});
  }
 }
 assert.deepEqual(errors,[]);
 console.log({version:WORLD_VERSION,samples:samples.length,errors});
}finally{
 await writeFile(dir+'/views.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
