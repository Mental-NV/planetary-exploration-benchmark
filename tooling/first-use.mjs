// Diagnostic only. Give each measured shader a fresh, unreachable color
// branch so paired runs need not erase the machine's shared shader cache.
// The ordinary foreground flight and pixel comparisons use stock shaders.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/first-use';
const ports=[Number(process.env.PLANET_BASE_PORT??4175),Number(process.env.PLANET_PORT??4173)];
const results=[],errors=[],nonce=Date.now()%1000000+100000;
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
try{
 for(let trial=0;trial<4;trial++)for(const port of trial%2?ports.slice().reverse():ports){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  const tag=nonce+results.length;
  await page.addInitScript(tag=>{
   const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource;
   window.tagged=0;
   proto.shaderSource=function(shader,code){
    if(code.includes('uniform bool hemisphere;')||code.includes('in vec3 litColor,shadowPoint,directColor;')){
     window.tagged++;
     code=code.replace('void main(){','void main(){if(gl_FragCoord.x>'+tag+'.){outColor=vec4(0.);return;}');
    }
    source.call(this,shader,code);
   };
  },tag);
  await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  const run=await page.evaluate(()=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   const pixel=new Uint8Array(4);
   const finish=()=>gl.readPixels(960,540,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   finish();
   const startup=performance.now();
   document.querySelector('#quality').value='low';
   document.querySelector('#weather').value='0';
   p.galleryPose({site:'Tropical forest',altitude:13001,pitch:Math.PI/2,light:'morning'});
   finish();
   const measure=height=>{
    const draws=[];
    for(let i=0;i<5;i++){
     const start=performance.now();
     p.shiftTo(0,0,height);finish();draws.push(performance.now()-start);
    }
    return {draws,pixel:[...pixel],instances:p.stats().props.instances};
   };
   const reflection=measure(12999),forest=measure(600);
   return {startup,reflection,forest,tagged:window.tagged,error:gl.getError()};
  });
  await page.close();
  results.push({trial,port,tag,...run});
  console.log(trial,port,run.startup.toFixed(1),...['reflection','forest'].map(k=>run[k].draws.map(x=>x.toFixed(1)).join('/')));
  assert.equal(run.error,0);assert.equal(run.tagged,2);
  assert.equal(run.reflection.instances,0);assert.ok(run.forest.instances>0);
  for(const key of ['reflection','forest'])assert.deepEqual(run[key].pixel,results[0][key].pixel);
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
