import { expect,it } from 'vitest';
import { LiveReference,REFERENCE_DURATION } from './liveReference';
it('computes an exact median from uniformly weighted slots',()=>{
  const r=new LiveReference();r.start(1000,{camera:false,audio:true});
  for(let i=0;i<150;i++)r.add(1000+i*100,{pitchHz:100+i,levelDb:-20});
  r.finish(15999);expect(r.phase).toBe('collecting');r.finish(16000);
  expect(r.phase).toBe('ready');
  expect(r.summaries.pitchHz).toEqual({median:174.5,valid:150,total:150,coverage:1});
  expect(r.summaries.leftEAR).toBeUndefined();
});
it('uses latest sample per slot and ignores out-of-order and boundary samples',()=>{
  const r=new LiveReference();r.start(1000,{camera:false,audio:true});
  for(let i=0;i<150;i++){
    r.add(1000+i*100,{pitchHz:100});r.add(1050+i*100,{pitchHz:200});r.add(1020+i*100,{pitchHz:300});
  }
  r.add(999,{pitchHz:999});r.add(16000,{pitchHz:999});r.finish(16000);
  expect(r.summaries.pitchHz?.median).toBe(200);
});
it('does not turn silence, missing slots or nonfinite values into a reference',()=>{
  const r=new LiveReference();r.start(0,{camera:false,audio:true});
  for(let i=0;i<150;i++)r.add(i*100,{pitchHz:null,levelDb:i<119 ? -20 : NaN});
  r.finish(REFERENCE_DURATION);
  expect(r.phase).toBe('unavailable');expect(r.summaries.pitchHz?.valid).toBe(0);
  expect(r.summaries.levelDb?.median).toBeNull();
});
it('accepts exactly 80 percent coverage and reports missing slots',()=>{
  const r=new LiveReference();r.start(0,{camera:true,audio:false});
  for(let i=0;i<120;i++)r.add(i*100,{leftEAR:.3,rightEAR:.3,mouthGap:.1});
  r.finish(REFERENCE_DURATION);
  expect(r.summaries.leftEAR).toEqual({median:.3,valid:120,total:150,coverage:.8});
});
it('later missing samples invalidate slots without affecting another modality',()=>{
  const r=new LiveReference();r.start(0,{camera:true,audio:true});
  for(let i=0;i<150;i++){
    r.add(i*100,{leftEAR:.3,pitchHz:180});r.add(i*100+50,{leftEAR:null});
  }
  r.finish(REFERENCE_DURATION);expect(r.summaries.leftEAR?.median).toBeNull();expect(r.summaries.pitchHz?.median).toBe(180);
});
it('clears reference information and rejects collection without devices',()=>{
  const r=new LiveReference();expect(()=>r.start(0,{camera:false,audio:false})).toThrow();
  r.start(0,{camera:true,audio:false});r.add(0,{leftEAR:.3});r.clear();r.finish(REFERENCE_DURATION);
  expect(r.phase).toBe('idle');expect(r.channels).toEqual([]);expect(r.summaries).toEqual({});
});
