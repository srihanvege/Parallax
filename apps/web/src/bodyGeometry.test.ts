import {describe,it,expect} from 'vitest';
import {measureBody,BodyMotion,type PosePoint} from './bodyGeometry';
type Move={dx?:number;dy?:number;wrist?:number;hips?:boolean;hideWrists?:boolean};
function pose({dx=0,dy=0,wrist=0,hips=true,hideWrists=false}:Move={}):PosePoint[]{
  const p:PosePoint[]=Array.from({length:33},()=>({x:0,y:0,visibility:0}));
  const put=(i:number,x:number,y:number,visibility=.9)=>{p[i]={x:(x+dx)/640,y:(y+dy)/480,visibility};};
  put(11,400,200);put(12,240,200);put(15,400+wrist,320,hideWrists?.1:.9);put(16,240+wrist,320,hideWrists?.1:.9);
  if(hips){put(23,380,400);put(24,260,400);}return p;
}
describe('body geometry',()=>{
  it('normalizes by shoulder width and measures lean from vertical',()=>{
    const f=measureBody(pose(),640,480);expect(f.shoulderWidth).toBeCloseTo(160);expect(f.torsoLean).toBeCloseTo(0);
    expect(f.wrists[0]).toMatchObject({x:.5,y:.75});
    const leaning=pose();leaning[11].x+=.05;leaning[12].x+=.05;expect(measureBody(leaning,640,480).torsoLean).toBeCloseTo(Math.atan2(32,200)*180/Math.PI);
  });
  it('withholds missing, hidden, tiny and out-of-frame joints',()=>{
    expect(measureBody(undefined,640,480).quality).toBe('no-body');expect(measureBody(pose({dx:-300}),640,480).quality).toBe('no-body');
    expect(measureBody(pose({hips:false}),640,480).torsoLean).toBeNull();expect(measureBody(pose({hideWrists:true}),640,480).wrists).toEqual([null,null]);
    expect(measureBody(pose(),100,75).quality).toBe('too-small');
  });
});
describe('body motion',()=>{
  const run=(step:number,make:(t:number)=>Move)=>{const m=new BodyMotion();let last;for(let t=0;t<=1000;t+=step)last=m.update(t,measureBody(pose(make(t)),640,480));return last!;};
  it('gives the same speed at different frame rates',()=>{
    for(const step of [50,100])expect(run(step,t=>({wrist:t*.032})).wristSpeed).toBeCloseTo(.2);
  });
  it('keeps a camera pan out of wrist speed and masks gross motion',()=>{
    const pan=run(100,t=>({dx:t*.032}));expect(pan.wristSpeed).toBeCloseTo(0);expect(pan.bodySpeed).toBeCloseTo(.2);
    const gross=run(100,t=>({dx:t*.2-100}));expect(gross.bodySpeed).toBeGreaterThan(1);expect(gross.wristSpeed).toBeNull();
  });
  it('never bridges occlusion or long gaps',()=>{
    const m=new BodyMotion(),step=(t:number,move:Move={})=>m.update(t,measureBody(pose(move),640,480)).wristSpeed;
    for(let t=0;t<=600;t+=100)step(t);expect(step(700)).toBeCloseTo(0);
    expect(step(800,{hideWrists:true})).toBeNull();for(let t=900;t<=1400;t+=100)expect(step(t,{wrist:50})).toBeNull();
    expect(step(1500,{wrist:50})).toBeCloseTo(0);expect(step(2000,{wrist:60})).toBeNull();
    m.update(2100,measureBody(undefined,640,480));expect(step(2200)).toBeNull();
  });
  it('keeps landmark noise on a still body low',()=>{
    let s=7;const noise=()=>{s=(s*16807)%2147483647;return (s/2147483647-.5)*8;};
    const m=new BodyMotion(),v:number[]=[];for(let t=0;t<6000;t+=67){const r=m.update(t,measureBody(pose({wrist:noise()}),640,480)).wristSpeed;if(r!==null)v.push(r);}
    v.sort((a,b)=>a-b);expect(v[Math.floor(v.length/2)]).toBeLessThan(.06);
  });
});
