import { describe, it, expect } from 'vitest';
import { measureFace, headPose, BlinkCounter, EyeCalibration, FACE_MAP, matchBlinks, type Point, type FaceGeometry } from './faceGeometry';
function fixture(width=640, height=480, scale=1, angle=0): Point[] {
  const points = Array.from({length:478}, () => ({x:320,y:240}));
  for (const [indices, x] of [[FACE_MAP.rightEye,200], [FACE_MAP.leftEye,360]] as const) {
    const coords = [[0,0],[10,-6],[30,-6],[40,0],[30,6],[10,6]];
    indices.forEach((index,i) => {points[index] = {x:x + coords[i][0],y:200 + coords[i][1]};});
  }
  points[13]={x:300,y:280}; points[14]={x:300,y:290};
  points[61]={x:270,y:285}; points[291]={x:330,y:285};
  points[105]={x:220,y:180}; points[334]={x:380,y:180};
  points[468]={x:220,y:200}; points[473]={x:380,y:200};
  return points.map(p => {const x=(p.x-320)*scale, y=(p.y-240)*scale; return {x:(320+x*Math.cos(angle)-y*Math.sin(angle))/width,y:(240+x*Math.sin(angle)+y*Math.cos(angle))/height};});
}
describe('aspect-corrected face geometry', () => {
  it.each([[640,480,1,0],[1280,720,1,0],[640,480,.7,.3]])('preserves ratios across frame dimensions, scale and roll', (w,h,s,a) => {
    const result=measureFace([fixture(w,h,s,a)],w,h);
    expect(result.quality).toBe('tracked'); expect(result.geometry?.leftEAR).toBeCloseTo(.3);
    expect(result.geometry?.rightEAR).toBeCloseTo(.3); expect(result.geometry?.mouthGap).toBeCloseTo(1/6);
    expect(result.geometry?.leftIris).toBeCloseTo(0);
  });
  it('rejects absent, multiple, tiny, nonfinite and turned faces', () => {
    expect(measureFace([],640,480).quality).toBe('no-face');
    expect(measureFace([fixture(),fixture()],640,480).quality).toBe('multiple-faces');
    expect(measureFace([fixture(640,480,.01)],640,480).quality).toBe('too-small');
    const bad=fixture(); bad[33].x=NaN; expect(measureFace([bad],640,480).geometry).toBeNull();
    expect(measureFace([fixture(640,480,1,1)],640,480).quality).toBe('turned');
  });
});
describe('brows, mouth corners and head pose', () => {
  it('is unchanged by scale and head roll', () => {
    const flat=measureFace([fixture()],640,480).geometry!;
    expect(flat.browRaise).toBeCloseTo(20/200); expect(flat.mouthLift).toBeCloseTo(0);
    const rolled=measureFace([fixture(640,480,.8,.3)],640,480).geometry!;
    expect(rolled.browRaise).toBeCloseTo(flat.browRaise!); expect(rolled.mouthLift).toBeCloseTo(flat.mouthLift);
  });
  it('signs raised brows and lifted mouth corners as positive', () => {
    const points=fixture(); points[105]={...points[105],y:170/480}; points[334]={...points[334],y:170/480};
    points[61]={...points[61],y:279/480}; points[291]={...points[291],y:279/480};
    const g=measureFace([points],640,480).geometry!;
    expect(g.browRaise).toBeCloseTo(30/200); expect(g.mouthLift).toBeCloseTo(6/60);
  });
  it('reads yaw and pitch from a column-major matrix and gates large turns', () => {
    const matrix=(yaw:number,pitch=0) => {const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
      return [1,0,0,0, 0,1,0,0, Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b),0, 0,0,-50,1];};
    expect(headPose(undefined)).toBeNull(); expect(headPose([1,2])).toBeNull();
    expect(headPose(matrix(20,10))!.headYaw).toBeCloseTo(20); expect(headPose(matrix(20,10))!.headPitch).toBeCloseTo(10);
    expect(measureFace([fixture()],640,480,matrix(20)).geometry!.headYaw).toBeCloseTo(20);
    expect(measureFace([fixture()],640,480,matrix(50)).quality).toBe('turned');
    expect(measureFace([fixture()],640,480).geometry!.headYaw).toBeNull();
  });
});
describe('blink candidates', () => {
  it('requires observed open, bilateral closure, and reopening', () => {
    const b=new BlinkCounter(); b.update(0,1,1); b.update(50,.1,.1); b.update(100,.1,.1); b.update(150,1,1);
    expect(b.count).toBe(1);
    b.update(200,.1,1); b.update(300,1,1); expect(b.count).toBe(1);
  });
  it('rejects gaps, startup closure, long holds and flicker that is provably short', () => {
    for (const sequence of [
      [[0,.1],[100,1]], [[0,1],[50,.1],[100,null],[150,1]],
      [[0,1],[50,.1],[250,1]],
      // 100 fps: closure fully observed between open samples 10 ms before and after → at most 30 ms.
      [[0,1],[10,1],[20,.1],[30,.1],[40,1]],
      [[0,1],[50,.1],[150,.1],[250,.1],[350,.1],[450,.1],[550,.1],[650,1]],
    ]) {
      const b=new BlinkCounter(); sequence.forEach(([t,v]) => b.update(t!,v,v)); expect(b.count).toBe(0);
    }
  });
  it('counts a normal blink sampled once while closed at 20 fps', () => {
    // Open frames 100 ms apart bracket the closure, so it may have lasted up to 100 ms.
    const b=new BlinkCounter(); b.update(0,1,1); b.update(50,.1,.1); b.update(100,1,1);
    expect(b.count).toBe(1);
    expect(b.lastDip).toMatchObject({result:'counted',lowest:.1,maxMs:100,minMs:0});
  });
  it('counts a blink whose partial closing and opening frames sit between thresholds', () => {
    const b=new BlinkCounter();
    [[0,1],[50,.5],[100,.2],[150,.45],[200,.9]].forEach(([t,v]) => b.update(t,v,v));
    expect(b.count).toBe(1);
  });
  it('reports dips that never reach the closure threshold', () => {
    const b=new BlinkCounter();
    [[0,1],[50,.45],[100,.4],[150,.9]].forEach(([t,v]) => b.update(t,v,v));
    expect(b.count).toBe(0);
    expect(b.lastDip).toMatchObject({result:'not-closed-enough',lowest:.4});
  });
  it('uses the less-closed eye for bilateral dips', () => {
    const b=new BlinkCounter();
    b.update(0,1,1); b.update(50,.1,.5); b.update(100,1,1);
    expect(b.count).toBe(0);
    expect(b.lastDip).toMatchObject({result:'not-closed-enough',lowest:.5});
  });
});
it('matches cued blinks one-to-one and counts extras', () => {
  expect(matchBlinks([1000,4000,7000],[1300,1500,4100,9000])).toEqual({cues:3,hits:2,missed:1,extra:2});
  expect(matchBlinks([1000],[])).toEqual({cues:1,hits:0,missed:1,extra:0});
  const b=new BlinkCounter(); [[0,1],[50,.1],[100,1]].forEach(([t,v])=>b.update(t,v,v)); expect(b.times).toEqual([50]);
});
describe('eye calibration', () => {
  const geometry=(ear:number): FaceGeometry => ({leftEAR:ear,rightEAR:ear,mouthGap:0,leftIris:0,rightIris:0,rollDegrees:0,browRaise:0,mouthLift:0,headYaw:0,headPitch:0});
  it('needs two distinct positions, then normalizes', () => {
    const c=new EyeCalibration(); expect(c.normalize(geometry(.3))).toBeNull();
    c.begin('open'); for(let t=0;t<=2000;t+=100)c.update(t,geometry(.3));
    c.begin('closed'); for(let t=3000;t<=5000;t+=100)c.update(t,geometry(.05));
    expect(c.normalize(geometry(.175))?.[0]).toBeCloseTo(.5);
  });
  it('averages the middle pair and invalidates a failed recalibration', () => {
    const c=new EyeCalibration(); c.begin('open');
    for(let i=0;i<16;i++) c.update(i*134,geometry(i<8 ? .30 : .32));
    expect(c.open?.[0]).toBeCloseTo(.31);
    c.begin('closed'); for(let t=3000;t<=5000;t+=100)c.update(t,geometry(.05));
    expect(c.normalize(geometry(.31))?.[0]).toBeCloseTo(1);
    c.begin('open'); for(let t=6000;t<=8000;t+=100)c.update(t,geometry(.05));
    expect(c.open).toBeNull(); expect(c.closed).toBeNull();
    expect(c.normalize(geometry(.3))).toBeNull();
  });
  it('does not finish on tracking loss or indistinguishable positions', () => {
    const c=new EyeCalibration(); c.begin('open'); c.update(0,null); expect(c.open).toBeNull(); expect(c.pending).toBeNull();
    c.begin('open'); for(let t=0;t<=2000;t+=100)c.update(t,geometry(.3));
    c.begin('closed'); for(let t=3000;t<=5000;t+=100)c.update(t,geometry(.3));
    expect(c.closed).toBeNull(); expect(c.normalize(geometry(.3))).toBeNull();
  });
});
