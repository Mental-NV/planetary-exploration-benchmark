import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {shaderSources} from '../src/shaders.js';

test('orbit and ground resolve the same drainage and water code before compilation',async()=>{
 const {fragment,groundSource,complete}=await shaderSources(url=>readFile(url,'utf8'));
 for(const source of [fragment,groundSource]){
  assert.equal(source.match(/vec3 drainage\(/g)?.length,1);
  assert.equal(source.match(/vec3 waterAlbedo\(/g)?.length,1);
 }
 for(const fn of ['outletLine','terrainNoise','bankStones','leafLayer']){
  assert.ok(groundSource.includes(fn+'('),fn);
  assert.ok(!fragment.includes(fn+'('),fn);
 }
 // These hooks are filled by the renderer at link time.
 const hooks=s=>[...s.matchAll(/#include <([^>]+)>/g)].map(m=>m[1]);
 assert.deepEqual(hooks(complete(fragment)),[]);
 assert.deepEqual(hooks(complete(groundSource)),['prop-shadow','ridge-shadow','cloud-shadow']);
});
