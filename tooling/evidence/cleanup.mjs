import {randomUUID} from 'node:crypto';
import {createReadStream,lstatSync} from 'node:fs';
import {chmod,link,rename,unlink} from 'node:fs/promises';
import {digest,writeGzip} from './files.mjs';
import {allocated,checkFile,identity} from './inventory.mjs';

const compressible=/(?:^|[\\/])chrome-(?:flight|walk)-trace\.json$|\.rgba$/;

export async function planCleanup(files){
 const buckets=new Map(),duplicates=[],compress=[],conflicts=[];
 const seen=new Set();
 for(const f of files){
  if(f.protected||!f.selected)continue;
  const {s,path}=f;
  if(compressible.test(path)&&s.nlink===1){
   if(lstatSync(path+'.gz',{throwIfNoEntry:false}))conflicts.push(f.name);
   else compress.push(f);
   continue;
  }
  if(!path.endsWith('.png')||!s.size||seen.has(identity(s)))continue;
  // Never change permissions on a pre-existing, writable hard link.
  if(s.nlink>1&&(s.mode&0o222))continue;
  seen.add(identity(s));
  const key=[s.dev,s.size,s.uid,s.gid,s.mode&0o555].join(':');
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(f);
 }
 for(const group of buckets.values()){
  if(group.length<2)continue;
  const byHash=new Map();
  // Prefer an existing immutable group when a new capture matches it.
  for(const f of group.sort((a,b)=>b.s.nlink-a.s.nlink)){
   const hash=await digest(f.path);
   const canonical=byHash.get(hash);
   if(!canonical)byHash.set(hash,f);
   else if(f.s.nlink===1)duplicates.push({canonical,file:f});
  }
 }
 return {duplicates,compress,conflicts,
  duplicateBytes:duplicates.reduce((n,d)=>n+allocated(d.file.s),0),
  inputBytes:compress.reduce((n,f)=>n+allocated(f.s),0)};
}

async function share({canonical,file}){
 const source=checkFile(canonical);
 const temp=file.path+'.link-'+randomUUID();
 if(source.mode&0o222){
  if(source.nlink!==1)throw Error('Link count changed for '+canonical.name);
  await chmod(canonical.path,source.mode&0o555);
 }
 try{
  await link(canonical.path,temp);
  try{
   checkFile(canonical);
   if(checkFile(file).nlink!==1)throw Error('Link count changed for '+file.name);
   await rename(temp,file.path);
  }catch(error){
   await unlink(temp);
   throw error;
  }
 }catch(error){
  if(source.mode&0o222)await chmod(canonical.path,source.mode&0o777);
  throw error;
 }
}

export async function applyCleanup(plan){
 for(const pair of plan.duplicates)await share(pair);
 for(const file of plan.compress){
  checkFile(file);
  await writeGzip(file.path+'.gz',createReadStream(file.path),file.s.mode&0o777);
  checkFile(file);
  await unlink(file.path);
 }
}
