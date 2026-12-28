import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BIKES} from '../js/config.js';
import {buildBike} from '../js/bike.js';
assert.equal(BIKES.length,7);
let checks=0,movement=[];
for(const cfg of BIKES){
 const bike=buildBike(cfg);assert(bike.hasMeasuredHandTargets,cfg.id);
 const target=sex=>bike.getHandContacts('root')[sex];
 for(const steering of [-.55,-.28,0,.28,.55]){
  bike.steeringGroup.rotation.y=steering;bike.setBrakeInput(0,0);
  const before=bike.getHandContacts('root');
  for(const [l,r] of [[1,0],[0,1],[1,1]]){
   bike.setBrakeInput(l,r);
   const pulled=bike.getHandContacts('root');
   for(const [sex,on] of [['L',l],['R',r]]){
    const a=before[sex],b=pulled[sex];
    assert(a.center.distanceTo(b.center)<1e-9);
    assert(a.axis.distanceTo(b.axis)<1e-9);
    assert(a.leverPivot.distanceTo(b.leverPivot)<1e-9);
    const d=b.leverFingerTarget.distanceTo(a.leverFingerTarget);
    if(on){assert(d>0.0001 && d<0.03); assert(b.leverFingerTarget.distanceTo(b.center)<a.leverFingerTarget.distanceTo(a.center)+1e-9);movement.push(d);}
    else assert(d<1e-9);
    checks+=4;
   }
   bike.setBrakeInput(0,0);
   for(const sex of ['L','R'])assert(target(sex).leverFingerTarget.distanceTo(before[sex].leverFingerTarget)<1e-9);
  }
 }
 if(cfg.electric){
  assert.equal(bike.frontWheelRadius,cfg.frontWheelRadius);assert.equal(bike.rearWheelRadius,cfg.rearWheelRadius);
  const meta=bike.meta;
  assert(Math.abs(meta.frontAxle[1]-cfg.frontWheelRadius)<1e-8 && Math.abs(meta.rearAxle[1]-cfg.rearWheelRadius)<1e-8);
  assert(Math.abs(meta.wheelbase-cfg.spec.wheelbase)<1e-8);
 }
}
console.log(JSON.stringify({bikeCount:BIKES.length,checks,leverMotionMm:[Math.min(...movement)*1000,Math.max(...movement)*1000]},null,2));
