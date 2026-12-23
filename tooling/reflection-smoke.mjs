import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/reflection';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],views=[];
async function observe({weather,yaw,light,offset}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 document.querySelector('#weather').value=weather;
 document.querySelector('#waves').value='0';
 const pose=p.galleryPose({site:'sea',altitude:2,yaw,pitch:0,light});
 if(offset){
  const solar=document.querySelector('#solar');
  solar.value=String((24+pose.solarHours+offset)%24);solar.dispatchEvent(new Event('input'));
 }
 const start=p.view(),times=[],pixel=new Uint8Array(4);
 for(let i=0;i<8;i++){
  const begin=performance.now();p.freezeAt(35);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  if(i)times.push(performance.now()-begin);
 }
 // Opposite rows around the centre see the sky and its reflection.
 const sample=t=>{
  p.freezeAt(t);
  const frame=new Uint8Array(1920*1080*4);
  gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,frame);
  return frame;
 };
 const a=sample(35),b=sample(395),repeat=sample(35);
 const rgb=(x,y)=>Array.from(a.subarray((y*1920+x)*4,(y*1920+x)*4+3));
 const patch=(x,y,w,h)=>{
  const avg=[0,0,0];
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   const v=rgb(i,j);for(let k=0;k<3;k++)avg[k]+=v[k]/(w*h);
  }
  return avg;
 };
 function band(lo,hi){
  const sky=[],reflection=[];
  // Subtract the row mean so a broad change in shadow on the water
  // cannot account for matching changes in the reflected cloud shapes.
  for(let y=lo;y<hi;y+=8){
   const upper=[],lower=[];
   for(let x=0;x<1920;x+=8){
    let up=0,down=0;
    for(let i=x;i<x+8;i++)for(let j=y;j<y+8;j++){
     const u=((540+j)*1920+i)*4+1,d=((539-j)*1920+i)*4+1;
     up+=(b[u]-a[u])/64;down+=(b[d]-a[d])/64;
    }
    upper.push(up);lower.push(down);
   }
   const center=data=>{
    const mean=data.reduce((s,v)=>s+v,0)/data.length;
    return data.map(v=>v-mean);
   };
   sky.push(...center(upper));reflection.push(...center(lower));
  }
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const s=dot(sky,sky),r=dot(reflection,reflection);
  return {sky:Math.sqrt(s/sky.length),water:Math.sqrt(r/sky.length),
   gain:s?dot(sky,reflection)/s:0,correlation:s*r?dot(sky,reflection)/Math.sqrt(s*r):0};
 }
 const env=p.environment(),sun=env.sun,eye=start.eye;
 const elevation=Math.asin(eye.reduce((s,x,i)=>s+x*sun[i],0)/Math.hypot(...eye))*180/Math.PI;
 // Detect a narrow glint along the sunset bearing without counting
 // the wide gradient in the reflected twilight sky.
 let contrast=0;
 for(let y=260;y<=516;y+=4)for(let x=812;x<=1108;x+=4){
  const i=4*(1920*y+x);
  contrast=Math.max(contrast,a[i]-.5*(a[i-256]+a[i+256]));
 }
 return {pose,start,end:p.view(),env,elevation,times,stats:p.stats(),error:gl.getError(),
  grazing:band(88,168),steeper:band(392,520),repeated:a.every((x,i)=>x===repeat[i]),
  horizon:patch(912,564,96,24),mirror:patch(912,492,96,24),contrast,
  png:canvas.toDataURL('image/png').split(',')[1]};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto((process.env.PLANET_URL??'http://127.0.0.1:4173')+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('h');
 for(const [name,weather,yaw,light,offset=0] of [
  ['clear','0',Math.PI,'morning'],['south','.38',Math.PI,'morning'],
  ['east','.38',Math.PI/2,'morning'],['west','.38',-Math.PI/2,'morning'],
  ['sunset','0',0,'dusk'],['below','0',0,'dusk',.5],['blue','0',0,'dusk',.85],
  ['night','0',Math.PI,'night']
 ]){
  const {png,...v}=await page.evaluate(observe,{weather,yaw,light,offset});
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,...v});
  assert.equal(v.error,0);assert.ok(v.repeated);assert.deepEqual(v.start,v.end);
  assert.deepEqual(v.stats.resolution,[1920,1080]);assert.equal(v.stats.quality,'high');
  console.log(name,v.elevation.toFixed(2),[v.grazing,v.steeper].map(b=>[b.correlation,b.gain].map(x=>x.toFixed(3))),
   ...[v.horizon,v.mirror].map(a=>a.map(Math.round).join('/')),v.contrast,v.times.toSorted((a,b)=>a-b)[3].toFixed(1));
 }
 assert.deepEqual(errors,[]);
 assert.equal(views[0].grazing.water,0);
 for(const {name,grazing,steeper} of views.filter(v=>v.env.weatherAmount>0)){
  assert.ok(grazing.correlation>.8&&steeper.correlation>.8,name+' mirrored motion');
  assert.ok(grazing.gain>steeper.gain&&steeper.gain>0,name+' Fresnel response');
 }
 const [sunset,below,blue]=views.slice(4,7);
 assert.ok(sunset.elevation>0&&sunset.contrast>20,'missing solar glint');
 for(const v of [below,blue])assert.ok(v.elevation<0&&v.contrast<8,'glint after sunset');
 for(const v of [sunset,below,blue]){
  assert.ok(v.mirror.every((x,i)=>Math.abs(x-v.horizon[i])<20),v.name+' reflected horizon');
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),views,errors},null,2));
 await browser.close();
}
