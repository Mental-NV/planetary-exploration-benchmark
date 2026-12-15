import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-cloud-structure';
const quality=process.env.PLANET_QUALITY??'high';
const viewport={width:Number(process.env.PLANET_VIEWPORT_WIDTH??640),height:Number(process.env.PLANET_VIEWPORT_HEIGHT??400)};
const scenes=[
 ['above',12500,'land',.30,0,'.38'],
 ['inside',3450,'sea',.22,0,'.38'],
 ['inside-offset',3450,'sea',.22,4800,'.38'],
 ['inside-storm',3450,'sea',.22,0,'1'],
 ['inside-storm-offset',3450,'sea',.22,2100,'1'],
 ['inside-storm-offset2',3450,'sea',.15,6220,'1'],
 ['above-storm',10000,'land',.38,0,'1'],
 ['storm-edge',2150,'sea',.045,6500,'1'],
 ['base-edge',2150,'sea',.045,2100,'.38'],
 ['base-edge-offset',2150,'sea',.045,6500,'.38'],
 ['ground-clear',2,'Temperate forest',.08,0,'0'],
 ['ground-storm',2,'Temperate forest',.08,0,'1'],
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
 for(const [name,altitude,site,pitch,eastOffset,weather] of scenes){
  const {png,...view}=await page.evaluate(config=>{
   document.querySelector('#weather').value=config.weather;
   const p=window.planetProbe,pose=p.galleryPose({...config,yaw:config.altitude===2?.85:Math.PI});
   const c=document.querySelector('canvas'),g=c.getContext('webgl2');
   const png=c.toDataURL('image/png').split(',')[1];
   return {png,pose,stats:p.stats(),cloudCenter:Number(config.weather)>0?p.cloudCenter():null,glError:g.getError(),lost:g.isContextLost()};
  },{altitude,site,pitch,eastOffset,weather});
  assert.equal(view.glError,0,name);assert.equal(view.lost,false,name);
  if(name.startsWith('inside'))assert.ok(view.pose.worldAltitude>2400&&view.pose.worldAltitude<5300,name);
  if(name==='above')assert.ok(view.pose.worldAltitude>7200,name);
  assert.ok(png?.length>1000,name+' missing image');
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,weather,eastOffset,...view});
  console.log(name,view.pose.worldAltitude.toFixed(1),view.stats.cloud);
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/poses.json',JSON.stringify({quality,errors,views},null,2));
} finally { await browser.close(); }
