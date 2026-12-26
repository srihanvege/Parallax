import {describe,it,expect} from 'vitest';
import {speechTiming,frameLevel,AnswerCapture,PcmBuffer,resample,FRAME_MS} from './speech';
const quiet=(ms:number)=>Array<number|null>(ms/FRAME_MS).fill(-60),loud=(ms:number)=>Array<number|null>(ms/FRAME_MS).fill(-25);
describe('speech timing',()=>{
  it('times onset, internal pauses and end',()=>{
    const t=speechTiming([...quiet(900),...loud(1500),...quiet(600),...loud(900),...quiet(300)])!;
    expect(t).toMatchObject({onsetMs:900,endMs:3900,speakingMs:2400,pauseCount:1,pauseMs:600,longestPauseMs:600,startedEarly:false});
  });
  it('ignores clicks and does not call short gaps pauses',()=>{
    const t=speechTiming([...quiet(300),...loud(60),...quiet(600),...loud(600),...quiet(240),...loud(600)])!;
    expect(t.onsetMs).toBe(960);expect(t.pauseCount).toBe(0);
  });
  it('flags sound already present and handles silence and steady loud sound',()=>{
    expect(speechTiming(loud(3000))).toMatchObject({onsetMs:0,startedEarly:true,speakingMs:3000});
    expect(speechTiming(quiet(3000))).toMatchObject({onsetMs:null,speakingMs:0,pauseCount:0});
  });
  it('treats hiss between phrases as a pause even after digital silence',()=>{
    const hiss=(ms:number)=>Array(ms/FRAME_MS).fill(-41),voice=(ms:number)=>Array(ms/FRAME_MS).fill(-11);
    expect(speechTiming([...Array(40).fill(-100),...voice(1500),...hiss(900),...voice(1500)])).toMatchObject({onsetMs:1200,pauseCount:1,pauseMs:900});
  });
  it('adapts to a noisy room',()=>{
    const noise=Array(40).fill(-42),t=speechTiming([...noise,...loud(1500)])!;
    expect(t.onsetMs).toBe(1200);
  });
  it('survives one lost frame but refuses large losses',()=>{
    const levels=[...quiet(600),...loud(900)];levels[30]=null;
    expect(speechTiming(levels)).toMatchObject({onsetMs:600,pauseCount:0});
    expect(speechTiming(levels.map((v,i)=>i%2?null:v))).toBeNull();expect(speechTiming([])).toBeNull();
  });
});
describe('answer audio',()=>{
  it('measures a sine wave level without its offset',()=>{
    expect(frameLevel(Float32Array.from({length:1440},(_,i)=>.5+.2*Math.sin(2*Math.PI*i/48)))).toBeCloseTo(20*Math.log10(.2/Math.SQRT2),1);
    expect(frameLevel(new Float32Array(100))).toBe(-100);
  });
  it('bounds memory, resamples and forgets',()=>{
    const b=new PcmBuffer(48000,1000);for(let i=0;i<100;i++)b.add(new Float32Array(1440).fill(.1));
    const out=b.take();expect(out).toHaveLength(16000);expect(out[500]).toBeCloseTo(.1);expect(b.take()).toHaveLength(0);
  });
  it('captures only during an answer and hands it over once',()=>{
    const c=new AnswerCapture(),f=()=>new Float32Array(480).fill(.1);
    expect(c.push(null,f(),16000,-60)).toBeNull();
    for(let i=0;i<20;i++)expect(c.push('game:0',f(),16000,-20)).toBeNull();
    const done=c.push(null,f(),16000,-60)!;expect(done.key).toBe('game:0');expect(done.samples).toHaveLength(9600);expect(done.timing?.speakingMs).toBe(600);
    expect(c.push(null,f(),16000,-60)).toBeNull();
    c.push('study:1',f(),16000,-20);c.clear();expect(c.push(null,f(),16000,-60)).toBeNull();
  });
  it('preserves a low tone when resampling 44.1 kHz',()=>{
    const out=resample(Float32Array.from({length:44100},(_,i)=>Math.sin(2*Math.PI*200*i/44100)),44100,16000);
    let crossings=0;for(let i=1;i<out.length;i++)if(out[i-1]<0&&out[i]>=0)crossings++;
    expect(Math.abs(crossings-200)).toBeLessThanOrEqual(1);
  });
});
