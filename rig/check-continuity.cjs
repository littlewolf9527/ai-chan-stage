// Verify transitions on the configured rigs without a camera or a display.
const assert = require('node:assert/strict');
const input = {targetX:0, targetY:0, targetZ:0, bodyPosX:0, bodyPosY:0, bodyPosZ:0,
  gazeX:0, gazeY:0, clipBodyVelY:0, audioOpen:0};
const near = (a, b) => assert(Math.abs(a-b) < 1e-6, a+' vs '+b);
async function verify() {
  const {BioRigController} = await import('../engine/physics.js');
  const {MotionPlayer} = await import('../engine/motions.js');
  const bio = new BioRigController(), player = new MotionPlayer();
  let pairs = 0, interruptions = 0;
  for (const id of ['nainai','deepseek','glm','qwen','kimi','gpt']) {
    const cfg = require('../characters/'+id+'/character.json');
    bio.configure(cfg.physics, cfg.id);
    player.setClips(cfg.motions);
    bio.blinkTimer = bio.saccadeTimer = bio.twitchTimer = 1e9;
    const tick = (cam=input) => bio.step(cam, 1/60, 1, 1);
    const tilts = [...cfg.hitZones, ...cfg.partActions].some(c => c.action === 'face_tilt');
    assert.equal(tilts, id !== 'kimi', id + ' cheek gesture');
    if (tilts) {
      // Measure the held part, excluding idle sway and the spring tail.
      for (const hz of [30, 60, 120]) {
        const listen = new BioRigController(), idle = new BioRigController();
        for (const rig of [listen, idle]) rig.configure(cfg.physics, cfg.id);
        listen.triggerNyaTilt();
        const roll = [], speech = [];
        for (let i = 0; i < 3.2 * hz; i++) {
          const a = listen.step(input, 1/hz), b = idle.step(input, 1/hz);
          roll.push(a.angleZ - b.angleZ);
          speech.push(a.speaking);
        }
        const peakTime = a => a.indexOf(Math.max(...a)) / hz;
        const hold = roll.filter(x => x > .9 * Math.max(...roll)).length / hz;
        assert(hold >= .90 && hold <= 1.10, id + ' tilt duration ' + hold);
        assert(Math.abs(peakTime(roll) - peakTime(speech)) < .09, id + ' early vowel');
        assert(Math.max(...roll) > .56 && Math.max(...speech) > .44);
        assert(Math.abs(roll.at(-1)) < .001 && speech.at(-1) === 0);
      }
    }
    for (const a of Object.keys(bio.presets)) for (const b of Object.keys(bio.presets)) {
      if (a === b) continue;
      bio.setExpression(a);
      for (let n=0; n<17; n++) tick();
      bio.setExpression(b);
      for (let n=0; n<17; n++) {
        const f=tick(), w=f.lipWeights || {[b]:1};
        assert(Object.keys(w).every(k=>k===a || k===b));
        near((w[a]||0)+(w[b]||0),1);
        for (const key of ['eyeOpen','browAngle','mouthForm','blush']) {
          near(bio.cur[key],(w[a]||0)*bio.presets[a][key]+(w[b]||0)*bio.presets[b][key]);
        }
      }
      assert.equal(bio.faceFade, null); pairs++;
    }
    // Deliberately line the idle clock up with the unilateral closure.
    const wink = {deepseek:['tail_dance',1.9],glm:['fox_tail',2.52]}[id];
    if (wink) {
      bio.setExpression('smile');
      for(let j=0; j<17; j++) tick();
      player.play(wink[0],bio);
      bio.blinkTimer=wink[1]-.06;
      let held=0;
      for(let j=0; j<Math.round((wink[1]+.15)*60); j++) {
        const performance=player.step(1/60), state=tick({...input,performance});
        if(Math.abs(player.elapsed-wink[1])<.07) {
          near(state.eyeLOpen,bio.presets.smile.eyeOpen);
          near(state.eyeROpen,bio.presets.smile.eyeOpen);
          near(performance[id==='glm'?'eyeLOpenMul':'eyeROpenMul'],0);
          near(performance[id==='glm'?'eyeROpenMul':'eyeLOpenMul'],1);
          held++;
        }
      }
      assert(held>=7);
      const tracked=tick({...input,performance:player.lastPose,hasCamEyes:true,eyeLOpen:.2,eyeROpen:.15});
      near(tracked.eyeLOpen,.2); near(tracked.eyeROpen,.15);
      player.stop(); bio.blinkTimer=1e9;
    }
    const cam = {...input,hasCamEyes:true,eyeLOpen:1.3,eyeROpen:1.15};
    bio.triggerHeadPat();
    for (let i=0;i<60;i++) tick(cam);
    bio.triggerHeadPat();
    const held=tick(cam);
    if (id!=='gpt') near(held.eyeLOpen+held.eyeROpen,0);
    for(let i=0;i<66;i++)tick(cam);
    near(tick(cam).eyeLOpen,1.3);
    for (const a of player.clips) {
      for(const t of [0,a.duration]) {
        const p=a.eval(t);
        near(p.eyeLOpenMul,1);near(p.eyeROpenMul,1);
        near(p.armLRot,0);near(p.armRRot,0);
      }
      for (const b of player.clips) {
        player.stop();player.play(a.id,bio);
        let before;
        for(let i=0;i<95;i++)before=player.step(1/60);
        player.play(b.id,bio);
        const after=player.step(1/60);
        for(const key of ['eyeLOpenMul','eyeROpenMul','angleX','armRRot','armLRot']) {
          assert(Math.abs(after[key]-before[key])<.013,id+' '+key+' jumped');
        }
        interruptions++;
      }
    }
  }
  console.log(pairs+' expression changes and '+interruptions+' interrupted clips OK');
}
verify().catch(e=>{console.error(e);process.exitCode=1});
