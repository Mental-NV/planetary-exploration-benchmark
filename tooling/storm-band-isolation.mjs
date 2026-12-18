import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {join} from 'node:path';

// Matched, paused views. Route overrides are QA-only and not a timing test.
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-storm-isolation';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
await mkdir(dir,{recursive:true});
try{
 const samples=[];
 for(const [id,steps,volume] of [['base',12,.66],['mid',16,.66],['steps',20,.66],['scale',12,1],['both',20,1]]){
  const page=await browser.newPage({viewport:{width:440,height:280}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.route('**/src/quality.js',async route=>{
   const response=await route.fetch();
   const original=await response.text();
   assert.match(original,/high:\{scale:1,cap:1\.5,cloud:12,air:12,volume:\.66\}/);
   const body=original.replace('high:{scale:1,cap:1.5,cloud:12,air:12,volume:.66}', 'high:{scale:1,cap:1.5,cloud:'+steps+',air:12,volume:'+volume+'}');
   return route.fulfill({response,body});
  });
  await page.goto('http://127.0.0.1:4173/?qa');
  await page.waitForFunction(()=>window.planetProbe&&document.documentElement.dataset.rendered==='true');
  await page.keyboard.press('p');
  const res=await page.evaluate(()=>{
   for(const [id,value] of [['weather','1'],['quality','high'],['wind','0']])document.getElementById(id).value=value;
   const c=document.querySelector('canvas'),gl=c.getContext('webgl2');
   const configs=[];
   for(const [phase,alt] of [['descent',12000],['descent',7100],['descent',4190],['ascent',4150],['ascent',7210]]){
    const pose=planetProbe.horizonScene(alt,'normal',phase);
    const src=c.toDataURL().split(',')[1];
    configs.push({phase,alt,pose,src,width:c.width,height:c.height,error:gl.getError(),steps:planetProbe.stats().cloud,wind:document.getElementById('wind').value});
   }
   return configs;
  });
  assert.deepEqual(errors,[]);
  for(const {src,...sample} of res){
   assert.equal(sample.error,0);assert.equal(sample.steps,steps);assert.equal(Number(sample.wind),0);
   const name=id+'-'+sample.phase+'-'+sample.alt+'.png';
   const base=samples.find(x=>x.id==='base'&&x.phase===sample.phase&&x.alt===sample.alt);
   if(id!=='base')assert.deepEqual(sample.pose,base.pose);
   await writeFile(join(dir,name),Buffer.from(src,'base64'));
   samples.push({id,steps,volume,name,...sample});
  }
  console.log(id,res.length);
  await page.close();
 }
 await writeFile(join(dir,'report.json'),JSON.stringify(samples,null,2));
}finally{await browser.close();}

