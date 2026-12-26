import {expect,it} from 'vitest';
import {TrialSignals,analyzeTranscript,selectedChannels} from './trialSignals';
it('summarizes bounded slots with coverage and no bridged pitch onset',()=>{
  const s=new TrialSignals(1000,['pitchHz','leftEAR']);
  for(let i=0;i<20;i++)s.add(1000+i*100,{pitchHz:180,leftEAR:i<16?.3:null});
  const r=s.finish(3000);expect(r.durationMs).toBe(2000);expect(r.firstPeriodicMs).toBe(0);
  expect(r.channels.leftEAR).toEqual({median:.3,iqr:0,coverage:.8,valid:16,total:20});
});
it('does not count isolated periodic samples as first speech',()=>{
  const s=new TrialSignals(0,['pitchHz']);s.add(100,{pitchHz:180});s.add(500,{pitchHz:180});s.add(550,{pitchHz:null});
  expect(s.finish(1000).firstPeriodicMs).toBeNull();
});
it('ignores duplicates and caps answers at thirty seconds',()=>{
  const s=new TrialSignals(0,['pitchHz']);for(let i=0;i<300;i++){s.add(i*100,{pitchHz:180});s.add(i*100,{pitchHz:999});}
  s.add(30000,{pitchHz:999});const r=s.finish(60000);expect(r.durationMs).toBe(30000);expect(r.channels.pitchHz?.valid).toBe(300);expect(r.channels.pitchHz?.median).toBe(180);
});
it('suppresses short and low-coverage summaries',()=>{
  const s=new TrialSignals(0,['pitchHz']);s.add(0,{pitchHz:180});expect(s.finish(500).channels.pitchHz?.median).toBeNull();
  expect(selectedChannels({camera:false,audio:true})).toEqual(['pitchHz','levelDb','jitter','shimmer']);
});
it('accepts voice channels by voiced samples but other channels by coverage',()=>{
  const s=new TrialSignals(0,['pitchHz','levelDb']);for(let i=0;i<40;i++)s.add(i*100,{pitchHz:i>=20&&i<30?180:null,levelDb:i<20?-20:null});
  const r=s.finish(4000);expect(r.channels.pitchHz?.median).toBe(180);expect(r.channels.pitchHz?.coverage).toBe(.25);expect(r.channels.levelDb?.median).toBeNull();
});
it('times speech from 30 ms levels and keeps gaps in the exported series',()=>{
  const s=new TrialSignals(1000,['levelDb']);for(let i=0;i<100;i++)s.addLevel(1000+i*30+.5,i>=20&&i<80?-25:-60);
  s.addLevel(500,-10);s.add(1000,{levelDb:-20});s.add(1200,{levelDb:-22});
  const r=s.finish(4000);expect(r.speech).toMatchObject({onsetMs:600,endMs:2400,pauseCount:0});expect(r.series.levelDb?.slice(0,4)).toEqual([-20,null,-22,null]);
  expect(new TrialSignals(0,['levelDb']).finish(1000).speech).toBeNull();
});
it('counts reviewed English fillers without treating like as a filler',()=>{
  const text='Um, I like music. I I, uh, like this song.';const r=analyzeTranscript(text,10000);
  expect(r.fillers.map(f=>text.slice(f.start,f.end))).toEqual(['Um','uh']);expect(r.repetitions).toBe(1);expect(r.wordsPerMinute).toBe(60);
});
it('preserves hostile text as data and suppresses tiny speech rates',()=>{
  expect(analyzeTranscript('<script>alert(1)</script>',1000).wordsPerMinute).toBeNull();
  expect(analyzeTranscript('',10000).words).toBe(0);expect(()=>analyzeTranscript('a'.repeat(2001),10000)).toThrow();
});
