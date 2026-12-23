// The cinematic weather track passes through very small cloud amounts
// twice. Compare continuous inputs either side of the old activation point.
import assert from 'node:assert/strict';
import {dirname,join} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
const dir=process.env.PLANET_EVIDENCE??'evidence/cloud-fade',port=process.env.PLANET_PORT??4173;
const browser=await launchBrowser(),errors=[],results=[],crossings=[];
const poses=[
 ['orbit','space',5e7,Math.PI/2],['rim','sea',15000,.09],['layer','sea',3450,.025],
 ['ocean','sea',2,.07],['woods','Temperate forest',18,.08,Math.PI]
];
async function save(name,png){
 const bytes=Buffer.from(png,'base64');
 await writeFile(join(dir,name+'.png'),bytes);
 if(process.env.PLANET_COMPARE&&/-(clear|partly)$/.test(name)){
  const other=await readFile(join(dirname(process.env.PLANET_COMPARE),name+'.png'));
  assert.ok(bytes.equals(other),name);
 }
}
try{
 await mkdir(dir,{recursive:true});
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 // Bracket both crossings on the real director track before moving the
 // camera to fixed reference sites. Freeze only the simulation clock.
 await page.evaluate(()=>planetProbe.freezeAt(35));
 for(const [start,end,rising] of [[24,35,true],[49,52,false]]){
  const {before,after,...result}=await page.evaluate(([lo,hi,rising])=>{
   const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
   for(let i=0;i<32;i++){
    const t=(lo+hi)/2;p.tourSample(t);
    if((p.environment().weatherAmount>.015)===rising)hi=t;
    else lo=t;
   }
   const read=t=>{
    const {view,worldAlt,phase}=p.tourSample(t),pixels=new Uint8Array(1920*1080*4);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError())throw Error('Tour read failed');
    return {pixels,meta:{t,view,worldAlt,phase,env:p.environment()},png:canvas.toDataURL('image/png').split(',')[1]};
   };
   const a=read(lo),b=read(hi);
   let max=0,large=0;
   for(let i=0;i<a.pixels.length;i+=4){
    let d=0;
    for(let j=i;j<i+3;j++)d=Math.max(d,Math.abs(a.pixels[j]-b.pixels[j]));
    if(d>=4)large++;
    max=Math.max(max,d);
   }
   return {before:a.png,after:b.png,start:a.meta,end:b.meta,max,large};
  },[start,end,rising]);
  assert.equal(result.start.env.weatherAmount>.015,!rising);
  assert.equal(result.end.env.weatherAmount>.015,rising);
  console.log('tour',result.start.t,result.start.phase,result.start.worldAlt,result.max,result.large);
  await save('tour-'+start+'-before',before);await save('tour-'+start+'-after',after);
  crossings.push(result);
 }
 await page.reload();
 await page.waitForFunction(()=>!!window.planetProbe);
 await page.keyboard.press('h');
 for(const [name,site,altitude,pitch,yaw=0] of poses){
  const {images,...row}=await page.evaluate(pose=>{
   const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
   const density=document.querySelector('#cloud-density');
   document.querySelector('#weather').value='1';
   density.step='any';
   p.galleryPose(pose);
   const images={},samples=[];
   let prior;
   for(const [amount,label] of [[0,'clear'],[.000001],[.014999,'left'],[.015],[.015001,'right'],[.016],[.05],[.38,'partly']]){
    density.value=String(amount);p.freezeAt(35);
    const pixels=new Uint8Array(1920*1080*4);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()||Math.abs(p.environment().weatherAmount-amount)>1e-10)throw Error('Cloud input failed');
    if(label)images[label]=canvas.toDataURL('image/png').split(',')[1];
    let max=0,large=0,sum=0;
    if(prior)for(let i=0;i<pixels.length;i+=4){
     const d=Math.max(Math.abs(pixels[i]-prior[i]),Math.abs(pixels[i+1]-prior[i+1]),Math.abs(pixels[i+2]-prior[i+2]));
     if(d>=4)large++;
     sum+=d;max=Math.max(max,d);
    }
    samples.push({amount,max,large,mean:sum*4/pixels.length});prior=pixels;
   }
   return {view:p.view(),env:p.environment(),size:p.stats().resolution,quality:p.stats().quality,samples,images};
  },{site,altitude,pitch,yaw,light:'morning'});
  assert.equal(row.quality,'high');assert.deepEqual(row.size,[1920,1080]);
  for(const [label,png] of Object.entries(images))await save(name+'-'+label,png);
  const close=row.samples.filter(s=>[.000001,.015,.015001].includes(s.amount));
  const worst=Math.max(...close.map(s=>s.max)),large=close.reduce((sum,s)=>sum+s.large,0);
  console.log(name,worst,large,close.map(s=>s.mean.toFixed(5)));
  results.push({...row,name,worst,large});
 }
 assert.deepEqual(errors,[]);
 if(process.env.PLANET_COMPARE){
  const base=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  for(const [i,row] of crossings.entries()){
   for(const key of ['start','end'])assert.deepEqual(row[key],base.crossings[i][key]);
  }
  for(const [i,row] of results.entries()){
   for(const key of ['view','env','size','name','quality'])assert.deepEqual(row[key],base.results[i][key]);
  }
 }
 if(!process.env.PLANET_RECORD)for(const r of [...results,...crossings])assert.equal(r.large,0,r.name??r.start.phase);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results,crossings},null,2));
 await browser.close();
}
