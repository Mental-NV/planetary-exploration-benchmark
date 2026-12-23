import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile,rm,stat,symlink,readdir} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {scan,summary} from '../tooling/evidence/inventory.mjs';
import {planCleanup,applyCleanup} from '../tooling/evidence/cleanup.mjs';
import {planArchive,archive,restore} from '../tooling/evidence/archive.mjs';
import {readEvidence,captureCompressed,saveChromeTrace} from '../tooling/evidence/files.mjs';

async function fixture(t){
 const base=await mkdtemp(join(tmpdir(),'aster-evidence-'));
 t.after(()=>rm(base,{force:true,recursive:true}));
 const root=join(base,'evidence'),dir=join(base,'backup');
 await mkdir(root);
 await mkdir(dir);
 const path=name=>join(root,name);
 async function put(name,data='sample'){
  await mkdir(dirname(path(name)),{recursive:true});
  await writeFile(path(name),data);
  return path(name);
 }
 const cli=(...args)=>execFileSync(process.execPath,[resolve('tooling/evidence.mjs'),...args],{cwd:base,encoding:'utf8',stdio:'pipe'});
 return {root,dir,path,put,cli};
}

test('cleanup defaults to dry run and shares only equal immutable PNGs',async t=>{
 const {root,put,cli}=await fixture(t);
 const a=await put('old/1.png'),b=await put('new/1.png'),c=await put('new/2.png','second');
 const before=summary(scan(root));
 assert.match(cli('stats'),/15.00 GiB/);
 assert.match(cli('cleanup'),/1 identical PNG/);
 assert.throws(()=>cli('cleanup','--dry-run','--apply'));
 assert.throws(()=>cli('cleanup','--run','','--apply'));
 assert.notEqual((await stat(a)).ino,(await stat(b)).ino);
 cli('cleanup','--apply');
 assert.equal((await stat(a)).ino,(await stat(b)).ino);
 assert.notEqual((await stat(a)).ino,(await stat(c)).ino);
 assert.equal((await stat(a)).mode&0o222,0);
 assert.equal(summary(scan(root)).unique,before.unique-1);
 assert.equal((await planCleanup(scan(root))).duplicates.length,0);
 await put('late/3.png');
 await applyCleanup(await planCleanup(scan(root)));
 assert.equal((await stat(a)).nlink,3);
});

test('scans protect checkpoints, reviews, failed and marked runs, and skip symlinks',async t=>{
 const {root,put,dir,path}=await fixture(t);
 for(const folder of ['trials.6z6jOY','run/kit','review.one','results.run','work/failed','active','marked','matrix']){
  await put(folder+'/x.rgba');
  await put(folder+'/shot.png');
 }
 await put('marked/.keep');
 await put('matrix/low-0-1-0-canopy.json.gz');
 await put('safe/summary.json');
 await put('safe/shot.png');
 await put('safe/new.rgba');
 await put('other/new.rgba');
 await writeFile(join(dir,'outside.rgba'),'secret');
 await symlink(dir,path('outside'));
 await symlink(join(dir,'outside.rgba'),path('linked.rgba'));
 const plan=await planCleanup(scan(root,'safe'));
 assert.deepEqual(plan.compress.map(f=>f.name),['safe/new.rgba']);
 assert.deepEqual((await planCleanup(scan(root))).duplicates,[]);
 assert.equal((await planCleanup(scan(root))).compress.length,2);
 assert.throws(()=>scan(path('outside')),/real evidence directory/);
});

test('old traces and raw buffers compress losslessly and existing outputs are protected',async t=>{
 const {root,put}=await fixture(t);
 const bytes=Buffer.alloc(50000,126);
 const raw=await put('legacy/view.rgba',bytes);
 const trace=await put('legacy/chrome-flight-trace.json','{"example":true}');
 const conflict=await put('legacy/chrome-walk-trace.json');
 await put('legacy/chrome-walk-trace.json.gz','existing');
 assert.deepEqual(await readEvidence(raw),bytes);
 const plan=await planCleanup(scan(root));
 assert.equal(plan.compress.length,2);
 assert.equal(plan.conflicts.length,1);
 await applyCleanup(plan);
 await assert.rejects(readFile(raw),{code:'ENOENT'});
 assert.deepEqual(await readEvidence(raw),bytes);
 assert.deepEqual(await readEvidence(raw+'.gz'),bytes);
 assert.deepEqual(JSON.parse(await readEvidence(trace)),{example:true});
 assert.equal(await readFile(conflict,'utf8'),'sample');
 assert.equal(await readFile(conflict+'.gz','utf8'),'existing');
 assert.equal((await planCleanup(scan(root))).compress.length,0);
});

test('changes between planning and cleanup never replace a new capture',async t=>{
 const {root,put}=await fixture(t);
 await put('one/a.png');
 await put('two/b.png');
 const plan=await planCleanup(scan(root));
 await writeFile(plan.duplicates[0].file.path,'new capture');
 await assert.rejects(applyCleanup(plan),/changed/);
 assert.equal(await readFile(plan.duplicates[0].file.path,'utf8'),'new capture');
});

