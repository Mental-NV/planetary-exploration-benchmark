// Prepare an offline, blinded visual check. Only distribute the review/
// subdirectory. The key stays with the person collecting observations.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {randomInt,randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {BIOMES} from '../src/biomes.js';

const landscapes=Object.values(BIOMES).filter(name=>name!==BIOMES.sea);
const waters=['Ocean','River','Lake'];
const json=async path=>JSON.parse(await readFile(path,'utf8'));
function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=randomInt(i+1);
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
export function checkPair(a,b){
 assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
 assert.deepEqual(a.config,b.config,'seed, viewport, renderer or browser differ');
 assert.equal(a.config.dpr,1);assert.equal(b.config.dpr,1);
 assert.equal(a.views.length,b.views.length);
 const pairs=[];
 for(const [i,left] of a.views.entries()){
  const right=b.views[i];
  assert.match(left.name,/^[a-z0-9-]+$/);
  for(const field of ['name','pose','env','view'])assert.deepEqual(left[field],right[field],left.name+' '+field);
  for(const side of [left,right]){
   assert.ok(side.view&&side.env&&side.stats.worldVersion);
   assert.equal(side.stats.quality,'high');
   assert.deepEqual(side.stats.resolution,[1920,1080]);
  }
  assert.equal(left.stats.worldVersion,right.stats.worldVersion);
  assert.equal(left.stats.hdr,right.stats.hdr);
  pairs.push(left.name);
 }
 assert.equal(new Set(pairs).size,pairs.length);
 return pairs;
}
export function checkPaths(a,b,control,candidate){
 const names=['forest','shore','cloud','ridge'];
 assert.equal(a.browser,b.browser);
 for(const [manifest,gallery] of [[a,control],[b,candidate]]){
  assert.equal(manifest.revision,gallery.revision,'motion build differs from gallery');
  assert.deepEqual(manifest.errors,[]);
  assert.equal(manifest.fps,24);
  assert.deepEqual(manifest.routes.map(r=>r.name),names);
  for(const path of manifest.routes){
   assert.equal(path.worldVersion,gallery.views[0].stats.worldVersion);
   assert.equal(path.hdr,gallery.views[0].stats.hdr);
   assert.equal(path.quality,'high');
   assert.deepEqual(path.resolution,[1920,1080]);
   assert.equal(path.frames.length,96);
   for(const [i,{view,env}] of path.frames.entries()){
    assert.ok(view?.eye&&view.forward&&view.right&&view.up&&view.lens);
    assert.equal(env.seconds,35+i/24);
    assert.equal(env.exposure,1);
   }
  }
 }
 for(const [i,path] of a.routes.entries()){
  const other=b.routes[i];
  assert.equal(path.seed,other.seed);
  assert.deepEqual(path.pose,other.pose);
  for(const [j,frame] of path.frames.entries()){
   assert.deepEqual(frame,other.frames[j],path.name+' frame '+j);
  }
 }
 return names;
}
function combine(dirs,name,target){
 // One playback clock for both full-resolution views. A missing frame
 // must stop the comparison instead of extending the last frame.
 const args=dirs.flatMap(dir=>['-framerate','24','-i',join(dir,'paths',name,'%d.png')]);
 execFileSync('ffmpeg',['-loglevel','error','-n',...args,'-filter_complex','hstack=shortest=1',
  '-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p',target]);
 const frames=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames',
  '-of','csv=p=0',target],{encoding:'utf8'});
 assert.equal(Number(frames.trim()),96,name+' frame count');
}
export function score(key,review){
 assert.equal(key.id,review.id,'different review kit');
 assert.ok(review.reviewer.trim()&&['self','independent'].includes(review.role));
 assert.equal(review.answers.length,key.items.length);
 const results=key.items.map(({type,answer,name},i)=>{
  const {choice,cues}=review.answers[i];
  assert.ok(cues.trim(),'Missing observation '+(i+1));
  assert.ok(key.choices[type].includes(choice),'Invalid choice '+(i+1));
  if(type!=='pair'&&type!=='flight')return {type,name,choice,cues,answer,correct:choice===answer};
  const result=['Left','Right'].includes(choice)?(choice===answer?'better':'worse'):choice.toLowerCase();
  return {type,name,choice,cues,result};
 });
 return {id:key.id,reviewer:review.reviewer,role:review.role,builds:key.builds,results};
}
async function prepare([before,after,motion,out]){
 assert.ok(before&&after&&motion&&out,
  'Usage: node tooling/review-kit.mjs before after water new-directory');
 const [a,b]=await Promise.all([before,after].map(path=>json(join(path,'gallery.json'))));
 assert.ok(a.revision&&b.revision&&a.revision!==b.revision,'name the two builds with PLANET_REVISION');
 const pairs=checkPair(a,b).filter(name=>!name.startsWith('biome-'));
 assert.equal(pairs.length,14);
 const files=[before,after].map(dir=>join(dir,'paths.json'));
 const flights=files.some(file=>existsSync(file))?checkPaths(await json(files[0]),await json(files[1]),a,b):[];
 for(const id of Object.keys(BIOMES).filter(id=>id!=='sea')){
  for(const height of [2,100,1000]){
   const scene=b.views.find(v=>v.name==='biome-'+id+'-'+height);
   assert.equal(scene?.pose.site,BIOMES[id],'missing biome '+id+' at '+height+' m');
   assert.equal(scene.pose.alt,height);
  }
 }
 const clips=await json(join(motion,'water.json'));
 assert.equal(clips.revision,b.revision);assert.equal(clips.seed,b.config.seed);
 assert.deepEqual(clips.errors,[]);assert.equal(clips.fps,24);assert.equal(clips.frames,96);
 assert.deepEqual(clips.views.map(v=>v.name),waters.map(name=>name.toLowerCase()));
 for(const view of clips.views){
  assert.ok(Math.abs(view.clearance-12)<.001);
  assert.equal(view.env.seconds,35);assert.equal(view.env.weatherAmount,0);
  assert.equal(view.env.exposure,1);assert.equal(view.view.lens,clips.views[0].view.lens);
  assert.equal(view.stats.worldVersion,b.views[0].stats.worldVersion);
  assert.deepEqual(view.stats.resolution,[1920,1080]);
  assert.equal(view.stats.quality,'high');
 }
 const sites=b.views.filter(v=>v.name.startsWith('biome-')&&v.pose.alt===100);
 assert.deepEqual(new Set(sites.map(v=>v.pose.site)),new Set(landscapes));
 assert.equal(sites.length,landscapes.length);
 const items=[
  ...shuffle(waters.map(answer=>({type:'water',name:'motion',answer}))),
  ...shuffle(sites.map(v=>({type:'land',name:v.name,answer:v.pose.site}))),
  ...shuffle(flights.map(name=>({type:'flight',name,answer:randomInt(2)?'Right':'Left'}))),
  ...shuffle(pairs.map(name=>({type:'pair',name,answer:randomInt(2)?'Right':'Left'})))
 ];
 const choices={water:[...waters,'Unsure'],land:[...landscapes,'Unsure'],pair:['Left','Right','Unchanged','Inconclusive']};
 if(flights.length)choices.flight=choices.pair;
 const id=randomUUID(),review=join(out,'review');
 await mkdir(out);await mkdir(review);
 for(const [i,item] of items.entries()){
  const target=join(review,String(i));
  if(item.type==='water'){
   await copyFile(join(motion,item.answer.toLowerCase()+'.mp4'),target+'.mp4');
  }else if(item.type==='land'){
   await copyFile(join(after,item.name+'.png'),target+'.png');
  }else{
   const dirs=item.answer==='Left'?[after,before]:[before,after];
   if(item.type==='flight')combine(dirs,item.name,target+'.mp4');
   else for(const [j,dir] of dirs.entries())await copyFile(join(dir,item.name+'.png'),target+'-'+j+'.png');
  }
 }
 const html=await readFile(new URL('./review.html',import.meta.url),'utf8');
 const questionnaire={id,choices,types:items.map(item=>item.type)};
 await writeFile(join(review,'index.html'),html.replace('/* questionnaire */',JSON.stringify(questionnaire)));
 await writeFile(join(out,'key.json'),JSON.stringify({id,builds:[a.revision,b.revision],items,choices},null,2));
 console.log('Prepared',items.length,'observations in',review);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args[0]==='score')console.log(JSON.stringify(score(await json(args[1]),await json(args[2])),null,2));
 else await prepare(args);
}
