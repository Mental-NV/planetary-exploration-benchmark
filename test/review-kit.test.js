import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPair,score} from '../tooling/review-kit.mjs';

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
 const key={id:'a',choices:{pair:['Left','Right','Unchanged','Inconclusive'],water:['River','Lake','Unsure']},
  items:[...['Left','Right','Left','Right'].map(answer=>({type:'pair',answer})),{type:'water',answer:'River'}]};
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
