import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {matrix,openCheckpoint,presets,trialId} from '../tooling/performance/checkpoint.mjs';
import {report} from '../tooling/performance/report.mjs';

const revisions=['baseline','candidate'];
const sites={canopy:{seed:'Night'},breakers:{seed:'Voyager'}};
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'aster-trials-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const options={dir,sites,qualities:['low'],revisions};
 const checkpoint=await openCheckpoint(options);
 const reopen=overrides=>openCheckpoint({...options,resume:true,...overrides});
 return {dir,checkpoint,reopen};
}
function sample({quality,weather,name}){
 const stats={quality,worldVersion:'test',resolution:[1920,1080]};
 const pose=sites[name];
 const initial={seed:pose.seed,weather,waves:'3',stats,viewport:stats.resolution,dpr:1,
  renderer:'hardware',view:{yaw:1},env:{light:'noon',weatherAmount:Number(weather),seconds:35,exposure:1}};
 const frames=[10,20,30].map(ms=>({ms,distance:ms*4,alt:100,foreground:true}));
 const record={browser:'1',pose,initial,run:{stats,frames},errors:[],glError:0};
 const trace=gzipSync(JSON.stringify({traceEvents:['start','end'].map((m,i)=>({
  name:'aster:'+name+':'+m,pid:1,tid:2,ts:i*20000,
 }))}));
 return [record,trace];
}
test('matrix keeps trial order, paired sites and every preset unique',()=>{
 const plan=matrix(presets,revisions);
 assert.equal(new Set(plan.map(trialId)).size,96);
 assert.deepEqual(plan.slice(0,12).map(t=>t.build),[0,0,1,1,1,1,0,0,0,0,1,1]);
 assert.equal(trialId(plan[60]),'high-1-1-0-canopy');
 assert.throws(()=>matrix(['low','low'],revisions));
 assert.throws(()=>matrix(['medium'],['base']));
 assert.throws(()=>matrix(['unknown'],revisions));
});
test('resume restores rows after an interrupted index write and compares both builds',async t=>{
 const {dir,checkpoint,reopen}=await fixture(t);
 const [first,second,paired]=checkpoint.pending;
 await checkpoint.save(first,...sample(first));
 const index=join(dir,'results.json');
 const previous=await readFile(index);
 await checkpoint.save(second,...sample(second));
 await writeFile(index,previous);
 await assert.rejects(reopen({resume:false}),/Existing evidence/);
 await assert.rejects(reopen({revisions:['other','candidate']}),/revision mismatch/);
 const restored=await reopen();
 assert.ok(restored.stale);
 assert.deepEqual(restored.pending,checkpoint.pending);
 assert.deepEqual(await readFile(index),previous);
 const [record,trace]=sample(paired);
 record.initial.env.light='sunset';
 await assert.rejects(restored.save(paired,record,trace),/environment changed/);
 await assert.rejects(restored.save(first,...sample(first)),/Already completed/);
 for(const task of restored.pending)await restored.save(task,...sample(task));
 const complete=await reopen();
 assert.equal(complete.pending.length,0);
 assert.equal(complete.results().length,24);
 assert.deepEqual(JSON.parse(await readFile(index)),complete.results());
 assert.match(report(complete.results(),[]),/Low \| Surf \| Storm \| 10.0/);
});
test('invalid samples and malformed traces cannot publish completed evidence',async t=>{
 const {dir,checkpoint,reopen}=await fixture(t);
 const task=checkpoint.pending[0],file=join(dir,trialId(task)+'.json');
 const [record,trace]=sample(task);
 record.run.frames[1].foreground=false;
 await assert.rejects(checkpoint.save(task,record,trace),/sample/);
 await assert.rejects(checkpoint.save(task,sample(task)[0],Buffer.from('bad trace')));
 assert.deepEqual(await readdir(dir),['failed']);
 assert.equal((await readdir(join(dir,'failed'))).length,2);
 await writeFile(file+'.gz',trace);
 const resumed=await reopen();
 assert.equal(resumed.pending.length,24);
 await resumed.save(task,...sample(task));
 assert.doesNotMatch(report(resumed.results(),resumed.pending),/Low \| Forest/);
 await writeFile(file+'.gz','truncated');
 await assert.rejects(reopen());
});
test('missing trial evidence, duplicate indexes and unrelated presets fail closed',async t=>{
 const {dir,checkpoint,reopen}=await fixture(t);
 const task=checkpoint.pending[0];
 const row=await checkpoint.save(task,...sample(task));
 await assert.rejects(reopen({qualities:['high']}),/outside requested matrix/);
 await writeFile(join(dir,'results.json'),JSON.stringify([row,row]));
 await assert.rejects(reopen(),/duplicate/);
 await writeFile(join(dir,'results.json'),JSON.stringify([row,{...row,trial:3}]));
 await assert.rejects(reopen(),/Unmatched/);
});

test('planning an empty directory requires no browser and writes no evidence',async t=>{
 const {dir}=await fixture(t);
 const output=execFileSync(process.execPath,['tooling/landscape-cadence.mjs','--plan'],{
  encoding:'utf8',env:{PLANET_EVIDENCE:dir,PLANET_QUALITY:presets.join(','),
   PLANET_BASE_REVISION:'baseline',PLANET_REVISION:'candidate'},
 });
 const {completed,remaining,pending}=JSON.parse(output);
 assert.equal(completed,0);
 assert.equal(remaining,96);
 assert.deepEqual(pending,matrix(presets,revisions).map(trialId));
 assert.deepEqual(await readdir(dir),[]);
});
