import * as THREE from 'three';

// Use actual local mesh transforms, never a fixed world-coordinate guess. The fallback
// recognises the original downhill game's box levers and 21mm-radius grip cylinders.
// The brake lever is a rigid visual surface; dynamic finger contact or lever travel is a rider task.
const W=(o,p)=>o.localToWorld(p.clone());
function getParts(group,S){
 const children=group.children.filter(x=>x.isMesh);
 const namedGrip=children.find(x=>x.name===`rubber grip ${S}`),namedLever=children.find(x=>x.name===`brake lever ${S}`);
 const grip=namedGrip||children.find(x=>{let p=x.geometry?.parameters;return x.position.x*S>.20 && x.geometry.type==='CylinderGeometry'&&Math.abs(p.radiusTop-.021)<1e-5&&Math.abs(p.radiusBottom-.021)<1e-5&&p.height>.1&&p.height<.2});
 const lever=namedLever||children.find(x=>{let p=x.geometry?.parameters;return x.position.x*S>.20&&x.geometry.type==='BoxGeometry'&&Math.abs(p.width-.088)<1e-6&&Math.abs(p.height-.010)<1e-6&&Math.abs(p.depth-.018)<1e-6});
 if(!grip||!lever)return null;return{grip,lever,leverShape:namedLever?'curve':'legacy-box'};
}
export function attachHandContacts(bike){
 if(!bike?.root||!bike?.steeringGroup)return bike;
 const group=bike.steeringGroup,pairs=[getParts(group,-1),getParts(group,1)];
 bike.hasMeasuredHandTargets=pairs.every(Boolean);
 if(!bike.hasMeasuredHandTargets)return bike;
 bike.leverAnchors=pairs.map(p=>p.lever); // raw surface meshes; each getHandContacts call is transform-aware.
 bike.getHandContacts=(space='world')=>{
  if(space!=='world'&&space!=='root')throw Error('Expected world or root');bike.root.updateWorldMatrix(true,true);
  const cv=p=>space==='root'?bike.root.worldToLocal(p.clone()):p.clone();
  const refOrigin=cv(W(group,new THREE.Vector3())),refForward=cv(W(group,new THREE.Vector3(0,0,-1))).sub(refOrigin).normalize(),refUp=cv(W(group,new THREE.Vector3(0,1,0))).sub(refOrigin).normalize();
  let out={};
  for(let i=0;i<2;i++){
    const {grip,lever,leverShape}=pairs[i],S=i===0?-1:1,q=grip.geometry.parameters,h=q.height/2;
    // Cylinder is built along its local +Y axis; choose inside/outside in steer group local frame without relying on group yaw.
    let a=W(grip,new THREE.Vector3(0,-h,0)),b=W(grip,new THREE.Vector3(0,h,0));
    if(Math.abs(group.worldToLocal(a.clone()).x)>Math.abs(group.worldToLocal(b.clone()).x))[a,b]=[b,a];
    const inner=cv(a),outer=cv(b),center=inner.clone().lerp(outer,.5),axis=outer.clone().sub(inner).normalize();
    // Build tangent support basis from actual transformed steering frame.
    const forward=refForward.clone().addScaledVector(axis,-refForward.dot(axis)).normalize();
    const up=refUp.clone().addScaledVector(axis,-refUp.dot(axis)).addScaledVector(forward,-refUp.dot(forward)).normalize();
    const vr=lever.geometry.parameters;
    let leverStart,leverEnd,leverPivot,leverTarget,leverRadius,leverPath,leverFingerTarget;
    if(leverShape==='curve'&&vr.path){
      leverPath=[];for(let j=0;j<=24;j++)leverPath.push(cv(W(lever,vr.path.getPointAt(j/24))));
      leverStart=leverPath[0].clone();leverEnd=leverPath.at(-1).clone();leverPivot=leverStart.clone();leverTarget=cv(W(lever,vr.path.getPointAt(.72)));leverRadius=vr.radius;const tangent=cv(W(lever,vr.path.getPointAt(.73))).sub(cv(W(lever,vr.path.getPointAt(.71)))).normalize();const frontFace=forward.clone().addScaledVector(tangent,-forward.dot(tangent)).normalize();leverFingerTarget=leverTarget.clone().addScaledVector(frontFace,leverRadius);
    } else {
      let a=W(lever,new THREE.Vector3(-vr.width/2,0,0)),b=W(lever,new THREE.Vector3(vr.width/2,0,0));
      if(Math.abs(group.worldToLocal(a.clone()).x)>Math.abs(group.worldToLocal(b.clone()).x))[a,b]=[b,a];
      leverStart=cv(a);leverEnd=cv(b);leverPivot=leverStart.clone();leverTarget=leverStart.clone().lerp(leverEnd,.72);leverRadius=vr.height/2;leverPath=[leverStart.clone(),leverEnd.clone()];const centerW=W(lever,new THREE.Vector3()),zA=W(lever,new THREE.Vector3(0,0,vr.depth/2)),zB=W(lever,new THREE.Vector3(0,0,-vr.depth/2));const frontA=cv(zA).sub(cv(centerW)),frontB=cv(zB).sub(cv(centerW));leverFingerTarget=leverTarget.clone().add(frontA.dot(forward)>frontB.dot(forward)?frontA:frontB);
    }
    out[S<0?'L':'R']={center,inner,outer,axis,radius:(q.radiusTop+q.radiusBottom)/2,leverStart,leverEnd,leverPivot,leverTarget,leverFingerTarget,leverRadius,leverPath,leverShape,gripPalmTarget:center.clone().addScaledVector(up,(q.radiusTop+q.radiusBottom)/2),forward,up};
  }
  return out;
 };
 // Virtual brake blade movement around the mesh-derived inner pivot. Limits are
 // illustrative, not the physical Maven/Gustav stroke. A later finger pose
 // always reads the lever surface after this transform; grip does not move.
 const restContacts=bike.getHandContacts('world');
 const leverRest=pairs.map(({lever},i)=>{
   const c=restContacts[i===0?'L':'R'];
   const pivot=group.worldToLocal(c.leverPivot.clone());
   const target=group.worldToLocal(c.leverFingerTarget.clone());
   const grip=group.worldToLocal(c.center.clone());
   const upper=new THREE.Vector3(0,1,0);
   const d=new THREE.Vector3().crossVectors(upper,target.clone().sub(pivot));
   const sign=Math.sign(d.dot(grip.clone().sub(target)))||1;
   return {lever,pivot,position:lever.position.clone(),rotation:lever.quaternion.clone(),upper,sign};
 });
 const q=new THREE.Quaternion();
 bike.setBrakeInput=(left=0,right=0)=>{
   [left,right].forEach((input,i)=>{
     const {lever,pivot,position,rotation,upper,sign}=leverRest[i];
     q.setFromAxisAngle(upper,sign*THREE.MathUtils.clamp(input,0,1)*THREE.MathUtils.degToRad(8));
     lever.position.copy(position).sub(pivot).applyQuaternion(q).add(pivot);
     lever.quaternion.copy(q).multiply(rotation);
     lever.updateMatrix();
   });
 };
 return bike;
}
