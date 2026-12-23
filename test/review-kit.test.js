import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPair,checkPaths,score} from '../tooling/review-kit.mjs';

const gallery=()=>({
 config:{seed:'Aster',dpr:1},errors:[],
 views:[{name:'forest',pose:{site:'Temperate forest'},env:{seconds:35,exposure:1},view:{lens:.7},
  stats:{quality:'high',resolution:[1920,1080],worldVersion:'A'}}]
});
test('blind comparisons require the same world, buffer, camera and environment',()=>{
 assert.deepEqual(checkPair(gallery(),gallery()),['forest']);
 for(const change of [g=>g.config.seed='Night',g=>g.views[0].view.lens=.5,
  g=>g.views[0].stats.worldVersion='B',g=>g.views[0].env.seconds=40,
  g=>g.views[0].stats.resolution[0]=960,g=>g.views[0].env.exposure=.5,
  g=>g.config.browser='other',g=>g.views[0].stats.hdr=false]){
  const other=gallery();change(other);
  assert.throws(()=>checkPair(gallery(),other));
 }
});
test('comparison ratings follow the hidden build order and keep uncertain observations',()=>{
 const paired=['Left','Right','Unchanged','Inconclusive'];
 const key={id:'a',choices:{pair:paired,flight:paired,water:['River','Lake','Unsure']},
  items:[...['Left','Right','Left','Right'].map((answer,i)=>({type:i%2?'flight':'pair',answer})),{type:'water',answer:'River'}]};
 const review={id:'a',reviewer:'test',role:'self',answers:['Left','Left','Unchanged','Inconclusive','Unsure']
  .map(choice=>({choice,cues:'fixture'}))};
 const {results}=score(key,review);
 assert.deepEqual(results.slice(0,4).map(r=>r.result),['better','worse','unchanged','inconclusive']);
 assert.equal(results[4].correct,false);
 assert.equal(results[4].choice,'Unsure');
 assert.throws(()=>score(key,{...review,id:'different'}));
 assert.throws(()=>score(key,{...review,answers:[]}));
 review.answers[0].cues=' ';
 assert.throws(()=>score(key,review));
});

test('paired flights match each frame, build, seed, clock and rendering settings',()=>{
 const names=['forest','shore','cloud','ridge'];
 const capture=revision=>({browser:'same',revision,errors:[],fps:24,routes:names.map(name=>({
  name,pose:{alt:18},seed:'Aster',...gallery().views[0].stats,
  frames:Array.from({length:96},(_,i)=>({
   view:{eye:[i,0,0],forward:[0,0,1],right:[1,0,0],up:[0,1,0],lens:.7},
   env:{seconds:35+i/24,exposure:1,weatherAmount:.38}
  }))
 }))});
 const compare=other=>checkPaths(capture('a'),other,{revision:'a',...gallery()},{revision:'b',...gallery()});
 assert.deepEqual(compare(capture('b')),names);
 for(const change of [m=>m.revision='a',m=>m.browser='other',m=>m.fps=25,m=>m.errors.push('shader'),
  m=>m.routes.pop(),m=>m.routes[2].seed='Night',m=>m.routes[1].frames.pop(),
  m=>m.routes[2].frames[63].view.eye[0]++,m=>m.routes[3].frames[0].env.seconds++,
  m=>m.routes[1].frames[47].env.weatherAmount=1,m=>m.routes[0].worldVersion='B']){
  const other=capture('b');change(other);
  assert.throws(()=>compare(other));
 }
});
