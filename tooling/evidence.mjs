import {parseArgs} from 'node:util';
import {resolve} from 'node:path';
import {scan,summary,format,budget} from './evidence/inventory.mjs';
import {planCleanup,applyCleanup} from './evidence/cleanup.mjs';
import {archive,planArchive,restore} from './evidence/archive.mjs';

const root=resolve('evidence');
const [command,...args]=process.argv.slice(2);
const flag={type:'boolean'},value={type:'string'};
const changes={apply:flag,'dry-run':flag},scope={run:value};
const options={
 stats:{},cleanup:{...changes,...scope},
 archive:{...changes,...scope,to:value,'all-frames':flag},
 restore:{...changes,from:value,id:value},
};
if(!Object.hasOwn(options,command))throw Error('Expected stats, cleanup, archive or restore');
const {values}=parseArgs({args,options:options[command]});
if(values.apply&&values['dry-run'])throw Error('Choose --apply or --dry-run');
const {apply,run}=values;
const files=scan(root,run);
const before=summary(files);
if(command!=='stats'&&!apply)console.log('Dry run. No files will change.');
if(command==='stats'){
 const types=[...before.types].sort((a,b)=>b[1]-a[1]);
 for(const [type,size] of types)console.log(type.padEnd(10),format(size));
 console.log(before.paths+' paths, '+before.unique+' distinct files, '+before.protectedFiles+' protected paths');
}
if(command==='cleanup'){
 const plan=await planCleanup(files);
 console.log(plan.duplicates.length+' identical PNGs can share '+format(plan.duplicateBytes));
 console.log(plan.compress.length+' traces and RGBA buffers to compress ('+format(plan.inputBytes)+' before gzip)');
 for(const f of plan.conflicts)console.warn('Keeping both versions of '+f);
 if(apply)await applyCleanup(plan);
}
if(command==='archive'){
 const plan=planArchive(files,values['all-frames']);
 console.log(plan.frames.length+' numbered frames eligible, '+format(plan.bytes)+' reclaimable locally');
 if(apply&&plan.frames.length){
  const id=await archive(root,values.to,plan.frames);
  console.log('Archived frames and saved receipt .archives/aster-'+id+'.json');
 }
}
if(command==='restore'){
 const count=await restore(root,values.from,values.id,apply);
 console.log(count+(apply?' frames restored':' frames to restore'));
}
const after=apply?summary(scan(root)):before;
if(apply)console.log('Storage change '+format(before.bytes)+' → '+format(after.bytes));
console.log('Evidence uses '+format(after.bytes)+' of a '+format(budget)+' budget.');
if(after.bytes>budget)console.warn('Warning: '+format(after.bytes-budget)+' over budget. Review npm run evidence:archive.');
