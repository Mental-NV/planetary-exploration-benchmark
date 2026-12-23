import {readFile} from 'node:fs/promises';
import {analyzePresentationTrace} from './presentation-feedback.mjs';
const path=process.argv[2];
if(!path)throw Error('Usage: node tooling/presentation-feedback-cli.mjs chrome-flight-trace.json');
const trace=JSON.parse(await readFile(path,'utf8'));
const result=analyzePresentationTrace(trace);
console.log(JSON.stringify({
 metric:'Chromium compositor feedback',
 displayedFPS:'Unverified',
 phases:analyzePresentationTrace(trace,true),
 ...result
},null,2));
if([result.descent,result.ascent].some(w=>w.distinctBeginFrames===0))process.exitCode=1;
