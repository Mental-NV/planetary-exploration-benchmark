import {randomUUID} from 'node:crypto';
import {constants,lstatSync} from 'node:fs';
import {copyFile,mkdir,open,readFile,realpath,unlink,writeFile} from 'node:fs/promises';
import {basename,dirname,isAbsolute,join,relative,sep} from 'node:path';
import {digest} from './files.mjs';
import {allocated,checkFile,identity} from './inventory.mjs';

const frame=/^\d+\.png$/;
const stat=path=>lstatSync(path,{throwIfNoEntry:false});

function frameParts(name){
 const parts=name.split('/');
 if(parts.length<2||!frame.test(parts.at(-1))||
    parts.some(p=>!p||p.startsWith('.')||/[\\:]/.test(p)))throw Error('Invalid archive entry');
 return parts;
}

export function planArchive(files,allFrames=false){
 const frames=[],links=new Map();
 let bytes=0;
 for(const f of files){
  if(f.protected||!f.selected||!f.name.includes(sep)||!frame.test(basename(f.path)))continue;
  const video=stat(dirname(f.path)+'.mp4');
  if(!allFrames&&(!video?.isFile()||!video.size))continue;
  frames.push(f);
  // A numbered frame can also be linked to a retained still.
  const key=identity(f.s),count=(links.get(key)??0)+1;
  links.set(key,count);
  if(count===f.s.nlink)bytes+=allocated(f.s);
 }
 return {frames,bytes};
}

async function archiveDir(root,path){
 if(!path||!stat(path)?.isDirectory())throw Error('Specify an existing archive directory outside evidence');
 const dir=await realpath(path);
 const local=stat(root)?await realpath(root):join(await realpath(dirname(root)),basename(root));
 const rel=relative(local,dir);
 if(!isAbsolute(rel)&&rel.split(sep)[0]!=='..')throw Error('Archive must be outside evidence');
 return dir;
}

async function verify(path,hash){
 if(!stat(path)?.isFile()||await digest(path)!==hash)throw Error('Archive verification failed for '+path);
}

async function copyVerified(from,to,hash){
 if(!stat(to)){
  await copyFile(from,to,constants.COPYFILE_EXCL);
  const handle=await open(to,'r');
  try{await handle.sync()}finally{await handle.close()}
 }
 await verify(to,hash);
}

export async function archive(root,to,frames){
 const dir=await archiveDir(root,to);
 const entries=[],stored=new Set();
 for(const f of frames){
  checkFile(f);
  const name=f.name.split(sep).join('/');
  frameParts(name);
  const hash=await digest(f.path);
  if(!stored.has(hash)){
   await copyVerified(f.path,join(dir,hash+'.png'),hash);
   stored.add(hash);
  }
  entries.push({name,hash});
 }
 // Write both receipts before removing any local frame. A partial removal
 // remains recoverable using the same manifest.
 const id=randomUUID(),filename='aster-'+id+'.json';
 const manifest=JSON.stringify({version:1,entries},null,2)+'\n';
 const receipts=join(root,'.archives');
 if(!stat(receipts))await mkdir(receipts);
 if(!stat(receipts).isDirectory())throw Error('Invalid archive receipt directory');
 for(const path of [join(dir,filename),join(receipts,filename)]){
  await writeFile(path,manifest,{flag:'wx',flush:true});
  if(await readFile(path,'utf8')!==manifest)throw Error('Manifest verification failed for '+path);
 }
 for(const f of frames){
  checkFile(f);
  await unlink(f.path);
 }
 return id;
}

export async function restore(root,from,id,apply=false){
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Specify an archive ID with --id');
 const dir=await archiveDir(root,from);
 const filename='aster-'+id+'.json';
 const source=await readFile(join(dir,filename),'utf8');
 const receipt=join(root,'.archives',filename);
 if(stat(receipt)&&source!==await readFile(receipt,'utf8'))throw Error('Archive manifest differs from local receipt');
 const {version,entries}=JSON.parse(source);
 if(version!==1||!Array.isArray(entries))throw Error('Invalid archive manifest');
 const verified=new Set();
 let missing=0;
 for(const {name,hash} of entries){
  const parts=frameParts(name);
  if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid archive digest');
  const object=join(dir,hash+'.png');
  if(!verified.has(hash)){
   await verify(object,hash);
   verified.add(hash);
  }
  let parent=root;
  if(apply&&!stat(parent))await mkdir(parent);
  for(const part of parts.slice(0,-1)){
   parent=join(parent,part);
   if(!stat(parent)&&apply)await mkdir(parent);
   if(stat(parent)&&!stat(parent).isDirectory())throw Error('Unsafe restore path '+name);
  }
  const target=join(root,...parts);
  if(stat(target))await verify(target,hash);
  else{
   missing++;
   if(apply)await copyVerified(object,target,hash);
  }
 }
 return missing;
}
