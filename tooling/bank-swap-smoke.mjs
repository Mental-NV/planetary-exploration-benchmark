// Freeze a real terrain replacement and compare the entire wet boundary
// on either side of the commit, both with and without waves.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {extractEdges,edgeDistance} from './edge-distance.js';
import {RADIUS,seedFromText} from '../src/world.js';
import {streamRadius} from '../src/navigation.js';
import {basinForSeed,watershedDirection,riverCenter,riverHalfWidth} from '../src/inland-water.js';
import {sites} from './ridge-sites.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/bank-swap';
const survey=process.env.PLANET_OUTLETS==='1';
const inlet=process.env.PLANET_INLET==='1';
const heights=inlet?[8,10,12,14,16,18,19,20,24,30,40,50,75,100,125,150,175,200,215,250,400,550,700,850,950,1250,1800]:
 survey?[1000]:[100,1000,12];
const stations=inlet?[['123','Reed','estuary',-1]]:survey?sites.flatMap(([seed])=>['Reed','Vale'].flatMap(id=>
 [-1,1].map(side=>[seed,id,'estuary',side]))):[
 ['Voyager','Vale','steep',1],['Aster','Reed','junction',-1],
 ['Survey-f82229cb90','Vale','estuary',1],['Survey-c56a77f85c','Reed','estuary',-1]
];
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],rows=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/main.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace('   commit();\n   rejectedStream=null;',`
   paused=true;
   const readEdge=${extractEdges};
   function shore(){
    const pixels=new Uint8Array(1920*1080*4);
    const read=value=>{
     document.querySelector('#waves').value=value;render();
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
     return readEdge(pixels,1920,1080);
    };
    return {rough:read(3),calm:read(0),view:lastView,weight:ground.previousWeight(),error:gl.getError()};
   }
   const firstShore=shore();
   commit();
   rejectedStream=null;`).replace('   if(qa)lastSwap=',`
   window.pair=[firstShore,shore()];
   if(qa)lastSwap=`);
  assert.ok(body.includes('const firstShore=shore()')&&body.includes('window.pair='));
  await route.fulfill({response,body});
 });
 await page.goto(demoURL+'?qa&fixed1080=1&edges');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 await page.keyboard.press('h');
 for(const quality of (process.env.PLANET_TIERS??'low,high').split(',')){
  for(const [seed,id,station,side] of stations){
   const primary=basinForSeed(seedFromText(seed)),basin=id==='Reed'?primary:primary.secondary;
   const y=station==='steep'?-1.3*basin.length:station==='junction'?basin.junction:basin.mouth+500;
   const x=riverCenter(basin,y)+side*riverHalfWidth(basin,y);
   const site=watershedDirection(basin,x,y);
   for(const altitude of heights)for(const sign of [1,-1]){
    const distance=sign*(streamRadius(altitude)+5);
    const tag=[quality,seed,id,side<0?'left':'right',altitude,sign===1?'west':'east'].join('-');
    await page.evaluate(({site,altitude,quality,distance,seed})=>{
     window.pair=null;
     if(document.querySelector('#seed').value!==seed){
      document.querySelector('#seed').value=seed;
      document.querySelector('#regenerate').click();
     }
     document.querySelector('#quality').value=quality;
     document.querySelector('#weather').value='0';
     document.querySelector('#vegetation').checked=false;
     const p=planetProbe;
     p.galleryPose({site,eastOffset:-distance,altitude,pitch:Math.PI/2,yaw:0});
     p.shiftTo(distance,0,altitude);
    },{site,altitude,quality,distance,seed});
    await page.keyboard.press('p');
    await page.waitForFunction(()=>window.pair!==null);
    const {pair:[a,b],stats}=await page.evaluate(()=>({pair:window.pair,stats:planetProbe.stats()}));
    const dist=(x,y)=>edgeDistance(x.shore,y.shore,1920,1080);
    const forward=dist(a.calm,b.calm),reverse=dist(b.calm,a.calm);
    const shift=RADIUS*Math.hypot(...a.view.eye.map((v,i)=>v-b.view.eye[i]));
    const waves=Math.max(...[a,b].flatMap(f=>[dist(f.calm,f.rough).max,dist(f.rough,f.calm).max]));
    rows.push({tag,a,b,shift,forward,reverse,waves,terrain:stats.terrain,triangles:stats.ground.triangles});
    console.log(tag,forward.count,reverse.count,forward.p95,forward.max,reverse.max,waves);
    assert.deepEqual([a.error,b.error],[0,0]);assert.deepEqual([a.weight,b.weight],[0,1]);
    assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,quality);
    assert.equal(a.view.lens,b.view.lens);
    for(const key of ['forward','right','up']){
     assert.ok(Math.hypot(...a.view[key].map((v,i)=>v-b.view[key][i]))<1e-8,tag);
    }
    assert.ok(shift<.01);
   }
  }
 }
 assert.deepEqual(errors,[]);
 for(const {tag,a,b,forward,reverse,waves} of rows){
  for(const frame of [a,b])for(const image of [frame.calm,frame.rough]){
   assert.ok(image.shore.length>500,tag);
   assert.equal(image.horizon.length,0,tag);
  }
  if(process.env.PLANET_RECORD!=='1'){
   assert.equal(waves,0,tag);
   assert.ok(Math.max(forward.max,reverse.max)<=2,tag);
  }
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,errors}));
 await browser.close();
}
