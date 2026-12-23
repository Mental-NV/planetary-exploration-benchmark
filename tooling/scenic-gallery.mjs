import {launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';
import {platform,release,arch} from 'node:os';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-scenic-gallery';
const resolution={width:1920,height:1080};
const quality=process.env.PLANET_QUALITY??'high';
const scenes=[
 ['deep-space',50_000_000,'space',Math.PI/2,'noon','0'],
 ['planetary-orbit',900_000,'space',.51,'noon','.38'],
 ['atmospheric-horizon',38_000,'land',.10,'noon','0'],
 ['above-clouds',12_500,'land',.30,'noon','.38'],
 ['inside-clouds',3_450,'sea',.22,'noon','.38'],
 ['mountain-range',240,'mountain',.10,'morning','0'],
 ['forest',18,'Temperate forest',.14,'noon','0'],
 ['desert',20,'Desert',.19,'noon','0'],
 ['coastline',120,'Coastal',.29,'noon','0'],
 ['ocean-surface',7,'sea',.09,'noon','0'],
 ['ground-level',2,'Temperate forest',.08,'noon','0',.85],
 ['sunrise',420,'mountain',.04,'dawn','0'],
 ['sunset',420,'mountain',.04,'dusk','0'],
 ['night',18,'Temperate forest',.14,'night','0'],
];
if(process.env.PLANET_IDENTIFY==='1'){
 for(const [id,biome] of Object.entries(BIOMES)){
  if(biome===BIOMES.sea)continue;
  for(const height of [2,100,1000])
   scenes.push(['biome-'+id+'-'+height,height,biome,height===2?.06:height===100?.35:.63,'noon','0']);
 }
}
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
try {
 const page=await browser.newPage({viewport:resolution,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 const startup=await page.evaluate(()=>({stats:planetProbe.stats(),view:planetProbe.view(),env:planetProbe.environment(),
  hud:document.querySelector('#panel-body').getBoundingClientRect().width>0}));
 assert.ok(startup.hud);
 await page.screenshot({path:dir+'/startup.png'});
 await page.keyboard.press('h');
 await page.locator('#quality').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change'));},quality);
 const config=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2'),ext=g.getExtension('WEBGL_debug_renderer_info');
  return {renderer:g.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:g.RENDERER),browser:navigator.userAgent,
   seed:document.querySelector('#seed').value,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight]};
 });
 const views=[];
 config.os=[platform(),release(),arch()];config.headless=true;
 for(const [name,altitude,site,pitch,light,weather,yaw] of scenes){
  const scene=await page.evaluate(({altitude,site,pitch,light,weather,yaw})=>{
   document.querySelector('#weather').value=weather;
   const p=window.planetProbe,pose=p.galleryPose({altitude,site,pitch,light,yaw});
   const c=document.querySelector('canvas'),g=c.getContext('webgl2'),pixel=new Uint8Array(4),rgb=[];
   for(let i=0;i<9;i++)for(let j=0;j<7;j++){
    g.readPixels(Math.floor((i+.5)*c.width/9),Math.floor((j+.5)*c.height/7),1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
    rgb.push(...pixel.slice(0,3));
   }
   return {pose,weather,light,stats:p.stats(),view:p.view(),env:p.environment(),clearance:p.eyeClearance(),min:Math.min(...rgb),max:Math.max(...rgb),
    lost:g.isContextLost(),error:g.getError(),rendered:document.documentElement.dataset.rendered};
  },{altitude,site,pitch,light,weather,yaw});
  assert.equal(scene.rendered,'true',name);
  assert.equal(scene.error,0,name);
  assert.equal(scene.lost,false,name);
  assert.ok(scene.max-scene.min>=8,name+' blank/flat readback');
  assert.equal(scene.pose.alt,altitude,name);
  assert.equal(scene.stats.quality,quality);
  assert.deepEqual(scene.stats.resolution,[1920,1080]);
  assert.equal(scene.env.seconds,35);
  assert.equal(scene.env.exposure,1);
  if(name==='ground-level')assert.ok(Math.abs(scene.clearance-2)<.001,name);
  if(name==='inside-clouds')assert.ok(scene.pose.worldAltitude>2400&&scene.pose.worldAltitude<5300,JSON.stringify(scene));
  if(name==='above-clouds')assert.ok(scene.pose.worldAltitude>7200,name);
  if(light==='dawn'||light==='dusk')assert.ok(Math.abs(scene.pose.sunElevation-2.58)<.02,name);
  if(light==='night')assert.ok(scene.pose.sunElevation<0,JSON.stringify(scene));
  if(['forest','desert','coastline'].includes(name))assert.match(scene.pose.terrain,new RegExp(site,'i'));
  if(name.startsWith('biome-'))assert.ok(scene.pose.terrain.endsWith(site),name);
  await page.screenshot({path:dir+'/'+name+'.png',timeout:45000});
  views.push({name,...scene});
  console.log(name,scene.pose.worldAltitude.toFixed(1),scene.pose.sunElevation.toFixed(2),scene.min,scene.max);
 }
 assert.equal(views.length,scenes.length);
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/gallery.json',JSON.stringify({revision:process.env.PLANET_REVISION??'working-tree',config,startup,errors,views},null,2));
} finally { await browser.close(); }
