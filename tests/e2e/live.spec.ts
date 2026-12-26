import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';
const fixture=path.resolve('tests/fixtures/face-test.png');

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => {
    const canvas=document.createElement('canvas'); canvas.width=640; canvas.height=480;
    const context=canvas.getContext('2d')!;
    let picture: HTMLImageElement | null = null;
    let blank = true; let duplicate = false;
    const draw=() => {
      context.fillStyle='#444'; context.fillRect(0,0,640,480);
      if (picture && !blank) {
        const area=duplicate ? 320 : 640;
        const scale=Math.min(area/picture.width,480/picture.height);
        context.drawImage(picture,(area-picture.width*scale)/2,(480-picture.height*scale)/2,picture.width*scale,picture.height*scale);
        if (duplicate) context.drawImage(picture,320+(area-picture.width*scale)/2,(480-picture.height*scale)/2,picture.width*scale,picture.height*scale);
      }
    };
    setInterval(draw,33);
    const streams: MediaStream[]=[];
    const harness = {
      streams,
      async showFace() {
        picture=new Image(); picture.src='/test-face.png'; await picture.decode(); blank=false; draw();
      },
      hideFace() {blank=true; draw();},
      showTwo() {duplicate=true; blank=false; draw();},
    };
    Object.assign(window,{testHarness:harness});
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async (constraints: MediaStreamConstraints) => {
      const stream=constraints.video ? canvas.captureStream(30) : new MediaStream();
      if (constraints.audio) {
        const audio=new AudioContext(), oscillator=audio.createOscillator(), gain=audio.createGain(), output=audio.createMediaStreamDestination();
        oscillator.frequency.value=180; gain.gain.value=.2; oscillator.connect(gain); gain.connect(output); oscillator.start();
        await audio.resume(); output.stream.getTracks().forEach(track=>stream.addTrack(track));
        Object.assign(window,{testAudio:audio,testOscillator:oscillator});
      }
      streams.push(stream); return stream;
    }});
  });
  if (existsSync(fixture)) await page.route('**/test-face.png', route=>route.fulfill({path:fixture,contentType:'image/png'}));
});

test('local model handles no face and stop releases all devices', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Start live test'})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.face-calibration')).toContainText('No usable face',{timeout:45000});
  await expect(page.getByRole('button',{name:'Sample open eyes · 2s'})).toBeDisabled();
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(page.locator('.studio')).toContainText('Devices off');
  expect(await page.evaluate(()=> (window as any).testHarness.streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});

