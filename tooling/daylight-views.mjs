import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-daylight-views';
const quality=process.env.PLANET_QUALITY??'high';
const viewport={width:Number(process.env.PLANET_VIEWPORT_WIDTH??640),height:Number(process.env.PLANET_VIEWPORT_HEIGHT??400)};
const scenes=[
 ['day-ground',2,'Temperate forest',-.12,0,'0','noon'],
 ['day-transit',12000,'land',.13,0,'0','noon'],
 ['day-high-transit',55000,'land',.14,0,'0','noon'],
 ['dusk-transit',12000,'land',.13,0,'0','dusk'],
 ['night-ground',2,'Temperate forest',-.12,0,'0','night'],
 ['night-transit',12000,'land',.13,0,'0','night'],
 ['deep-space',50000000,'space',.15,0,'0','noon'],
 ['dawn-sea',2,'sea',-.074,0,'0','dawn'],
 ['dusk-sea',2,'sea',-.074,0,'0','dusk'],
 ['dusk-ridge',420,'mountain',.055,0,'0','dusk'],
 ['day-ridge',420,'mountain',.055,0,'0','noon'],
 ['night-ridge',420,'mountain',.055,0,'0','night'],
 ['dusk-deck',9500,'sea',.17,2100,'.38','dusk'],
];
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
try {
 const page=await browser.newPage({viewport,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto((process.env.PLANET_URL??'http://127.0.0.1:4173')+'/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('p');
 await page.locator('#quality').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change'));},quality);
 const views=[];
 for(const [name,altitude,site,pitch,eastOffset,weather,light] of scenes){
  const {png,...view}=await page.evaluate(config=>{
   document.querySelector('#weather').value=config.weather;
   const p=window.planetProbe,pose=p.galleryPose({...config,yaw:config.altitude===2?.85:Math.PI});
   const c=document.querySelector('canvas'),g=c.getContext('webgl2');
   const times=[],pixel=new Uint8Array(4);
   for(let i=0;i<8;i++){
    const start=performance.now();
    p.freezeAt(35);
    g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
    if(i)times.push(performance.now()-start);
   }
   const png=c.toDataURL('image/png').split(',')[1];
   return {png,pose,view:p.view(),times,stats:p.stats(),cloudCenter:Number(config.weather)>0?p.cloudCenter():null,glError:g.getError(),lost:g.isContextLost()};
  },{altitude,site,pitch,eastOffset,weather,light});
  assert.equal(view.glError,0,name);assert.equal(view.lost,false,name);
  if(name.startsWith('night'))assert.ok(view.pose.sunElevation< -10,name);
  if(name.startsWith('day'))assert.ok(view.pose.sunElevation>10,name);
  assert.ok(png?.length>1000,name+' missing image');
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,weather,eastOffset,...view});
  console.log(name,view.pose.worldAltitude.toFixed(1),view.pose.sunElevation.toFixed(1),view.times.toSorted((a,b)=>a-b)[3].toFixed(1));
 }
 const twilight=[];
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/twilight',{recursive:true});
  const pose=await page.evaluate(()=>{
   document.querySelector('#weather').value='0';
   return planetProbe.galleryPose({site:'sea',altitude:2,pitch:-.074,light:'dusk'});
  });
  let first;
  for(let i=0;i<97;i++){
   const {png,...frame}=await page.evaluate(({i,pose})=>{
    const dial=document.querySelector('#solar');
    dial.value=String((24+pose.solarHours-.4+Math.min(i,96-i)*.05)%24);
    dial.dispatchEvent(new Event('input'));
    const p=planetProbe,c=document.querySelector('canvas'),gl=c.getContext('webgl2');
    const env=p.environment(),eye=p.view().eye;
    const elevation=Math.asin(eye.reduce((s,x,j)=>s+x*env.sun[j],0)/Math.hypot(...eye))*180/Math.PI;
    const mean=(x,y)=>{
     const bytes=new Uint8Array(64*32*4),sum=[0,0,0];
     gl.readPixels(Math.floor(c.width*x)-32,Math.floor(c.height*y)-16,64,32,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     for(let j=0;j<bytes.length;j+=4)for(let k=0;k<3;k++)sum[k]+=bytes[j+k];
     return sum.map(x=>x/(64*32));
    };
    return {env,elevation,view:p.view(),upper:mean(.5,.84),low:mean(.35,.47),water:mean(.5,.2),
     error:gl.getError(),png:c.toDataURL('image/png').split(',')[1]};
   },{i,pose});
   assert.equal(frame.error,0);assert.equal(frame.env.exposure,1);
   if(i===0)first=png;
   else assert.deepEqual(frame.view,twilight[0].view);
   if(i===96)assert.ok(first===png,'sun rewind');
   if(i>48)assert.deepEqual(frame,twilight[96-i]);
   twilight.push(frame);
   if(i<96)await writeFile(dir+'/twilight/'+i+'.png',Buffer.from(png,'base64'));
  }
  assert.ok(twilight[0].elevation>4&&twilight[48].elevation< -10);
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/poses.json',JSON.stringify({quality,errors,views,twilight},null,2));
 if(twilight.length){
  const warm=twilight.find(f=>f.elevation<2),blue=twilight.find(f=>f.elevation< -5);
  assert.ok(warm.low[0]>warm.low[2],'warm horizon before sunset');
  for(const [r,g,b] of [blue.upper,blue.low])assert.ok(b>r&&b>g,'blue twilight');
 }
} finally { await browser.close(); }
