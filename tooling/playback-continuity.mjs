// Scan every decoded frame of an uncut canvas recording. The peaks
// identify places to inspect. Fast flight and camera cuts can both
// produce large differences, so no change threshold declares a pass.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const dir=process.env.PLANET_EVIDENCE??'evidence/playback';
const paths=process.argv.slice(2);
assert.ok(paths.length,'Pass one or more WebM paths');
await mkdir(dir,{recursive:true});
for(const [index,path] of paths.entries()){
 const log=execFileSync('ffmpeg',['-v','error','-xerror','-i',path,'-an','-vf',
  'scale=320:180:flags=area,signalstats,metadata=print:file=-','-fps_mode','passthrough',
  '-enc_time_base','demux','-f','null','-'],
  {encoding:'utf8',maxBuffer:32*1024*1024});
 const frames=[];
 for(const line of log.split(/\r?\n/)){
  const start=/^frame:(\d+)\s+pts:\S+\s+pts_time:(\S+)/.exec(line);
  if(start){
   assert.equal(Number(start[1]),frames.length);
   const time=Number(start[2]),prev=frames.at(-1),gap=prev?Math.round((time-prev.time)*1000):0;
   assert.ok(Number.isFinite(time)&&(!prev||gap>0),'Non-increasing timestamp');
   frames.push({time,gap});
  }
  const stat=/^lavfi\.signalstats\.(YAVG|YDIF|YMIN|YMAX)=(\S+)/.exec(line);
  if(stat)frames.at(-1)[stat[1]]=Number(stat[2]);
 }
 assert.ok(frames.length>1&&frames.every(f=>[f.YAVG,f.YDIF,f.YMIN,f.YMAX].every(Number.isFinite)));
 const counts=frames.slice(1).sort((a,b)=>b.YDIF-a.YDIF),peaks=[];
 for(const f of counts){
  if(peaks.every(p=>Math.abs(p.time-f.time)>=1))peaks.push(f);
  if(peaks.length>=8)break;
 }
 const largest=(a,b)=>a.gap>b.gap?a:b;
 const summary={path,frames:frames.length,duration:frames.at(-1).time-frames[0].time,
  largestGap:frames.reduce(largest),p95:counts[Math.floor(counts.length*.05)].YDIF,
  flat:frames.filter(f=>f.YMAX===f.YMIN).length,peaks};
 await writeFile(join(dir,'playback-'+index+'.json'),JSON.stringify({summary,frames}));
 console.log(path,summary.frames,summary.duration,summary.largestGap.gap,summary.p95,summary.flat,
  peaks.map(p=>p.time+'s/'+p.YDIF.toFixed(2)).join(' '));
}
