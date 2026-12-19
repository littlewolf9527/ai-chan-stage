// Verify the ink and its geometry, not just the smoothed input parameters.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const near=(a,b,e=1e-6) => assert(Math.abs(a-b)<e, a+' vs '+b);
const input={targetX:0,targetY:0,targetZ:0,gazeX:0,gazeY:0,bodyPosX:0,bodyPosY:0,bodyPosZ:0,clipBodyVelY:0,audioOpen:0};

async function test(){
  const {mouthFrame, mouthPose, lipPoint, chart} = await import('../engine/lips.js');
  const {BioRigController} = await import('../engine/physics.js');
  let pairs = 0, peak = 0, maxInk=0;
  for(const {id} of require('../characters/registry.json')){
    const m=JSON.parse(readFileSync(path.join(__dirname,'../characters',id,'character.json')));
    const bio=new BioRigController();
    bio.configure(m.physics,id);
    const step=()=>bio.step(input,1/60);
    const poses=Object.keys(bio.presets);
    function check(f) {
      near(Object.values(f.ink).reduce((s,a)=>s+a,0),1);
      const visible=Object.entries(f.ink).filter(([,w])=>w>.0001);
      for(const [k,w] of visible){
        assert(m.parts['mouth_'+k] && w<=1.000001,id+'/'+k+' unavailable lip');
        const p=lipPoint(chart(id,k,m.parts['mouth_'+k],.5,.5), f);
        assert(p.every(Number.isFinite));
      }
      assert(f.span>4 && f.gap>=0 && f.gap<28 && Math.abs(f.seat)<5);
      return visible.length;
    }
    for (const a of poses) for(const b of poses) if(a!==b){
      bio.setExpression(a);
      for(let i=0;i<18;i++)step();
      const from=mouthPose(id,a), to=mouthPose(id,b);
      bio.setExpression(b);
      for(let i=0;i<17;i++){
        const s=step(), f=mouthFrame(id,s), n=check(f);
        assert(n<=2,id+' '+a+' -> '+b+' extra ink');
        maxInk=Math.max(maxInk,n);
        const t=s.lipWeights?.[b]??1;
        for(const k of ['span','seat','gap','bend','arch']) near(f[k],(1-t)*from[k]+t*to[k]);
      }
      pairs++;
    }
    // A higher voice input can never close an already-open smile.
    for(const pose of poses) {
      let last=mouthPose(id,pose);
      for(let i=0;i<=100;i++) {
        const f=mouthFrame(id,{expressionId:pose,speaking:i/100});
        check(f);
        assert(f.gap>=last.gap-1e-5,id+' '+pose+' closing before speech');
        last=f;
      }
    }
    for(const control of ['speaking','patBlend']){
      let last=mouthPose(id,'smile');
      for(let i=0;i<=90;i++){
        const f=mouthFrame(id,{[control]:Math.sin(i/90*Math.PI)*(control==='speaking'?.46:1)});
        check(f);
        const d=Math.max(...[-1,0,1].flatMap(x=>[0,1].map(y=>{
          const xy=[x,0,y-.31];
          const [a,b]=lipPoint(xy,f),[c,d]=lipPoint(xy,last);
          return Math.hypot(a-c,b-d);
        })));
        peak=Math.max(peak,d);
        assert(d<2.2,id+' abrupt lip motion at '+control+' '+i+' '+d);
        last=f;
      }
    }
  }
  console.log({pairs,maxInk,peak});
}
test().catch(e=>{ console.error(e); process.exitCode=1; });
