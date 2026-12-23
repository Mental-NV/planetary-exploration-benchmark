// Pair two views at the real worker commit. Freeze time after the
// clearance check, then read the packed trees on both sides of the swap.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';
import {streamRadius} from '../src/navigation.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/forest-edge';
const browser=await launchBrowser(),errors=[],rows=[];
const baseline=process.env.PLANET_BASELINE==='1';
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/main.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=`import {trees} from './tree-mesh.js';
import {visibleAt} from './surface-props.js';
`+source.replace('   commit();\n   rejectedStream=null;',`
   paused=true;seconds=35;render();
   function snapshot(){
    const datum=relief(landing.d,seed),weight=ground.previousWeight();
    const {eye,forward,right,up,lens}=lastView;
    const instances=[];
    for(const [kind,x,y,z,size,yaw,variation,offset] of props.readInstances(1450,[nav.x,nav.y],true)){
     if(!trees.includes(kind))continue;
     // Low and Medium draw only the first one or two density groups.
     if(quality.value==='low'&&variation>=.48||quality.value==='medium'&&variation>=.72)continue;
     const root=relativeToWorld(landing,datum,x,y,z+weight*offset);
     const delta=add(root,scale(eye,-RADIUS));
     const distance=Math.hypot(...delta);
     if(distance>visibleAt[kind]+10)continue;
     const crown=add(delta,scale(landing.d,.68*size)),depth=dot(crown,forward);
     const u=960+1080*dot(crown,right)/(lens*depth),v=540-1080*dot(crown,up)/(lens*depth);
     const phase=Math.fround(variation*23);
     const limit=visibleAt[kind]*(.84+.16*(phase-Math.floor(phase)));
     const visible=distance<limit*.94&&depth>0&&u>=0&&u<1920&&v>=0&&v<1080;
     instances.push({id:[kind,size,variation].join('/'),root,u,v,visible,distance});
    }
    const pixels=new Uint8Array(1920*1080*4);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return {instances,weight,pixels,eye,glError:gl.getError(),png:canvas.toDataURL('image/png').split(',')[1]};
   }
   const prior=snapshot();
   commit();
   rejectedStream=null;`).replace('   if(qa)lastSwap=',`
   window.pair=[prior,snapshot()];
   if(qa)lastSwap=`);
  assert.ok(body.includes('const prior=snapshot();')&&body.includes('window.pair='));
  await route.fulfill({response,body});
 });
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const quality of (process.env.PLANET_TIERS??'high').split(',')){
  for(const sign of [1,-1])for(const kind of ['temperate','tropical'])for(const altitude of [2,100,1000]){
   const tag=[quality,kind,altitude,sign>0?'west':'east'].join('-');
   const distance=sign*(altitude===2?33:baseline&&altitude===1000?7605:streamRadius(altitude)+5);
   await page.evaluate(({site,altitude,quality,distance})=>{
    window.pair=null;
    const p=planetProbe;
    document.querySelector('#quality').value=quality;
    document.querySelector('#weather').value='0';
    p.galleryPose({site,altitude,light:'morning',pitch:altitude===2?.07:altitude===100?.64:1.13,
     yaw:.63,eastOffset:-distance});
    if(altitude===2)p.walkTo(distance,0);else p.shiftTo(distance,0,altitude);
   },{site:BIOMES[kind],altitude,quality,distance});
   await page.keyboard.press('p');
   await page.waitForFunction(()=>window.pair!==null,null,{timeout:30000});
   const {images,...row}=await page.evaluate(()=>{
    const [a,b]=window.pair;
    const map=sample=>new Map(sample.instances.map(r=>[r.id,r]));
    const targets=map(b),sources=map(a);
    const shifts=[],roots=[];
    let missing=0,square=0,changed=0;
    for(const id of new Set([...targets.keys(),...sources.keys()])){
     const old=sources.get(id),next=targets.get(id);
     if(!old?.visible&&!next?.visible)continue;
     if(!old||!next){missing++;continue;}
     shifts.push(Math.hypot(old.u-next.u,old.v-next.v));
     roots.push(Math.hypot(...old.root.map((v,k)=>v-next.root[k])));
    }
    for(let i=0;i<a.pixels.length;i+=4){
     let max=0;
     for(let k=i;k<i+3;k++){
      const d=Math.abs(a.pixels[k]-b.pixels[k]);
      square+=d*d;max=Math.max(max,d);
     }
     if(max>16)changed++;
    }
    const stats=values=>{
     values.sort((a,b)=>a-b);
     return {count:values.length,p95:values[Math.ceil(.95*values.length)-1],max:values.at(-1)};
    };
    return {images:[a.png,b.png],stats:planetProbe.stats(),missing,changed,shifts:stats(shifts),roots:stats(roots),
     unique:targets.size===b.instances.length&&sources.size===a.instances.length,rms:Math.sqrt(square/(1920*1080*3)),
     eye:6371000*Math.hypot(...a.eye.map((v,i)=>v-b.eye[i])),weights:[a.weight,b.weight],glErrors:[a.glError,b.glError]};
   });
   rows.push({tag,distance,...row});
   console.log(tag,row.missing,row.shifts,row.roots,row.changed,row.rms.toFixed(2),row.eye.toFixed(4));
   for(const [i,png] of images.entries())await writeFile(dir+'/'+tag+'-'+i+'.png',Buffer.from(png,'base64'));
   assert.deepEqual(row.glErrors,[0,0]);assert.deepEqual(row.weights,[0,1]);assert.ok(row.unique);
   assert.equal(row.stats.quality,quality);assert.deepEqual(row.stats.resolution,[1920,1080]);
  }
 }
 assert.deepEqual(errors,[]);
 for(const row of rows){
  assert.ok(row.eye<.01);assert.ok(row.shifts.count>0);
  assert.equal(row.missing,0);
  if(!baseline)assert.ok(row.shifts.p95<=2,row.tag+' crown displacement '+row.shifts.p95);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,errors},null,2));
 await browser.close();
}
