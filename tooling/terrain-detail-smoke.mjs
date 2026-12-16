import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-terrain-detail';
const baseline=process.env.PLANET_DETAIL_BASELINE==='1';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:720,height:450},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 const scenes=[
  ['forest',{altitude:2,site:'Temperate forest',pitch:.39,yaw:.85}],
  ['desert',{altitude:2,site:'Desert',pitch:.31,yaw:2.4}],
  ['mountain',{altitude:80,site:'mountain',pitch:.52,yaw:.64,eastOffset:500,northOffset:-7000}],
  ['mountain-ground',{altitude:2,site:'mountain',pitch:.16,yaw:-2.50,eastOffset:500,northOffset:-7000}],
  ['mountain-approach',{altitude:6700,site:'mountain',pitch:.99,yaw:-2.65,eastOffset:500,northOffset:-4000}],
  ['ocean',{altitude:7,site:'sea',pitch:.18,yaw:2.6}],
  ['above',{altitude:19500,site:'land',pitch:.62,yaw:Math.PI}],
 ];
 const results=[];
 for(const [name,settings] of scenes){
  await page.evaluate(settings=>{
   document.querySelector('#weather').value='0';
   document.querySelector('#quality').value='high';
   window.planetProbe.galleryPose(settings);
  },settings);
  const variants=[];
  for(const [tag,amount] of (baseline?[['original',1]]:[['full',1],['off',0]])){
   const {png,...info}=await page.evaluate(amount=>{
    const p=window.planetProbe,slider=document.querySelector('#terrain-detail');
    if(slider){slider.value=String(amount);slider.dispatchEvent(new Event('input',{bubbles:true}));}
    else p.redraw();
    const c=document.querySelector('canvas'),g=c.getContext('webgl2');
    return {png:c.toDataURL('image/png').split(',')[1],cam:p.camera(),clearance:p.eyeClearance(),nav:p.nav(),error:g.getError(),lost:g.isContextLost()};
   },amount);
   assert.ok(png.length>1000);
   assert.equal(info.error,0);assert.equal(info.lost,false);
   if(name==='forest'||name==='desert'||name==='mountain-ground')assert.ok(Math.abs(info.clearance-2)<.001,info.clearance);
   variants.push({png,info});
   await writeFile(dir+'/'+name+'-'+tag+'.png',Buffer.from(png,'base64'));
  }
  if(!baseline){
   assert.deepEqual(variants[0].info,variants[1].info);
   if(name==='above'||name==='ocean')assert.equal(variants[0].png,variants[1].png,name+' control is unchanged by local terrain detail');
   if(['forest','desert','mountain','mountain-ground','mountain-approach'].includes(name))assert.notEqual(variants[0].png,variants[1].png,name+' should react to the detail slider');
  }
  results.push({name,baseline,pose:variants[0].info});
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/results.json',JSON.stringify({results,errors},null,2));
 console.log(JSON.stringify({scenes:results.map(x=>x.name),baseline,errors}));
} finally { await browser.close(); }
