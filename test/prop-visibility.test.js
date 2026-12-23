import assert from 'node:assert/strict';
import test from 'node:test';
import {makeVisibleStream} from '../src/prop-visibility.js';

const eye=[0,0,0],front=[0,1,0],right=[1,0,0],up=[0,0,1];
function range(roots,detail=1){
 const item={packed:new Float32Array(roots.flat()),detail,
  groups:[{center:[0,0,0],radius:500,offset:0,count:roots.length}]};
 return {item,range:100,branchRange:25,count:roots.length};
}

test('one visible stream retains intersecting silhouettes and includes only close detail',()=>{
 const a=[0,10,0,1,0,.1,0],b=[12,10,0,2,0,.2,0],c=[1,60,1,3,1,.04,0];
 const forest=range([a,[16,10,0,1,0,.1,0],[0,-4,0,1,0,.1,0],b,c,
  [0,1,40,1,0,.1,0],[0,102,0,1,0,.2,0],[1,1,1,1,0,.34,0]]);
 const cover=range([b],0),stream=makeVisibleStream();
 const {data,batches}=stream.collect([forest,cover],eye,front,right,up,1,1,.2,0);
 assert.deepEqual(data,new Float32Array([...a,...b,...c,...a,...b,...b]));
 assert.deepEqual(batches.map(({start,length,extra})=>[start,length,extra]),[[0,3,2],[5,1,0]]);
 stream.clear();
 assert.equal(stream.collect([],eye,front,right,up,1,1,1,0).data.length,0);
});

test('root morphs and preset boundaries are respected even when the group crosses the lens',()=>{
 const root=[0,10,10,.5,0,.25,2],site=range([root,[0,1,0,1,0,.9,0]]),stream=makeVisibleStream();
 site.count=site.item.groups[0].count=1;
 site.item.groups.push({offset:1,count:1,center:[0,0,0],radius:3});
 const visible=weight=>stream.collect([site],eye,front,right,up,1,1,1,weight);
 assert.equal(visible(1).data.length,0);
 assert.deepEqual(visible(0).data,new Float32Array([...root,...root]));
 assert.equal(stream.collect([site],eye,front,right,up,1,2,1,0).data.length,0);
});
