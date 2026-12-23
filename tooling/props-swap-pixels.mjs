// Paired readbacks at identical poses; renderer changes apply only to the test page.
import {launchBrowser} from './headless-browser.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:520,height:340}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
 assert.ok(main.includes('window.planetProbe={'));
 await page.route('**/src/main.js',route=>route.fulfill({contentType:'text/javascript',body:
  "import {scatterSurface} from './surface-props.js';\n"+main.replace('window.planetProbe={', `window.planetProbe={stagingPixels(x,y,hour){
   paused=true;solarHours=hour;
   document.querySelector('#weather').value='0';
   document.querySelector('#quality').value='low';
   nav.x=x;nav.y=y;nav.pitch=.02;nav.grounded=true;alt=2;
   function draw(staged){
    if(!staged)props.releaseSite();
    const ready=staged?scatterSurface(landing,seed,ground.heightAt):null;
    const sources=props.setSite(landing,seed,ground.heightAt,[x,y],ready);
    render();const bytes=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==0)throw Error('Readback failed');
    return {bytes,sources,casters:shadowCasters,count:props.counts().instances};
   }
   const a=draw(false),b=draw(true);
   let changed=0,max=0;
   for(let i=0;i<a.bytes.length;i+=4){
    const delta=Math.max(...[0,1,2].map(k=>Math.abs(a.bytes[i+k]-b.bytes[i+k])));
    changed+=delta!==0;max=Math.max(max,delta);
   }
   return {x,y,hour,changed,max,sources:b.sources,casters:[a.casters,b.casters],counts:[a.count,b.count],pixels:a.bytes.length/4};
  },`) }));
 const r=await readFile(new URL('../src/props-renderer.js',import.meta.url),'utf8');
 await page.route('**/src/props-renderer.js',route=>route.fulfill({contentType:'text/javascript',body:r.replace('  if(prepared===frame)return;','  // private paired test: force props installation for the same frame')})); 
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 const results=[];
 for(const site of ['ordinary','mountain']){
  if(site==='ordinary')await page.evaluate(()=>window.planetProbe.walkTo(0,0));
  else await page.evaluate(()=>window.planetProbe.mountainScene(2));
  for(const [x,y,h] of [[28,0,12],[-28,0,9],[19,19,16],[125,0,12],[0,-460,16],[710,40,9]]){
   const row=await page.evaluate(([x,y,h])=>window.planetProbe.stagingPixels(x,y,h),[x,y,h]);
   results.push({site,...row});
  }
 }
 assert.deepEqual(errors,[]);
 assert.ok(results.some(r=>r.casters.every(x=>x>0)));
 assert.ok(results.some(r=>r.sources.grass==='cache'&&r.sources.forest==='worker'));
 assert.ok(results.some(r=>Object.values(r.sources).every(s=>s==='cache')));
 console.log(JSON.stringify(results));
 assert.ok(results.every(r=>r.max===0),JSON.stringify(results));
}finally{await browser.close();}
