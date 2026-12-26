import {describe,it,expect} from 'vitest';
import {TruthGame,BASELINE_COUNT,TEST_COUNT,scoreAnswers,chanceOfAtLeast,type Features} from './truthGame';
const devices={camera:false,audio:true};
const blank:Features={pauseShare:null,speechRate:null,browRaise:null,wristSpeed:null,onsetMs:null,durationMs:null,blinksPerMin:null,eyeOpenness:null,mouthMovement:null,pitchHz:null,levelDb:null};
const baseline=[800,1100,950,900,1250].map(onsetMs=>({...blank,onsetMs}));
/** Plays a full game; `lieHz` lets lies carry an artificial pitch signal. */
function play(seed:number,truthHz:number,lieHz:number){
  const g=new TruthGame();g.start(devices,seed);let now=1000,n=0;
  while(g.phase!=='complete'){
    const hz=(g.instruction==='lie'?lieHz:truthHz)+(n++%5)*3;
    g.answer(now,null);
    for(let t=0;t<3000;t+=100)g.add(now+t,{pitchHz:hz,levelDb:-20});
    g.finish(now+3000,null);g.review(true);now+=5000;
  }
  return g;
}
describe('truth game plan',()=>{
  it('starts with truthful baseline, then balances truth and lies without repeating prompts',()=>{
    for(let seed=0;seed<50;seed++){
      const g=new TruthGame();g.start(devices,seed);const plan=g.plan;
      expect(plan).toHaveLength(BASELINE_COUNT+TEST_COUNT);
      expect(plan.slice(0,BASELINE_COUNT).every(r=>r.baseline&&r.instruction==='truth')).toBe(true);
      expect(plan.slice(BASELINE_COUNT).filter(r=>r.instruction==='lie')).toHaveLength(TEST_COUNT/2);
      expect(new Set(plan.map(r=>r.prompt)).size).toBe(plan.length);
    }
  });
  it('is reproducible from its seed and varies between seeds',()=>{
    const plan=(seed:number)=>{const g=new TruthGame();g.start(devices,seed);return JSON.stringify(g.plan);};
    expect(plan(7)).toBe(plan(7));expect(plan(7)).not.toBe(plan(8));
  });
});
describe('difference score',()=>{
  it('uses robust distance from the baseline median',()=>{
    const [s]=scoreAnswers(baseline,[{...blank,onsetMs:1100}]);
    expect(s.score).toBeCloseTo(150/(1.4826*150));expect(s.top).toBe('onsetMs');
  });
  it('counts differences in either direction and caps extreme values',()=>{
    const [low,high,huge]=scoreAnswers(baseline,[{...blank,onsetMs:800},{...blank,onsetMs:1100},{...blank,onsetMs:90000}]);
    expect(low.score).toBeCloseTo(high.score!);expect(huge.score).toBe(5);
  });
  it('suppresses zero spread, too few baselines and missing values',()=>{
    expect(scoreAnswers(baseline.map(b=>({...b,onsetMs:900})),[{...blank,onsetMs:2000}])[0].score).toBeNull();
    expect(scoreAnswers(baseline.slice(0,3),[{...blank,onsetMs:2000}])[0].score).toBeNull();
    expect(scoreAnswers(baseline,[blank])[0].score).toBeNull();
  });
});
describe('chance comparison',()=>{
  it('matches exact counts for 14 balanced answers',()=>{
    expect(chanceOfAtLeast(14,14,7,7)).toBeCloseTo(1/3432);
    expect(chanceOfAtLeast(12,14,7,7)).toBeCloseTo(50/3432);
    expect(chanceOfAtLeast(10,14,7,7)).toBeCloseTo(491/3432);
    expect(chanceOfAtLeast(0,14,7,7)).toBeCloseTo(1);
  });
});
describe('truth game run',()=>{
  it('keeps the prompt hidden until answering and withholds guesses until the end',()=>{
    const g=new TruthGame();expect(()=>g.start({camera:false,audio:false},1)).toThrow();
    g.start(devices,1);expect(g.prompt).toBeNull();expect(g.reveal()).toBeNull();
    g.answer(0,null);expect(g.prompt).toBeTruthy();g.finish(2000,null);g.review(true);
    expect(g.prompt).toBeNull();expect(g.reveal()).toBeNull();
  });
  it('finds an artificial signal and guesses equal numbers of each',()=>{
    const r=play(3,150,260).reveal()!;
    expect(r.total).toBe(14);expect(r.correct).toBe(14);expect(r.expected).toBeCloseTo(.5);
    expect(r.rounds.filter(x=>x.guess==='lie')).toHaveLength(7);
  });
  it('does not beat chance on average when there is no signal',()=>{
    let correct=0;for(let seed=0;seed<200;seed++)correct+=play(seed,150,150).reveal()!.correct;
    expect(correct/(200*14)).toBeGreaterThan(.45);expect(correct/(200*14)).toBeLessThan(.55);
  });
  it('keeps pitch when speech is voiced for only part of the answer',()=>{
    const g=new TruthGame();g.start(devices,1);g.answer(0,null);
    for(let t=0;t<4000;t+=100)g.add(t,{pitchHz:t>=1000&&t<2500?180:null,levelDb:-20});
    g.finish(4000,null);
    expect(g.pending!.features.pitchHz).toBe(180);expect(g.pending!.features.onsetMs).toBe(1000);
  });
  it('reports blink rate only for long enough answers with a continuous counter',()=>{
    const rate=(ms:number,from:number|null,to:number|null)=>{
      const g=new TruthGame();g.start({camera:true,audio:false},1);g.answer(0,from);
      for(let t=0;t<ms;t+=100)g.add(t,{leftEAR:.3,rightEAR:.3,mouthGap:.1});
      g.finish(ms,to);return g.pending!.features.blinksPerMin;
    };
    expect(rate(6000,4,6)).toBeCloseTo(20);expect(rate(3000,4,6)).toBeNull();
    expect(rate(6000,null,2)).toBeNull();expect(rate(6000,4,1)).toBeNull();
  });
  it('excludes skipped and unfollowed answers and stops early without a baseline',()=>{
    const g=new TruthGame();g.start(devices,1);g.skip();g.skip();
    for(let i=0;i<3;i++){g.answer(i*5000,null);g.finish(i*5000+2000,null);g.review(true);}
    expect(g.phase).toBe('complete');expect(g.reveal()!.reason).toContain('baseline');expect(g.reveal()!.total).toBe(0);
    const h=play(2,150,260);h.results.slice(5,7).forEach(r=>{r.followed=false;});
    const r=h.reveal()!;expect(r.total).toBe(12);expect(r.rounds.filter(x=>x.guess===null)).toHaveLength(2);
  });
  it('uses speech timing and waits for transcripts before revealing',()=>{
    const g=new TruthGame();g.start(devices,1);g.answer(0,null);
    for(let i=0;i<200;i++)g.addLevel(i*30+.5,i>=30&&i<80||i>=100&&i<150?-25:-60);
    g.transcribing.add(0);g.finish(6000,null);
    expect(g.pending!.features).toMatchObject({onsetMs:900,pauseShare:600/3600,speechRate:null});
    g.review(true);g.setTranscript(0,{text:'Yes I have baked one',words:[]});
    expect(g.results[0].features!.speechRate).toBeCloseTo(100);
    g.setTranscript(0,{text:'late duplicate that must be ignored here',words:[]});expect(g.results[0].features!.speechRate).toBeCloseTo(100);
    const h=play(2,150,260);h.transcribing.add(18);expect(h.reveal()).toBeNull();h.setTranscript(18,null);expect(h.reveal()).not.toBeNull();
  });
  it('caps answers at the limit and clears everything',()=>{
    const g=new TruthGame();g.start(devices,1);g.answer(0,null);g.tick(40000,null);
    expect(g.phase).toBe('review');expect(g.pending!.features.durationMs).toBe(30000);
    g.clear();expect(g.phase).toBe('idle');expect(g.results).toEqual([]);expect(g.plan).toEqual([]);expect(g.pending).toBeNull();
  });
});
