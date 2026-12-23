// The planet behind the opaque landing mesh must never poke through
// the geometric ocean horizon. Compare both surface IDs and radiance.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {RADIUS,dot,unit} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/sea-limb';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],rows=[],frames=[];
async function compare({altitude,pitch,yaw,mask,seconds}){
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 if(seconds!==undefined)p.freezeAt(seconds);
 p.shiftTo(0,0,altitude,{pitch,yaw});
 const draw=mode=>{
  p.horizonScene(altitude,mode,'survey');
  const bytes=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return {bytes,view:p.view()};
 };
 const near=draw('near'),normal=draw('normal');
 const horizon=[];
 let changed=0,peak=0,gaps=0,first;
 for(let x=0;x<w;x++){
  let last=-1,sky=false;
  for(let y=0;y<h;y++){
   const k=4*(y*w+x),a=normal.bytes,b=near.bytes;
   const difference=Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]));
   if(difference){
    if(!changed)first={x,y:h-y-1,normal:[...a.slice(k,k+3)],near:[...b.slice(k,k+3)]};
    changed++;peak=Math.max(peak,difference);
   }
   if(!mask)continue;
   if(b[k]<100&&b[k+2]<100)sky=true;
   else{
    if(sky)gaps++;
    last=y;
   }
  }
  if(mask)horizon.push(last);
 }
 const {quality,resolution}=p.stats();
 const data=seconds===undefined?null:gl.canvas.toDataURL('image/png').split(',')[1];
 return {changed,peak,gaps,first,horizon,view:normal.view,other:near.view,error:gl.getError(),quality,resolution,data};
}
function tangentError({horizon,view}){
 const {eye,right,up,forward,lens}=view;
 const d=unit(eye),dip=Math.sqrt(1-1/dot(eye,eye));
 let max=0;
 for(const [x,last] of horizon.entries()){
  const u=(x+.5-960)*lens/1080,v=(last+1-540)*lens/1080;
  const ray=unit(forward.map((f,i)=>f+u*right[i]+v*up[i]));
  const delta=(dot(d,ray)+dip)*Math.hypot(u,v,1)*1080/lens;
  max=Math.max(max,Math.abs(delta));
 }
 return max;
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 for(const mask of [true,false]){
  await page.goto(demoURL+'?qa&fixed1080=1'+(mask?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.keyboard.press('h');
  for(const quality of (process.env.PLANET_TIERS??'low,high').split(',')){
   await page.evaluate(quality=>{
    document.querySelector('#quality').value=quality;
    document.querySelector('#weather').value='0';
    document.querySelector('#waves').value='0';
    planetProbe.galleryPose({site:'sea',altitude:7,pitch:.09});
   },quality);
   for(const altitude of [2,3.5,5,7,10,20,50,100,240,500,1000,2000,4000,4199,4200]){
    const pitch=.09,yaw=Math.PI,pose={altitude,pitch,yaw,mask};
    const row=await page.evaluate(compare,pose);
    assert.deepEqual(row.view,row.other);
    assert.deepEqual(row.resolution,[1920,1080]);assert.equal(row.quality,quality);
    assert.ok(Math.abs((Math.hypot(...row.view.eye)-1)*RADIUS-altitude)<.01);
    assert.equal(row.error,0);
    const tangent=mask?tangentError(row):null;
    rows.push({...pose,...row,tangent});
    console.log(quality,mask?'mask':'color',altitude,row.changed,row.peak,row.gaps,tangent?.toFixed(3));
    if(!mask&&altitude===7){
     const times=await page.evaluate(()=>{
      const gl=document.querySelector('#sky').getContext('webgl2'),pixel=new Uint8Array(4),times=[];
      for(let i=0;i<9;i++){
       const start=performance.now();
       planetProbe.horizonScene(7,'normal','survey');
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
       times.push(performance.now()-start);
      }
      return times;
     });
     rows.at(-1).times=times;
    }
   }
   if(!mask&&quality==='high'&&process.env.PLANET_CLIPS==='1'){
    await mkdir(dir+'/flight',{recursive:true});
    await page.evaluate(()=>document.querySelector('#waves').value='1');
    for(let i=0;i<96;i++){
     const pitch=.09+.008*Math.sin(i*Math.PI/48),yaw=Math.PI+.001*i;
     const {data,...row}=await page.evaluate(compare,{altitude:7,pitch,yaw,mask,seconds:35+i/24});
     assert.deepEqual(row.view,row.other);assert.equal(row.error,0);
     const png=Buffer.from(data,'base64');
     await writeFile(dir+'/flight/'+i+'.png',png);
     frames.push({...row,hash:createHash('sha256').update(png).digest('hex')});
    }
    assert.equal(new Set(frames.map(f=>f.hash)).size,96);
   }
  }
 }
 assert.deepEqual(errors,[]);
 if(process.env.PLANET_RECORD!=='1')for(const row of [...rows,...frames]){
  assert.equal(row.changed,0,JSON.stringify(row.first));
  assert.equal(row.gaps,0);
  if(row.mask)assert.ok(row.tangent<=2);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,frames,errors}));
 await browser.close();
}
