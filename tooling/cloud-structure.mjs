import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-cloud-structure';
const quality=process.env.PLANET_QUALITY??'high';
const viewport={width:Number(process.env.PLANET_VIEWPORT_WIDTH??640),height:Number(process.env.PLANET_VIEWPORT_HEIGHT??400)};
const scenes=[
 ['orbit',50000000,'space',Math.PI/2,0,'.38'],
 ['regional',400000,'sea',1.22,0,'.38'],
 ['above',12500,'land',.30,0,'.38'],
 ['overcast',9500,'sea',.78,2100,'.72'],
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
 for(const [name,altitude,site,pitch,eastOffset,weather] of scenes){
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
   // Compare luma several pixels apart to avoid counting the ray jitter
   // itself as detail. Keep the two axes separate for horizontal bands.
   const w=Math.min(720,c.width),h=Math.min(360,c.height);
   const pixels=new Uint8Array(w*h*4);
   g.readPixels((c.width-w)>>1,(c.height-h)>>1,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
   const luma=i=>.21*pixels[4*i]+.72*pixels[4*i+1]+.07*pixels[4*i+2];
   let x2=0,y2=0;
   for(let y=0;y<h-16;y++)for(let x=0;x<w-16;x++){
    const i=y*w+x;
    x2+=(luma(i)-luma(i+16))**2;
    y2+=(luma(i)-luma(i+16*w))**2;
   }
   const rms=[x2,y2].map(n=>Math.sqrt(n/((w-16)*(h-16))));
   const png=c.toDataURL('image/png').split(',')[1];
   return {png,pose,view:p.view(),rms,times,stats:p.stats(),cloudCenter:Number(config.weather)>0?p.cloudCenter():null,glError:g.getError(),lost:g.isContextLost()};
  },{altitude,site,pitch,eastOffset,weather});
  assert.equal(view.glError,0,name);assert.equal(view.lost,false,name);
  if(name.startsWith('inside'))assert.ok(view.pose.worldAltitude>2400&&view.pose.worldAltitude<5300,name);
  if(name==='above')assert.ok(view.pose.worldAltitude>7200,name);
  assert.ok(png?.length>1000,name+' missing image');
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,weather,eastOffset,...view});
  console.log(name,...view.rms.map(x=>x.toFixed(2)),view.times.toSorted((a,b)=>a-b)[3].toFixed(1));
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/poses.json',JSON.stringify({quality,errors,views},null,2));
} finally { await browser.close(); }
