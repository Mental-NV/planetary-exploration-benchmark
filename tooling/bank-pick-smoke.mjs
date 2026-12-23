// C2 in the actual 400 km orbit view. Sweep clicks across the raised bank
// and check the visible shoreline and the CSS pin in drawing-buffer pixels.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,seedFromText,scale,toGeo} from '../src/world.js';
import {basinForSeed,riverCenter,riverHalfWidth,watershedDirection,orbitalDatum} from '../src/inland-water.js';
import {projectMarker} from '../src/navigation.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/bank-pick';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa&edges&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const name of ['Aster','Voyager','Night','123']){
  const primary=basinForSeed(seedFromText(name));
  for(const b of [primary,primary.secondary]){
   await page.evaluate(name=>{
    document.querySelector('#seed').value=name;
    document.querySelector('#regenerate').click();
   },name);
   const y=-30000,edge=riverCenter(b,y)+riverHalfWidth(b,y);
   const [lat,lon]=toGeo(watershedDirection(b,edge+140000,y));
   await page.mouse.move(960,540);
   await page.mouse.down();
   await page.mouse.move(960-(lon-.53)/.005,540+(lat-.31)/.005);
   await page.mouse.up();
   await page.mouse.wheel(0,-3500);
   await page.waitForFunction(()=>planetProbe.nav().alt===400000);
   const {eye,forward,right,up,lens}=await page.evaluate(()=>planetProbe.view());
   const view={worldCamera:eye,f:forward,r:right,up,lens};
   const labels=new Set();
   for(const dx of [-900,-450,-180,0,180,450,900]){
    const target=watershedDirection(b,edge+dx,y);
    const [x,v]=projectMarker(target,view,1920,1080).map(Math.round);
    await page.mouse.dblclick(x,v);
    const state=await page.evaluate(([x,y])=>{
     const marker=document.querySelector('#marker'),rect=marker.getBoundingClientRect();
     const gl=document.querySelector('#sky').getContext('webgl2');
     planetProbe.redraw();
     // Four pixel centers border an integer-coordinate click.
     const pixels=new Uint8Array(16);
     gl.readPixels(x-1,1079-y,2,2,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
     return {point:planetProbe.target(),summary:document.querySelector('#status').textContent,
      marker:marker.hidden?null:[rect.x+rect.width/2,rect.y+rect.height/2],
      pixels:Array.from(pixels),error:gl.getError()};
    },[x,v]);
    assert.equal(state.error,0);
    assert.ok(state.marker&&state.point);
    const h=orbitalDatum(state.point,primary);
    const pin=projectMarker(scale(state.point,1+h/RADIUS),view,1920,1080);
    const distance=([a,c])=>Math.hypot(a-x,c-v);
    const wet=state.summary.includes('Inland water');
    const sample={name,river:b.id,dx,x,v,view,...state,markerError:distance(state.marker),pointError:distance(pin)};
    samples.push(sample);
    labels.add(wet);
    assert.ok(sample.markerError<1&&sample.pointError<1,JSON.stringify(sample));
    assert.ok(state.pixels.some((p,i)=>i%4===(wet?2:0)&&p>100),JSON.stringify(sample));
   }
   assert.equal(labels.size,2);
   console.log(name,b.id,'maximum pin error',Math.max(...samples.slice(-7).map(s=>s.markerError)));
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/picks.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
