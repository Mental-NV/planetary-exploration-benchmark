import {readFile} from 'node:fs/promises';
import {analyzePresentationTrace} from './presentation-feedback.mjs';
const path=process.argv[2];
if(!path)throw Error('Usage: node tooling/presentation-feedback-cli.mjs chrome-flight-trace.json');
const result=analyzePresentationTrace(JSON.parse(await readFile(path,'utf8')));
console.log(JSON.stringify({
 metric:'Chromium compositor feedback, not displayed FPS',
 ...result
},null,2));
if([result.descent,result.ascent].some(w=>w.distinctBeginFrames===0))process.exitCode=1;
