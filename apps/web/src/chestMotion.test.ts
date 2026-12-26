import {describe,it,expect} from 'vitest';
import {PatchTracker,TorsoCheck,choosePatch,analyzeTorso,torsoSample,type Gray,type TorsoSample} from './chestMotion';
const texture=(x:number,y:number)=>128+40*Math.sin(x*.35)*Math.cos(y*.3)+30*Math.sin(x*.13+y*.21);
const image=(dx:number,dy:number):Gray=>({width:120,height:120,data:Uint8Array.from({length:14400},(_,i)=>texture(i%120-dx,Math.floor(i/120)-dy))});
const wave=(seconds:number,value:(t:number)=>Partial<TorsoSample>)=>Array.from({length:seconds*10+1},(_,i):TorsoSample=>({time:i*100,left:0,right:0,...value(i/10)}));
const breath=(t:number)=>2*Math.sin(2*Math.PI*.25*t);
describe('patch tracking',()=>{
  it('recovers sub-pixel movement without drift',()=>{
    const t=new PatchTracker(image(0,0),{x:60,y:60});
    for(const [dx,dy] of [[1,2],[2.5,3.5],[1,0],[-1,-2],[0,0]]){const d=t.update(image(dx,dy))!;expect(d.x).toBeCloseTo(dx,0);expect(Math.abs(d.y-dy)).toBeLessThan(.3);}
  });
  it('rejects flat cloth, frame edges and lost content',()=>{
    const flat:Gray={width:120,height:120,data:new Uint8Array(14400).fill(90)};
    expect(new PatchTracker(flat,{x:60,y:60}).update(flat)).toBeNull();expect(new PatchTracker(image(0,0),{x:3,y:60}).textured).toBe(false);
    expect(new PatchTracker(image(0,0),{x:60,y:60}).update(flat)).toBeNull();
  });
  it('subtracts camera movement and needs a background reference',()=>{
    expect(torsoSample(0,{x:0,y:5},{x:0,y:6},{x:0,y:4})).toEqual({time:0,left:1,right:2});
    expect(torsoSample(0,{x:0,y:5},{x:0,y:6},null)).toEqual({time:0,left:null,right:null});
  });
});
describe('quiet torso check',()=>{
  const run=(level:number)=>{const c=new TorsoCheck();c.start(1000);for(const s of wave(48,t=>({left:breath(t),right:breath(t)}))){c.add({...s,time:s.time+1000});for(let k=0;k<3;k++)c.addLevel(level);}expect(c.tick(48999)).toBe(false);expect(c.tick(49000)).toBe(true);return c;};
  it('finishes on time and rejects speech',()=>{
    expect(run(-60).result?.reason).toBeNull();expect(run(-20).result).toMatchObject({reason:'speech',cyclesPerMinute:null});
    const c=run(-60);c.clear();expect(c).toMatchObject({phase:'idle',samples:[],result:null});
  });
  it('chooses a detailed patch and refuses plain ones',()=>{
    expect(choosePatch(image(0,0),[{x:2,y:2},{x:60,y:60}])?.origin).toEqual({x:60,y:60});
    expect(choosePatch({width:120,height:120,data:new Uint8Array(14400)},[{x:60,y:60}])).toBeNull();
  });
});
describe('torso periodicity on synthetic input',()=>{
  it('finds 15 cycles per minute in a clean 0.25 Hz wave over 60 s',()=>{
    const r=analyzeTorso(wave(60,t=>({left:breath(t)+t*.02,right:breath(t)*.9})));expect(r.reason).toBeNull();expect(r.cyclesPerMinute).toBeCloseTo(15,0);
  });
  it('suppresses output for gross motion, disagreement, gaps, short windows and noise',()=>{
    expect(analyzeTorso(wave(60,t=>({left:breath(t)+(t>30?12:0),right:breath(t)+(t>30?12:0)}))).reason).toBe('gross-motion');
    expect(analyzeTorso(wave(60,t=>({left:breath(t),right:-breath(t)}))).reason).toBe('patches-disagree');
    expect(analyzeTorso(wave(60,t=>t>20&&t<25?{left:null}:{left:breath(t),right:breath(t)})).reason).toBe('missing-data');
    expect(analyzeTorso(wave(20,t=>({left:breath(t),right:breath(t)}))).reason).toBe('too-short');
    let s=1;const noise=()=>{s=(s*16807)%2147483647;return s/2147483647-.5;};
    expect(analyzeTorso(wave(60,()=>{const n=noise();return {left:n,right:n};}))).toMatchObject({reason:'not-periodic',cyclesPerMinute:null});
    expect(analyzeTorso(wave(60,()=>({}))).cyclesPerMinute).toBeNull();expect(analyzeTorso([]).reason).toBe('too-short');
  });
});
