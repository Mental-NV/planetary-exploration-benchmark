import {cloudLayers} from './cloud-shadow.js';

const libraries=['planet-noise','cloud-volume','planet-material','atmosphere'];
const parts=['outlet','ground-noise','bank-stones','ground-cover','drainage','water-material'];

async function fetchShader(url){
 const response=await fetch(url);
 if(!response.ok)throw Error('Missing shader: '+url.pathname);
 return response.text();
}

// Load in parallel. Each part replaces a whole include line, keeping the
// source and line numbers seen by the compiler stable across file splits.
export async function shaderSources(read=fetchShader){
 const names=['orbit','ground','scene-output',...libraries,...parts];
 const sources=Object.fromEntries(await Promise.all(names.map(async name=>
  [name,await read(new URL('./'+name+'.glsl',import.meta.url))])));
 for(const name of ['ground','planet-material']){
  sources[name]=sources[name].replace(/^#include <([\w-]+)>\r?\n/gm,
   (line,part)=>parts.includes(part)?sources[part]:line);
 }
 const expand=source=>libraries.reduce((text,name)=>text.replace('#include <'+name+'>',sources[name]),source);
 const complete=source=>source.replace('#include <scene-output>',sources['scene-output']).replace('#include <cloud-layers>',cloudLayers);
 return {expand,complete,fragment:expand(sources.orbit),groundSource:expand(sources.ground)};
}

export async function loadShaders(gl,{qa,query,hdr}){
 const {expand,complete,fragment,groundSource}=await shaderSources();
 const shader=(type,source)=>{
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
 };
 const program=(vertex,fragment)=>{
  fragment=complete(fragment);
  if(qa&&query.has('edges'))fragment=fragment.replace('#version 300 es','#version 300 es\n#define EDGE_MASK');
  if(hdr)fragment=fragment.replace('#version 300 es','#version 300 es\n#define LINEAR_HDR');
  const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
 };
 return {program,expand,fragment,groundSource};
}
