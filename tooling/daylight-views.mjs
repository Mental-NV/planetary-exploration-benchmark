import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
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
];
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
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
   const png=c.toDataURL('image/png').split(',')[1];
   return {png,pose,stats:p.stats(),cloudCenter:Number(config.weather)>0?p.cloudCenter():null,glError:g.getError(),lost:g.isContextLost()};
  },{altitude,site,pitch,eastOffset,weather,light});
  assert.equal(view.glError,0,name);assert.equal(view.lost,false,name);
  if(name.startsWith('night'))assert.ok(view.pose.sunElevation< -10,name);
  if(name.startsWith('day'))assert.ok(view.pose.sunElevation>10,name);
  assert.ok(png?.length>1000,name+' missing image');
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,weather,eastOffset,...view});
  console.log(name,view.pose.worldAltitude.toFixed(1),view.stats.cloud);
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/poses.json',JSON.stringify({quality,errors,views},null,2));
} finally { await browser.close(); }
