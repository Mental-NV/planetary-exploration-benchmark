// Test the two rendered water masks independently against the generator.
// A shared projection can align the masks even if both invent a dry bank.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/estuary';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
async function estuary({seed,id}){
 const {RADIUS,seedFromText,scale}=await import('/src/world.js');
 const {basinForSeed,watershedDirection,riverCenter,riverHalfWidth,orbitalDatum,waterlineFor}=await import('/src/inland-water.js');
 const {relief}=await import('/src/landing.js');
 const {projectMarker}=await import('/src/navigation.js');
 const key=seedFromText(seed),primary=basinForSeed(key),b=id==='Reed'?primary:primary.secondary;
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 document.querySelector('#seed').value=seed;
 document.querySelector('#regenerate').click();
 for(const selector of ['#waves','#weather','#wind'])document.querySelector(selector).value='0';
 document.querySelector('#vegetation').checked=false;
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 p.watershedScene(id,b.mouth+500,4500);
 const {eye,forward:f,right:r,up,lens}=p.view();
 const mask=mode=>{
  p.horizonScene(4500,mode,'survey');
  const bytes=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return bytes;
 };
 const far=mask('far'),near=mask('near');
 const mismatches=[],totals={wet:0,dry:0,excluded:0};
 for(let dy=25;dy<1000;dy+=50)for(const side of [-1,1])for(let dist=30;dist<1060;dist+=40){
  const y=b.mouth+dy,x=riverCenter(b,y)+side*(riverHalfWidth(b,y)+dist);
  const d=watershedDirection(b,x,y),level=relief(d,key,primary),line=waterlineFor(d,primary,level);
  // Omit ambiguous samples where pixel rounding can cross the shore.
  const wet=line<0;
  let stable=true;
  for(const u of [-5,0,5])for(const v of [-5,0,5]){
   const q=watershedDirection(b,x+u,y+v);
   const other=waterlineFor(q,primary,relief(q,key,primary));
   if((other<0)!==wet||Math.abs(other)<.3)stable=false;
  }
  if(!stable){totals.excluded++;continue;}
  const point=scale(d,1+orbitalDatum(d,primary)/RADIUS);
  const [col,row]=projectMarker(point,{worldCamera:eye,f,r,up,lens},w,h).map(Math.floor);
  const offset=4*(col+(h-row-1)*w);
  totals[wet?'wet':'dry']++;
  const correct=bytes=>bytes[offset+(wet?2:0)]>100;
  if(!correct(far)||!correct(near))mismatches.push({dy,dx:side*dist,col,row,level,line,wet,far:correct(far),near:correct(near)});
 }
 return {seed,id,totals,mismatches,view:p.view(),stats:p.stats(),error:gl.getError()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa&fixed1080=1&edges');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const seed of ['Aster','Voyager','Night','123'])for(const id of ['Reed','Vale']){
  const result=await page.evaluate(estuary,{seed,id});
  results.push(result);
  console.log(seed,id,result.totals,result.mismatches.length);
  assert.equal(result.error,0);assert.equal(result.stats.quality,'high');
  assert.deepEqual(result.stats.resolution,[1920,1080]);
  assert.ok(result.totals.dry>0);
  await page.screenshot({path:dir+'/'+seed+'-'+id+'.png'});
 }
 assert.deepEqual(errors,[]);
 assert.ok(results.some(r=>r.totals.wet>0));
 for(const r of results)assert.equal(r.mismatches.length,0,r.seed+' '+r.id);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
