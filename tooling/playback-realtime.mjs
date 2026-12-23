// Replay uncut canvas recordings in a browser at their original speed.
// Playback callbacks describe the recording, never the demo's display FPS.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/playback';
const paths=process.argv.slice(2);
assert.ok(paths.length,'Pass one or more WebM paths');
await mkdir(dir,{recursive:true});
const browser=await launchBrowser();
try{
 for(const [index,path] of paths.entries()){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  await page.setContent('<body style="margin:0"><input type="file" hidden><video muted></video>');
  await page.setInputFiles('input',path);
  const result=await page.evaluate(async()=>{
   const video=document.querySelector('video'),frames=[],events=[];
   for(const name of ['playing','waiting','stalled','seeking','ratechange','ended']){
    video.addEventListener(name,()=>events.push({name,time:video.currentTime,now:performance.now()}));
   }
   const done=new Promise((resolve,reject)=>{
    video.onended=resolve;
    video.onerror=()=>reject(Error(video.error.message));
   });
   const capture=(now,{mediaTime,presentedFrames})=>{
    frames.push({now,mediaTime,presentedFrames});
    if(!video.ended)video.requestVideoFrameCallback(capture);
   };
   video.requestVideoFrameCallback(capture);
   video.src=URL.createObjectURL(document.querySelector('input').files[0]);
   await video.play();
   const start=performance.now();
   await done;
   const elapsed=(performance.now()-start)/1000;
   const {totalVideoFrames,droppedVideoFrames}=video.getVideoPlaybackQuality();
   return {frames,events,summary:{elapsed,duration:video.currentTime,rate:video.playbackRate,
    size:[video.videoWidth,video.videoHeight],totalVideoFrames,droppedVideoFrames,
    callbacks:frames.length,interruptions:events.filter(e=>e.time>0&&['waiting','stalled','seeking','ratechange'].includes(e.name))}};
  });
  const {summary,frames}=result;
  await writeFile(join(dir,'realtime-'+index+'.json'),JSON.stringify({path,browser:browser.version(),...result}));
  console.log(path,JSON.stringify(summary));
  assert.equal(summary.rate,1);
  assert.ok(frames.length>1&&frames.every((f,i)=>!i||f.mediaTime>frames[i-1].mediaTime));
  assert.ok(frames[0].mediaTime<.25&&summary.duration-frames.at(-1).mediaTime<.25);
  assert.equal(summary.interruptions.length,0);
  assert.ok(Math.abs(summary.elapsed-summary.duration)<.5);
  await page.close();
 }
}finally{await browser.close();}
