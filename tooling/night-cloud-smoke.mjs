// Compare the storm directly overhead, inside the deck and above it.
// Keep coverage, the viewing ray and the exposure fixed while moving the sun.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/night-clouds';
const url='http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 for(const hdr of [true,false]){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.goto(url+(hdr?'':'&ldr'));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  for(const [altitude,pitch] of [[2,-1.45],[3200,-.12],[12000,1.45],[400000,1.45]]){
   for(const light of ['noon','night']){
    const {png,...sample}=await page.evaluate(pose=>{
     const p=planetProbe,c=document.querySelector('canvas'),gl=c.getContext('webgl2');
     document.querySelector('#weather').value='1';
     const meta=p.galleryPose(pose);
     p.freezeAt(35);
     const data=new Uint8Array(128*128*4);
     gl.readPixels(896,476,128,128,gl.RGBA,gl.UNSIGNED_BYTE,data);
     const rgb=[0,0,0];
     for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++)rgb[k]+=data[i+k]/(128*128);
     return {meta,stats:p.stats(),environment:p.environment(),view:p.view(),rgb,cloud:p.cloudCenter(),
      error:gl.getError(),png:c.toDataURL('image/png').split(',')[1]};
    },{site:'sea',altitude,pitch,light});
    const {meta,stats,environment,rgb,cloud}=sample;
    const name=[hdr?'hdr':'ldr',altitude,light].join('-');
    console.log(name,rgb.map(x=>x.toFixed(2)).join('/'),cloud.rgba.join('/'));
    samples.push({name,altitude,light,hdr,...sample});
    await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
    assert.equal(sample.error,0);assert.equal(stats.hdr,hdr);assert.equal(stats.quality,'high');
    assert.deepEqual(stats.resolution,[1920,1080]);
    assert.equal(environment.exposure,1);assert.equal(environment.weatherAmount,1);
    assert.ok(light==='night'?meta.sunElevation< -15:meta.sunElevation>15);
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 for(const row of samples.filter(s=>s.light==='night')){
  const day=samples.find(s=>s.hdr===row.hdr&&s.altitude===row.altitude&&s.light==='noon');
  assert.deepEqual(row.view,day.view);
  assert.equal(row.cloud.rgba[3],day.cloud.rgba[3]);
  assert.ok(row.cloud.rgba[3]>160,'storm target outside deck');
  assert.ok(row.rgb[1]>5&&row.rgb[1]<day.rgb[1]/4,'night storm brightness at '+row.altitude);
  if(!row.hdr){
   const ref=samples.find(s=>s.hdr&&s.altitude===row.altitude&&s.light==='night');
   assert.ok(row.rgb.every((v,k)=>Math.abs(v-ref.rgb[k])<2),'8-bit night mismatch');
  }
 }
}finally{
 await writeFile(dir+'/samples.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
