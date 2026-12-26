import {expect,it} from 'vitest';
import {LiveStudy,makeStudyPlan} from './liveStudy';
it('builds five practice trials and balanced randomized blocks',()=>{
  const plan=makeStudyPlan(42,0);expect(plan).toEqual(makeStudyPlan(42,0));expect(plan).toHaveLength(29);
  expect(plan.slice(0,5).every(t=>t.practice&&t.instruction==='recall')).toBe(true);
  for(let i=5;i<29;i+=4)expect(new Set(plan.slice(i,i+4).map(t=>t.instruction+t.difficulty)).size).toBe(4);
  expect(new Set(plan.map(t=>t.id)).size).toBe(29);
  for(let i=5;i<29;i+=4)expect(new Set(plan.slice(i,i+4).map(t=>t.prompt)).size).toBe(1);
  for(const t of plan)expect(new Set(t.scene.map(i=>i.cell)).size).toBe(t.scene.length);
});
it('rotates each scene family through all four condition cells across cohorts',()=>{
  const cells=[0,1,2,3].map(c=>makeStudyPlan(42,c).find(t=>t.family==='scene-00')!).map(t=>t.instruction+t.difficulty);
  expect(new Set(cells).size).toBe(4);
});
it('enforces state and bounded answer duration',()=>{
  const s=new LiveStudy();s.start(42,0,'pilot-1',{audio:true,camera:false},0);
  expect(()=>s.startAnswer(100)).toThrow();s.tick(5000);s.startAnswer(6000);
  for(let t=6000;t<36000;t+=100)s.add(t,{pitchHz:180});s.tick(40000);
  expect(s.phase).toBe('review');expect(s.pending?.durationMs).toBe(30000);
  expect(()=>s.accept({compliance:'followed',factualMatch:'matches',transcript:'',firstWordMs:40000},40001)).toThrow();
});
it('keeps labels and review text out of measured features and requires export consent',()=>{
  const s=new LiveStudy();s.start(42,0,'pilot-1',{audio:true,camera:false},0);s.tick(5000);s.startAnswer(6000);
  for(let t=6000;t<8000;t+=100)s.add(t,{pitchHz:180});s.finish(8000);
  s.accept({compliance:'followed',factualMatch:'matches',transcript:'Um I saw the blue circle.',firstWordMs:400},8001);
  expect(()=>s.export(false)).toThrow();const data=s.export(true);
  expect(data.features[0].features.filler_count).toBe(1);expect(JSON.stringify(data.features)).not.toMatch(/instruction|difficulty|transcript|Um I/);
  expect(data.assignments[0].instruction).toBe('recall');expect(JSON.stringify(data)).not.toContain('Um I');
  s.clear();expect(s.results).toEqual([]);expect(()=>s.export(true)).toThrow();
});
it('records where a transcript came from and exports series only when asked',()=>{
  const s=new LiveStudy();s.start(42,0,'pilot-1',{audio:true,camera:false},0);let now=5000;
  const run=(heard:string|null,typed:string)=>{s.tick(now);s.startAnswer(now);for(let t=0;t<2000;t+=100)s.add(now+t,{pitchHz:180.123456,levelDb:-20});s.finish(now+2000);
    if(heard!==null){s.setTranscript(s.index+1,{text:'wrong answer',words:[]});expect(s.automatic).toBeNull();s.setTranscript(s.index,{text:heard,words:[]});}
    s.accept({compliance:'followed',factualMatch:'matches',transcript:typed,firstWordMs:null},now+2000);now+=7000;};
  run('The cup.','The cup.');run('The cup.','The red cup.');run(null,'Typed.');run('Heard.','');
  const data=s.export(true);expect(data.assignments.map(a=>a.transcript_source)).toEqual(['automatic','automatic-edited','manual','none']);
  expect(JSON.stringify(data)).not.toMatch(/series|cup|Typed|Heard/);
  const row=s.export(true,true).features[0] as {series?:{step_ms:number;channels:Record<string,number[]>}};
  expect(row.series?.step_ms).toBe(100);expect(row.series?.channels.pitchHz).toHaveLength(20);expect(row.series?.channels.pitchHz[0]).toBe(180.12);
});
it('supports skips, a halfway break and completion without manufacturing measurements',()=>{
  const s=new LiveStudy();s.start(42,0,'pilot-1',{audio:true,camera:false},0);
  for(let i=0;i<17;i++)s.skip(i);expect(s.phase).toBe('break');s.resume(20);
  for(let i=17;i<29;i++)s.skip(i);expect(s.phase).toBe('complete');
  expect(s.results.every(r=>r.skipped&&Object.keys(r.channels).length===0)).toBe(true);
  expect(s.export(true).features[0].features.duration_ms).toBeNull();
});