test('face and audio measurements run locally, clear on tracking loss, and restart', async ({page}) => {
  test.skip(!existsSync(fixture),'Run npm run prepare:browser-fixture first');
  const remote: string[]=[];
  page.on('request',request=>{if (/^https?:/.test(request.url()) && !request.url().startsWith('http://127.0.0.1:5174')) remote.push(request.url());});
  await page.goto('/');
  await page.evaluate(()=> (window as any).testHarness.showFace());
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.face-calibration')).toContainText('One face tracked',{timeout:45000});
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  const leftEye=page.locator('.live-metrics section').filter({hasText:'Left eye openness'}).locator('strong');
  await expect(leftEye).not.toHaveText('—');
  await page.screenshot({path:'test-results/live-face-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Sample open eyes · 2s'}).click();
  await expect(page.locator('.face-calibration')).toContainText('First position saved',{timeout:10000});
  await page.evaluate(()=> (window as any).testHarness.hideFace());
  await expect(page.locator('.face-calibration')).toContainText('No usable face');
  await expect(leftEye).toHaveText('—');
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(page.locator('.live-metrics')).not.toContainText('180 Hz');
  await page.evaluate(()=> (window as any).testHarness.showFace());
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.face-calibration')).toContainText('One face tracked',{timeout:45000});
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  expect(remote).toEqual([]);
  expect(await page.evaluate(()=> (window as any).testHarness.streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});

test('permission denial stays off', async ({page}) => {
  await page.goto('/');
  await page.evaluate(()=>Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Permission denied','NotAllowedError');}}));
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.studio')).toContainText('Permission denied');
  await expect(page.getByRole('button',{name:'Start live test'})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Stop and release devices'})).toBeDisabled();
});


test('a second face releases devices', async ({page}) => {
  test.skip(!existsSync(fixture),'Run npm run prepare:browser-fixture first');
  await page.goto('/'); await page.evaluate(async()=>{await (window as any).testHarness.showFace(); (window as any).testHarness.showTwo();});
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.studio')).toContainText('More than one face detected',{timeout:45000});
  await expect(page.getByRole('button',{name:'Start live test'})).toBeEnabled();
  expect(await page.evaluate(()=> (window as any).testHarness.streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});

test('cancel pending permission and reject late camera streams', async ({page}) => {
  await page.goto('/');
  await page.evaluate(()=>{
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:(constraints:MediaStreamConstraints)=>new Promise(resolve=>{
      Object.assign(window,{resolvePermission:async()=>resolve(await original(constraints))});
    })});
  });
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.studio')).toContainText('Waiting for browser permission');
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await page.evaluate(()=> (window as any).resolvePermission());
  await expect(page.locator('.studio')).toContainText('Devices off');
  await expect.poll(()=>page.evaluate(()=> (window as any).testHarness.streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});

test('mobile controls fit without horizontal overflow', async ({page}) => {
  await page.setViewportSize({width:390,height:844}); await page.goto('/');
  await expect(page.getByRole('button',{name:'Start live test'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/live-mobile.png',fullPage:true});
});

test('model download failure is visible and Stop remains usable', async ({page}) => {
  await page.route('**/models/face_landmarker.task',route=>route.fulfill({status:404,body:'missing'}));
  await page.goto('/');
  await page.getByRole('checkbox',{name:'Camera',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.face-calibration')).toContainText('could not load',{timeout:45000});
  await expect(page.locator('.live-metrics section').filter({hasText:'Left eye openness'}).locator('strong')).toHaveText('—');
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(page.locator('.studio')).toContainText('Devices off');
});

test('device loss and page hiding clear values and release streams', async ({page}) => {
  await page.goto('/');
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await page.evaluate(()=> (window as any).testHarness.streams[0].getTracks()[0].dispatchEvent(new Event('ended')));
  await expect(page.locator('.studio')).toContainText('Device ended or permission was revoked');
  await expect(page.locator('.live-metrics')).not.toContainText('180 Hz');
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange'));});
  await expect(page.locator('.studio')).toContainText('Devices off');
  expect(await page.evaluate(()=> (window as any).testHarness.streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
});


test('speaking reference compares a known pitch change and clears on stop', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Collect 15-second reference'})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await page.getByRole('button',{name:'Collect 15-second reference'}).click();
  await expect(page.getByRole('progressbar',{name:'Reference collection progress'})).toBeVisible();
  await expect(page.locator('.reference-panel')).toContainText('Reference ready',{timeout:22000});
  const pitch=page.locator('.reference-panel tbody tr').filter({hasText:'Periodic pitch'});
  await expect(pitch.locator('td').nth(0)).toHaveText('180.0');
  await page.evaluate(()=> (window as any).testOscillator.frequency.value=220);
  await expect(pitch.locator('td').nth(1)).toHaveText('220.0');
  await expect(pitch.locator('td').nth(2)).toHaveText('+40.0');
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(page.locator('.reference-panel table')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Clear reference'})).toBeDisabled();
});

test('canceling reference leaves live input running', async ({page}) => {
  await page.goto('/');
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await page.getByRole('button',{name:'Collect 15-second reference'}).click();
  await page.getByRole('button',{name:'Cancel reference'}).click();
  await expect(page.getByRole('progressbar',{name:'Reference collection progress'})).toHaveCount(0);
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await expect(page.getByRole('button',{name:'Collect 15-second reference'})).toBeEnabled();
  await page.getByRole('button',{name:'Stop and release devices'}).click();
});

test('guided live answer exports numeric cues only and clears on stop', async ({page}) => {
  await page.goto('/');
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await page.getByRole('button',{name:'Begin guided test'}).click();
  await expect(page.getByRole('button',{name:'Start answer'})).toBeVisible({timeout:8000});
  await page.getByRole('button',{name:'Start answer'}).click();
  await expect(page.locator('.live-workspace')).toBeHidden();
  await page.waitForTimeout(1600);
  await page.getByRole('button',{name:'Finish answer'}).click();
  await expect(page.getByRole('heading',{name:'Review this answer'})).toBeVisible();
  await expect(page.locator('.trial-review tbody')).toContainText('180.');
  await page.getByLabel('Optional English transcript').fill('private words never exported');
  await page.getByRole('button',{name:'Accept review and continue'}).click();
  await expect(page.getByRole('button',{name:'Download numeric research JSON'})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Allow downloading numeric research data'}).check();
  await page.evaluate(()=>{
    const original=URL.createObjectURL;
    URL.createObjectURL=(blob:Blob|MediaSource)=>{if(blob instanceof Blob) Object.assign(window,{exportBlob:blob}); return original(blob);};
  });
  await page.getByRole('button',{name:'Download numeric research JSON'}).click();
  const data=await page.evaluate(async()=>JSON.parse(await (window as any).exportBlob.text()));
  expect(data.source).toBe('live-unvalidated');
  expect(data.features[0].features.word_count).toBe(4);
  expect(data.features[0].features.pitchHz_median).toBeCloseTo(180,0);
  expect(JSON.stringify(data)).not.toContain('private words');
  expect(JSON.stringify(data.features)).not.toContain('instruction');
  expect(data.session).toBeTruthy();
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(page.getByRole('button',{name:'Download numeric research JSON'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Begin guided test'})).toBeDisabled();
});

test('personal prompts collect explicit labels without invented probabilities', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Begin personal questions'})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await page.getByRole('button',{name:'Begin personal questions'}).click();
  await expect(page.getByRole('button',{name:'Begin guided test'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Collect 15-second reference'})).toBeDisabled();
  await expect(page.locator('.personal-prompt')).toContainText('baked a cake');
  await page.getByRole('button',{name:'Answer this question'}).click();
  await expect(page.locator('.live-workspace')).toBeHidden();
  await page.waitForTimeout(1600);
  await page.getByRole('button',{name:'Finish personal answer'}).click();
  await expect(page.locator('.personal-review table')).toContainText('180.');
  await page.getByRole('button',{name:'Deliberately changed',exact:true}).click();
  await expect(page.locator('.question-counts')).toContainText('Changed: 1');
  const results=page.getByRole('table',{name:'Question results · self-reported'});
  await expect(results).toContainText('Deliberately changed');
  await expect(results).toContainText('Not calibrated');
  await page.getByRole('button',{name:'Skip personal question'}).click();
  await expect(page.locator('.question-counts')).toContainText('Skipped: 1');
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(results).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Begin personal questions'})).toBeDisabled();
});

test('truth game hides questions and guesses until due, then reveals the score', async ({page}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Begin truth game'})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Microphone',exact:true}).check();
  await page.getByRole('button',{name:'Start live test'}).click();
  await expect(page.locator('.live-metrics')).toContainText('180 Hz');
  await page.getByRole('button',{name:'Begin truth game'}).click();
  await expect(page.getByRole('button',{name:'Begin personal questions'})).toBeDisabled();
  const game=page.locator('.truth-game');
  let lies=0;
  for (let i=0;i<19;i++) {
    await expect(game.locator('.study-progress')).toHaveText(i<5 ? `Baseline ${i+1} of 5` : `Question ${i-4} of 14`);
    await expect(game.locator('.personal-prompt')).toHaveCount(0);
    await expect(game.getByRole('table')).toHaveCount(0);
    if (await game.getByRole('heading',{name:'Lie',exact:true}).count()) {lies++; expect(i).toBeGreaterThanOrEqual(5);}
    // Vary pitch so the baseline has a measurable spread.
    await page.evaluate(hz=>{(window as any).testOscillator.frequency.value=hz;},150+(i%5)*12);
    await game.getByRole('button',{name:'Show question and start'}).click();
    await expect(game.locator('.personal-prompt')).toContainText('Have you ever');
    await expect(page.locator('.live-workspace')).toBeHidden();
    await page.waitForTimeout(1500);
    await game.getByRole('button',{name:'Finish answer to question'}).click();
    await game.getByRole('button',{name:'Yes, I did'}).click();
  }
  expect(lies).toBe(7);
  await expect(game.locator('.question-score')).toContainText('of 14');
  await expect(game.locator('.question-score')).toContainText('Random guessing averages 50%');
  await expect(game.locator('tbody tr')).toHaveCount(14);
  await page.getByRole('button',{name:'Stop and release devices'}).click();
  await expect(game.getByRole('table')).toHaveCount(0);
});
