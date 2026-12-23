import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,readdir,rename,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {flightCadence} from '../flight-cadence.mjs';
import {analyzePresentationTrace} from '../presentation-feedback.mjs';

export const presets=['low','medium','high','ultra'];
export const trialId=({quality,weather,trial,build,name})=>[quality,weather,trial,build,name].join('-');

export function matrix(qualities,revisions){
 assert.ok(qualities.length&&new Set(qualities).size===qualities.length&&qualities.every(q=>presets.includes(q)),
  'Expected unique presets from '+presets.join(','));
 assert.ok(revisions.length===2&&revisions.every(Boolean),'Set PLANET_BASE_REVISION and PLANET_REVISION');
 const rows=[];
 for(const quality of qualities)for(const weather of ['0','1'])for(let trial=1;trial<=3;trial++){
  for(const build of trial%2?[0,1]:[1,0])for(const name of ['canopy','breakers']){
   rows.push({quality,weather,trial,build,name,revision:revisions[build]});
  }
 }
 return rows;
}

async function atomicWrite(path,data){
 const temp=path+'.tmp-'+randomUUID();
 await writeFile(temp,data,{flag:'wx'});
 await rename(temp,path);
}

// Only a validated per-flight JSON file and its trace constitute a checkpoint.
// results.json is a rebuildable index, which may lag behind after an interrupt.
export async function openCheckpoint({dir,qualities,revisions,sites,resume=false}){
 const plan=matrix(qualities,revisions);
 const files=new Set(await readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e}));
 const index=join(dir,'results.json');
 const readJSON=async path=>JSON.parse(await readFile(path,'utf8'));
 const rows=new Map(),references=new Map();
 let machine;
 const results=()=>plan.map(t=>rows.get(trialId(t))).filter(Boolean);
 function checkStart(task,{initial,pose,browser}){
  assert.deepEqual(pose,sites[task.name],'Waypoint mismatch');
  assert.equal(initial.seed,pose.seed);
  assert.equal(initial.stats.quality,task.quality);
  assert.equal(initial.weather,task.weather);
  assert.equal(initial.waves,'3');
  assert.equal(initial.env.weatherAmount,Number(task.weather));
  assert.equal(initial.env.seconds,35);
  assert.equal(initial.env.exposure,1);
  assert.deepEqual(initial.viewport,[1920,1080]);
  assert.deepEqual(initial.stats.resolution,[1920,1080]);
  assert.equal(initial.dpr,1);
  assert.ok(browser&&initial.renderer&&initial.stats.worldVersion&&initial.env&&initial.view);
  assert.doesNotMatch(initial.renderer,/swiftshader|llvmpipe/i);
  const identity=[browser,initial.renderer,initial.stats.worldVersion];
  machine??=identity;
  assert.deepEqual(identity,machine,'Browser, renderer or world changed');
  const key=[task.quality,task.weather,task.name].join('-');
  const scene=[initial.view,initial.env];
  if(references.has(key))assert.deepEqual(scene,references.get(key),'View or environment changed');
  else references.set(key,scene);
 }
 function validate(task,record,trace){
  for(const [key,value] of Object.entries(task))assert.equal(record[key],value,trialId(task)+' '+key+' mismatch');
  checkStart(task,record);
  const {run,glError,errors}=record;
  assert.deepEqual(run.stats.resolution,[1920,1080]);
  assert.equal(run.stats.quality,task.quality);
  assert.ok(run.frames.length>1&&run.frames.at(-1).distance>=112,'Incomplete flight');
  assert.ok(run.frames.every((f,i)=>f.foreground===true&&f.alt===100&&Number.isFinite(f.ms)&&
   Number.isFinite(f.distance)&&f.distance>0&&(i===run.frames.length-1||f.distance<112)&&
   (!i||f.ms>run.frames[i-1].ms)),'Invalid flight sample');
  assert.equal(glError,0);
  assert.deepEqual(errors,[]);
  const {name}=task;
  const feedback=analyzePresentationTrace(JSON.parse(gunzipSync(trace)),true,[name])[name];
  const cadence=flightCadence(run.frames.map(f=>({...f,phase:name})),name);
  return {...task,cadence,feedback};
 }
 const expected=new Map(plan.map(t=>[trialId(t),t]));
 for(const file of files){
  if(file!=='results.json'&&!/\.json(?:\.gz)?$/.test(file))continue;
  assert.ok(resume,'Existing evidence. Use --resume or choose a new PLANET_EVIDENCE directory');
  if(file==='results.json')continue;
  const id=file.replace(/\.json(?:\.gz)?$/,'');
  assert.ok(expected.has(id),'Unexpected evidence outside requested matrix: '+file);
  if(file.endsWith('.gz'))continue;
  const record=await readJSON(join(dir,file));
  const row=validate(expected.get(id),record,await readFile(join(dir,file+'.gz')));
  assert.deepEqual(record.cadence,row.cadence,id+' cadence changed');
  assert.deepEqual(record.feedback,row.feedback,id+' feedback changed');
  rows.set(id,row);
 }
 const indexed=files.has('results.json')?await readJSON(index):[];
 assert.ok(Array.isArray(indexed)&&new Set(indexed.map(trialId)).size===indexed.length,'Invalid or duplicate index rows');
 for(const row of indexed)assert.deepEqual(row,rows.get(trialId(row)),'Unmatched index row '+trialId(row));
 let stale=indexed.length!==rows.size;
 async function sync(){
  await mkdir(dir,{recursive:true});
  await atomicWrite(index,JSON.stringify(results()));
  stale=false;
 }
 async function save(task,record,trace){
  const id=trialId(task);
  assert.deepEqual(task,expected.get(id));
  assert.ok(!rows.has(id),'Already completed '+id);
  let row;
  try{
   row=validate(task,{...record,...task},trace);
  }catch(error){
   // Preserve failed measurements for diagnosis outside the completion index.
   const failed=join(dir,'failed',id+'-'+randomUUID());
   await mkdir(failed,{recursive:true});
   await writeFile(join(failed,'trace.json.gz'),trace);
   await writeFile(join(failed,'run.json'),JSON.stringify({...record,...task,failure:error.message}));
   throw error;
  }
  const file=join(dir,id+'.json');
  // A trace alone can survive an interruption between the two renames.
  if(files.has(id+'.json.gz'))await rename(file+'.gz',file+'.gz.orphan-'+randomUUID());
  await atomicWrite(file+'.gz',trace);
  await atomicWrite(file,JSON.stringify({...record,...row}));
  rows.set(id,row);
  await sync();
  return row;
 }
 return {results,checkStart,save,sync,
  get pending(){return plan.filter(t=>!rows.has(trialId(t)))},
  get stale(){return stale},
 };
}
