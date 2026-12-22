import {describe,it,expect} from 'vitest';
import {PersonalQuestions,PERSONAL_PROMPTS} from './personalQuestions';
const devices={camera:false,audio:true};
describe('personal question practice',()=>{
  it('requires devices and enforces answer then review',()=>{
    const q=new PersonalQuestions();
    expect(()=>q.start({camera:false,audio:false})).toThrow();
    expect(()=>q.answer(0)).toThrow();q.start(devices);
    expect(()=>q.review('truthful')).toThrow();q.answer(0);
    expect(()=>q.answer(1)).toThrow();q.finish(2000);q.review('truthful');
    expect(q.counts).toEqual({truthful:1,changed:0,unsure:0,skipped:0});
    expect(q.results[0].probability).toBeNull();expect(q.index).toBe(1);
  });
  it('summarizes input without generating a truth probability',()=>{
    const q=new PersonalQuestions();q.start(devices);q.answer(0);
    for(let t=0;t<2000;t+=50)q.add(t,{pitchHz:180,levelDb:-20});
    q.finish(2000);expect(q.pending?.channels.pitchHz?.median).toBe(180);
    q.review('changed');expect(q.counts.changed).toBe(1);expect(q.results[0].probability).toBeNull();
  });
  it('caps duration and never counts unreviewed answers',()=>{
    const q=new PersonalQuestions();q.start(devices);q.answer(0);q.tick(40000);
    expect(q.phase).toBe('review');expect(q.pending?.durationMs).toBe(30000);expect(q.results).toEqual([]);
    q.review('unsure');expect(q.counts.unsure).toBe(1);
  });
  it('skips without invented metrics and ends at the last question',()=>{
    expect(new Set(PERSONAL_PROMPTS).size).toBe(20);
    const q=new PersonalQuestions();q.start(devices);
    for(let i=0;i<20;i++)q.skip();
    expect(q.phase).toBe('complete');expect(q.counts.skipped).toBe(20);
    expect(q.results.every(r=>r.durationMs===null&&r.probability===null)).toBe(true);
    expect(()=>q.skip()).toThrow();
  });
  it('clear removes pending samples, results and late input',()=>{
    const q=new PersonalQuestions();q.start(devices);q.skip();q.answer(100);q.add(200,{pitchHz:180});q.clear();q.add(300,{pitchHz:190});q.tick(50000);
    expect(q.phase).toBe('idle');expect(q.results).toEqual([]);expect(q.pending).toBeNull();
    q.start(devices);q.answer(60000);q.finish(62000);expect(q.pending?.channels.pitchHz?.median).toBeNull();
  });
});