test('new captures stream gzip after tracing and close CDP handles even on failure',async t=>{
 const {root,path}=await fixture(t);
 const file=path('chrome-flight-trace.json');
 const chunks=[{data:'{"n":'},{data:Buffer.from('2}').toString('base64'),base64Encoded:true,eof:true}];
 let closed=0;
 const cdp={async send(method,{handle}){
  assert.equal(handle,'s');
  if(method==='IO.close')closed++;
  else if(!chunks.length)throw Error('interrupted');
  else return chunks.shift();
 }};
 await saveChromeTrace(cdp,'s',file);
 assert.equal(closed,1);
 assert.deepEqual(JSON.parse(await readEvidence(file)),{n:2});
 await assert.rejects(saveChromeTrace(cdp,'s',file),/fresh/);
 await assert.rejects(saveChromeTrace(cdp,'s',path('another.json')),/interrupted/);
 assert.equal(closed,3);
 assert.deepEqual(await readdir(root),['chrome-flight-trace.json.gz']);
 await captureCompressed(path('test.rgba'),[Buffer.from('rgba')]);
 assert.equal((await readEvidence(path('test.rgba'))).toString(),'rgba');
});

test('archive counts retained hard links, verifies copies and restores original paths',async t=>{
 const {root,dir,put,path,cli}=await fixture(t);
 await put('walk/clip/0.png');
 await put('walk/clip/1.png');
 await put('walk/clip.png');
 await put('walk/clip.mp4');
 await put('walk/unpaired/0.png','unpaired');
 await put('walk/failed/0.png');
 await applyCleanup(await planCleanup(scan(root)));
 const plan=planArchive(scan(root));
 assert.equal(plan.frames.length,2);
 assert.equal(plan.bytes,0);
 assert.equal(planArchive(scan(root),true).frames.length,3);
 assert.match(cli('archive'),/2 numbered frames/);
 await assert.rejects(archive(root,root,plan.frames),/outside/);
 await assert.rejects(archive(root,undefined,plan.frames),/Specify/);
 const id=await archive(root,dir,plan.frames);
 assert.deepEqual(await readdir(path('walk/clip')),[]);
 assert.equal((await readdir(dir)).filter(f=>f.endsWith('.png')).length,1);
 assert.equal(await readFile(path('walk/clip.png'),'utf8'),'sample');
 assert.equal(await restore(root,dir,id),2);
 assert.deepEqual(await readdir(path('walk/clip')),[]);
 assert.equal(await restore(root,dir,id,true),2);
 assert.equal(await restore(root,dir,id,true),0);
 await rm(path('walk/clip/1.png'));
 await writeFile(path('walk/clip/1.png'),'new capture');
 await assert.rejects(restore(root,dir,id,true),/verification/);
 assert.equal(await readFile(path('walk/clip/1.png'),'utf8'),'new capture');
});

test('archive rejects mismatched stored bytes before removing originals',async t=>{
 const {root,dir,put}=await fixture(t);
 const file=await put('walk/clip/0.png');
 const {frames}=planArchive(scan(root),true);
 const id=await archive(root,dir,frames);
 await restore(root,dir,id,true);
 const object=(await readdir(dir)).find(f=>f.endsWith('.png'));
 await writeFile(join(dir,object),'corrupt');
 await assert.rejects(archive(root,dir,planArchive(scan(root),true).frames),/verification/);
 assert.equal(await readFile(file,'utf8'),'sample');
});

test('restore rejects traversal and symlink destinations',async t=>{
 const {root,path,dir,put}=await fixture(t);
 const id=randomUUID();
 const manifest=join(dir,'aster-'+id+'.json');
 const entry={name:'../out/0.png',hash:'a'.repeat(64)};
 await writeFile(manifest,JSON.stringify({version:1,entries:[entry]}));
 await assert.rejects(restore(root,dir,id,true),/Invalid archive entry/);
 await put('flight/movie/0.png');
 const receipt=await archive(root,dir,planArchive(scan(root),true).frames);
 await rm(path('flight/movie'),{recursive:true});
 await symlink(dir,path('flight/movie'));
 await assert.rejects(restore(root,dir,receipt,true),/Unsafe restore path/);
});

test('a fresh checkout can preview and recover from the external manifest alone',async t=>{
 const {root,dir,put}=await fixture(t);
 await put('run/frames/12.png');
 const id=await archive(root,dir,planArchive(scan(root),true).frames);
 const empty=join(dirname(root),'fresh');
 assert.equal(await restore(empty,dir,id),1);
 await assert.rejects(stat(empty),{code:'ENOENT'});
 assert.equal(await restore(empty,dir,id,true),1);
 assert.equal(await readFile(join(empty,'run/frames/12.png'),'utf8'),'sample');
});
