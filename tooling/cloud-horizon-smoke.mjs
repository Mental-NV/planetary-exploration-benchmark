// At grazing angles compare the same rays after a quarter turn. Hold the
// clock fixed. The difference includes spatial filtering and ray jitter.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
const dir=process.env.PLANET_EVIDENCE??'evidence/cloud-horizon';
const browser=await launchBrowser(),errors=[],rows=[],flight=[];
const baseline=process.env.PLANET_COMPARE?JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8')).rows:null;
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,site,altitude,pitch,eastOffset] of [
  ['sea','sea',220,-.045,0],['base','sea',2150,.045,6500],['inside','sea',3450,.09,4800],
  ['above','sea',8600,.062,0],['ridge','mountain',100,.04,0],['peak','mountain',1200,.08,0]
 ]){
  await page.evaluate(pose=>{
   document.querySelector('#waves').value='0';
   document.querySelector('#vegetation').checked=false;
   planetProbe.galleryPose(pose);
  },{site,altitude,pitch,yaw:site==='sea'?Math.PI:0,light:'morning',eastOffset});
  for(const weather of ['0','.38','.72','1']){
   const {png,...row}=await page.evaluate(({weather,altitude,pitch,yaw})=>{
    const p=planetProbe,c=document.querySelector('#sky'),gl=c.getContext('webgl2');
    document.querySelector('#weather').value=weather;
    const frame=roll=>{
     p.shiftTo(0,0,altitude,{pitch,yaw,roll});
     p.freezeAt(35);
     const bytes=new Uint8Array(4*720*720);
     gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     return bytes;
    };
    const a=frame(0),b=frame(Math.PI/2),back=frame(0),times=[];
    const one=new Uint8Array(4);
    for(let i=0;i<7;i++){
     const start=performance.now();p.redraw();
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one);
     times.push(performance.now()-start);
    }
    let peak=0,loud=0,sum=0,steps=0,rewind=0,energy=0,lo=255,hi=0;
    for(let y=240;y<480;y++)for(let x=0;x<720;x++){
     const i=y*720+x,j=(719-x)*720+y;
     let max=0;
     for(let k=0;k<3;k++){
      const n=a[4*i+k],delta=Math.abs(n-b[4*j+k]);
      max=Math.max(max,delta);sum+=delta*delta;
      if(back[4*i+k]!==n)rewind++;
      if(x<704)energy+=(a[4*(i+16)+k]-n)**2;
      if(y<479)steps+=(a[4*(i+720)+k]-n)**2;
      if(k===1){lo=Math.min(lo,n);hi=Math.max(hi,n);}
     }
     if(max>16)loud++;
     peak=Math.max(peak,max);
    }
    return {rms:Math.sqrt(sum/(720*240*3)),peak,loud,rewind,lo,hi,
     detail:Math.sqrt(energy/(704*240*3)),vertical:Math.sqrt(steps/(720*239*3)),
     ms:times.sort((a,b)=>a-b)[3],stats:p.stats(),view:p.view(),env:p.environment(),
     error:gl.getError(),png:c.toDataURL('image/png').split(',')[1]};
   },{weather,altitude,pitch,yaw:site==='sea'?Math.PI:0});
   rows.push({name,weather,...row});
   console.log(name,weather,...[row.rms,row.peak,row.loud,row.detail,row.vertical,row.ms].map(n=>n.toFixed(2)));
   assert.equal(row.rewind,0);
   if(weather==='0')assert.ok(row.rms<.05,name+' clear');
   else if(!process.env.PLANET_RECORD)assert.ok(row.rms<1.6,name+' '+weather+' roll');
   assert.equal(row.error,0);
   assert.equal(row.env.weatherAmount,Number(weather));assert.equal(row.stats.quality,'high');
   assert.deepEqual(row.stats.resolution,[1920,1080]);
   await writeFile(dir+'/'+name+'-'+weather+'.png',Buffer.from(png,'base64'));
  }
 }
 if(baseline){
  assert.deepEqual(baseline.map(r=>[r.name,r.weather]),rows.map(r=>[r.name,r.weather]));
  const cloudy=list=>list.filter(r=>r.weather!=='0');
  const total=(list,key)=>cloudy(list).reduce((s,r)=>s+r[key],0);
  const peak=list=>Math.max(...cloudy(list).map(r=>r.peak));
  assert.ok(total(rows,'rms')<.9*total(baseline,'rms'),'mean roll residual');
  assert.ok(peak(rows)<peak(baseline),'peak roll residual');
  assert.ok(total(rows,'detail')>.85*total(baseline,'detail'),'retain horizontal contrast');
  rows.forEach((r,i)=>{
   assert.ok(r.hi-r.lo>=baseline[i].hi-baseline[i].lo-5,r.name+' green range');
  });
 }
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/flight',{recursive:true});
  await page.evaluate(()=>{
   document.querySelector('#weather').value='1';
   planetProbe.galleryPose({site:'sea',altitude:8600,pitch:.062,yaw:Math.PI,light:'morning'});
  });
  for(let i=0;i<96;i++){
   const step=Math.min(i,95-i);
   const {png,...frame}=await page.evaluate(step=>{
    const canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
    const t=step/47;
    planetProbe.shiftTo(950*t,-1200*t,8600-1400*t,{pitch:.062+.051*t,yaw:Math.PI+.21*t});
    return {view:planetProbe.view(),env:planetProbe.environment(),error:gl.getError(),
     png:canvas.toDataURL('image/png').split(',')[1]};
   },step);
   const bytes=Buffer.from(png,'base64'),digest=createHash('sha256').update(bytes).digest('hex');
   assert.equal(frame.error,0);assert.equal(frame.env.seconds,35);
   if(i>=48)assert.equal(digest,flight[step].digest,'return pose '+step);
   else if(i)assert.notEqual(digest,flight[i-1].digest,'moving pose '+step);
   flight.push({...frame,digest});
   await writeFile(dir+'/flight/'+i+'.png',bytes);
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,flight,errors},null,2));
 await browser.close();
}
