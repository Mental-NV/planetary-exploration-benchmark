import {createHash,randomUUID} from 'node:crypto';
import {createReadStream,createWriteStream,existsSync} from 'node:fs';
import {link,readFile,unlink} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {promisify} from 'node:util';
import {createGunzip,createGzip,gunzip} from 'node:zlib';

const decompress=promisify(gunzip);

// An explicit .gz path and a historical uncompressed path are both valid.
export async function readEvidence(path){
 if(!path.endsWith('.gz')){
  try{return await readFile(path)}
  catch(e){if(e.code!=='ENOENT')throw e}
  path+='.gz';
 }
 return decompress(await readFile(path));
}

export async function digest(path,compressed=false){
 const hash=createHash('sha256');
 const streams=compressed?[createGunzip()]:[];
 await pipeline(createReadStream(path),...streams,async chunks=>{
  for await(const chunk of chunks)hash.update(chunk);
 });
 return hash.digest('hex');
}

// Publish only a complete, verified stream. Never replace another capture.
export async function writeGzip(output,source,mode=0o644){
 const temp=output+'.tmp-'+randomUUID();
 const hash=createHash('sha256');
 try{
  await pipeline(source,async function*(chunks){
   for await(const chunk of chunks){
    hash.update(chunk);
    yield chunk;
   }
  },createGzip({level:1}),createWriteStream(temp,{flags:'wx',mode,flush:true}));
  if(await digest(temp,true)!==hash.digest('hex'))throw Error('Gzip verification failed for '+output);
  await link(temp,output);
 }finally{
  await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e});
 }
}

export async function captureCompressed(path,source){
 if(existsSync(path)||existsSync(path+'.gz'))throw Error('Choose a fresh evidence directory for '+path);
 await writeGzip(path+'.gz',source);
}

// Compression starts after the measured phase and never buffers a full trace.
export async function saveChromeTrace(cdp,stream,path){
 async function* chunks(){
  while(true){
   const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream,size:1_048_576});
   yield Buffer.from(data,base64Encoded?'base64':'utf8');
   if(eof)break;
  }
 }
 try{await captureCompressed(path,chunks())}
 finally{await cdp.send('IO.close',{handle:stream})}
}
