// Separate the optical cloud layer from the shadows and reflections that
// legitimately change the colour of the nearest surfaces in bad weather.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/weather';
const port=process.env.PLANET_PORT??4173;
const browser=await launchBrowser(),errors=[],results=[],motion=[];
const views=[
 ['space','space',5e7,Math.PI/2],['above','sea',15000,1.3],['inside','sea',3450,1.3],
 ['below','sea',2,.16],['edge','Temperate forest',18,.08,Math.PI],
 ['trunks','Temperate forest',2,-.19,.63],['palm','Tropical forest',2,-.15,-1.2],
 ['ridge','mountain',100,.04],['peak','mountain',1200,.08]
];
async function start(diagnostic){
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 if(diagnostic)await page.route('**/src/cloud-compositor.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace(' vec3 base=radiance(uv);',`
   float q=round(texture(sceneDepth,uv).r*65535.);
   outColor=vec4(cloud.a,floor(q/256.)/255.,mod(q,256.)/255.,1.);
   return;
   $&`);
  assert.notEqual(body,source);
  await route.fulfill({response,body});
 });
 await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 return page;
}

function measure({pose,weather,diagnostic,frame}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 document.querySelector('#weather').value=weather;
 if(frame!==undefined){
  p.shiftTo(frame*.5,0,18,{pitch:.08,yaw:Math.PI+frame*.004});
  p.freezeAt(35+frame/24);
 }
 const meta=pose?p.galleryPose(pose):{worldAltitude:(Math.hypot(...p.view().eye)-1)*6371000};
 const {eye,forward,right,up,lens}=p.view();
 const w=canvas.width,h=canvas.height,data=new Uint8Array(w*h*4);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
 const result={view:p.view(),meta,env:p.environment(),resolution:[w,h],quality:p.stats().quality,error:gl.getError()};
 if(!diagnostic)return {...result,png:canvas.toDataURL('image/png').split(',')[1]};
 let surface=0,under=0,leaks=0,worst=0,fog=0,dense=0;
 const below=meta.worldAltitude<1490,r=6371000;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const q=data[i+1]*256+data[i+2],a=data[i];
  if(a)fog++;
  if(q===65535)continue;
  surface++;
  if(a>=128)dense++;
  if(!below)continue;
  // Convexity guarantees the entire sight line is below the cloud
  // shell when both endpoints are. Exclude depth quantization near it.
  const z=(2**(q*25/65535)-1)/r,u=(x+.5-w/2)*lens/h,v=(y+.5-h/2)*lens/h;
  const dx=eye[0]+z*(forward[0]+right[0]*u+up[0]*v);
  const dy=eye[1]+z*(forward[1]+right[1]*u+up[1]*v);
  const dz=eye[2]+z*(forward[2]+right[2]*u+up[2]*v);
  if(dx*dx+dy*dy+dz*dz>=(1+1490/r)**2)continue;
  under++;
  if(a){leaks++;worst=Math.max(worst,a);}
 }
 return {...result,mask:{surface,under,leaks,worst,fog,dense}};
}
try{
 await mkdir(dir,{recursive:true});
 for(const diagnostic of [false,true]){
  const page=await start(diagnostic);
  for(const [name,site,altitude,pitch,yaw=0] of views){
   const pose={site,altitude,pitch,yaw,light:'morning'};
   let clear;
   for(const weather of ['0','1']){
    const {png,mask,...row}=await page.evaluate(measure,{pose,weather,diagnostic});
    assert.equal(row.error,0);assert.equal(row.quality,'high');assert.deepEqual(row.resolution,[1920,1080]);
    assert.equal(row.env.weatherAmount,Number(weather));
    if(weather==='0')clear={row,png};
    else assert.deepEqual(row.view,clear.row.view);
    if(!diagnostic){
     await writeFile(dir+'/'+name+(weather==='0'?'-clear':'-storm')+'.png',Buffer.from(png,'base64'));
     if(weather==='1')assert.ok(png!==clear.png,name);
     results.push({name,weather,row});
    }else{
     const sample=results.find(v=>v.name===name&&v.weather===weather);
     assert.deepEqual(row,sample.row);sample.mask=mask;
     if(weather==='0')assert.equal(mask.fog,0);
     else console.log(name,row.meta.worldAltitude.toFixed(1),JSON.stringify(mask));
    }
   }
  }
  if(process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/edge',{recursive:true});
   for(const quality of diagnostic?['low','medium','high','ultra']:['high']){
    await page.evaluate(q=>{
     document.querySelector('#quality').value=q;
     planetProbe.galleryPose({site:'Temperate forest',altitude:18,pitch:.08,yaw:Math.PI,light:'morning'});
    },quality);
    const frames=[];
    for(let i=0;i<96;i+=diagnostic?4:1){
     const frame=i<48?i:95-i;
     const {png,...row}=await page.evaluate(measure,{weather:'1',diagnostic,frame});
     assert.equal(row.quality,quality);assert.equal(row.error,0);
     if(diagnostic){
      assert.ok(row.mask.under>100000&&row.mask.fog>10000);
      motion.push({...row,frame});
     }else{
      if(i<48)frames.push(png);
      else assert.ok(png===frames[frame],'rewind '+i);
      await writeFile(dir+'/edge/'+i+'.png',Buffer.from(png,'base64'));
     }
    }
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 const storm=name=>results.find(v=>v.name===name&&v.weather==='1').mask;
 assert.ok(storm('inside').dense>10000);
 assert.ok(storm('below').under>100000&&storm('below').fog>10000);
 if(process.env.PLANET_COMPARE){
  const base=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  for(const [i,{row,mask}] of results.entries()){
   assert.deepEqual(row,base.results[i].row);
   for(const k of ['surface','under'])assert.equal(mask[k],base.results[i].mask[k]);
   if(!base.results[i].mask.leaks){
    const {name,weather}=results[i],file=name+(weather==='0'?'-clear':'-storm')+'.png';
    const control=join(dirname(process.env.PLANET_COMPARE),file);
    assert.ok((await readFile(dir+'/'+file)).equals(await readFile(control)),file);
   }
  }
  for(const [i,{view,env,mask,quality}] of motion.entries()){
   const before=base.motion[i];
   assert.deepEqual({quality,view,env},{quality:before.quality,view:before.view,env:before.env});
   assert.equal(mask.under,before.mask.under);
  }
 }
 if(!process.env.PLANET_RECORD)for(const {name,mask} of [...results,...motion])assert.equal(mask.leaks,0,name);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results,motion},null,2));
 await browser.close();
}
