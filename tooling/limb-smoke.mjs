import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-limb';
const altitudes=(process.env.PLANET_LIMB_ALTS??'21370,12740,4200').split(',').map(Number);
const phases=(process.env.PLANET_LIMB_PHASES??'descent,ascent').split(',');
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('p');
 await page.evaluate(()=>{
  document.querySelector('#weather').value='0';
  document.querySelector('#quality').value='low';
  document.querySelector('#vegetation').checked=false;
 });
 const views=[];
 for(const a of altitudes)for(const phase of phases){
  const files=[
   ['normal',null],
   ['far',6],
   ['far',20],
   ['far',0],
   ['sky',6],
  ];
  let stablePose=null;
  for(const [mode,steps] of files){
   const {png,...view}=await page.evaluate(([a,phase,mode,steps])=>{
    const probe=window.planetProbe,c=document.querySelector('canvas'),g=c.getContext('webgl2');
    const pose=probe.horizonScene(a,mode,phase,steps);
    const png=c.toDataURL('image/png').split(',')[1];
    return {pose,resolution:[c.width,c.height],lost:g.isContextLost(),error:g.getError(),png};
   },[a,phase,mode,steps]);
   assert.equal(view.lost,false);assert.equal(view.error,0);
   if(stablePose)assert.deepEqual(view.pose.camera,stablePose);
   stablePose=view.pose.camera;
   const name=phase+'-'+a+'-'+mode+(steps===null?'':'-'+steps);
   assert.ok(png?.length>500);
   await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
   views.push({name,steps,...view});
  }
  console.log(phase,a,'captured');
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/poses.json',JSON.stringify({views,errors},null,2));
} finally { await browser.close(); }
