import {lstatSync,readdirSync} from 'node:fs';
import {basename,extname,join,relative,sep} from 'node:path';

export const GiB=1024**3;
export const budget=15*GiB;
export const allocated=s=>s.blocks===undefined?s.size:s.blocks*512;
export const identity=s=>s.dev+':'+s.ino;
export const format=bytes=>(bytes/GiB).toFixed(2)+' GiB';

const reserved=/^(?:active|checkpoints?|review|kit|results)(?:$|[-_.])|(?:^|[-_.])(?:failed|failures?)(?:$|[-_.])/i;
const trial=/^(low|medium|high|ultra)-[01]-[123]-[01]-(canopy|breakers)\.json(?:\.gz)?$/;

export function protectedDirectory(name,names){
 return name.startsWith('.')||name==='trials.6z6jOY'||reserved.test(name)||
  names.some(f=>f==='.keep'||f==='.active'||trial.test(f));
}

export function scan(root,run){
 if(run!==undefined&&(!run||run==='.'||run==='..'||run.includes(sep)))
  throw Error('Expected one top-level run name');
 const files=[];
 function walk(dir,protectedParent=false){
  const entries=readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));
  const protect=protectedParent||protectedDirectory(dir===root?'':basename(dir),entries.map(e=>e.name));
  for(const entry of entries){
   const path=join(dir,entry.name);
   if(entry.isDirectory())walk(path,protect);
   else if(entry.isFile()){
    const s=lstatSync(path);
    if(!s.isFile())continue;
    const name=relative(root,path);
    files.push({path,name,s,protected:protect||entry.name.startsWith('.'),
     selected:!run||name.split(sep)[0]===run});
   }
  }
 }
 const dir=lstatSync(root,{throwIfNoEntry:false});
 if(dir&&!dir.isDirectory())throw Error('Expected a real evidence directory at '+root);
 if(dir)walk(root);
 if(run&&!files.some(f=>f.selected))throw Error('Unknown evidence run '+run);
 return files;
}

export function summary(files){
 const seen=new Set(),types=new Map();
 let bytes=0,protectedFiles=0;
 for(const f of files){
  if(f.protected)protectedFiles++;
  const key=identity(f.s);
  if(seen.has(key))continue;
  seen.add(key);
  const size=allocated(f.s),type=extname(f.name)||'(other)';
  types.set(type,(types.get(type)??0)+size);
  bytes+=size;
 }
 return {bytes,paths:files.length,unique:seen.size,protectedFiles,types};
}

// Skip a capture that has been replaced since the plan was made.
export function checkFile(file){
 const now=lstatSync(file.path);
 if(!now.isFile()||identity(now)!==identity(file.s)||now.size!==file.s.size||now.mtimeMs!==file.s.mtimeMs)
  throw Error('Evidence changed during operation: '+file.name);
 return now;
}
