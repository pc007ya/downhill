// Run with local Three.js 0.169 package and ESM support.
// Usage: node qa/terrain-qa.mjs
import * as THREE from 'three';
import assert from 'node:assert/strict';
const grad={addColorStop(){}};
const ctx=new Proxy({}, {get(t,k){
 if(k==='createLinearGradient'||k==='createRadialGradient') return()=>grad;
 if(k==='createImageData'||k==='getImageData')return(x,y,w,h)=>({data:new Uint8ClampedArray(4*(w??x)*(h??y))});
 if(k==='measureText')return s=>({width:s.length*12});
 return t[k]??(()=>{});
},set(t,k,v){t[k]=v;return true;}});
globalThis.document={createElement(){return {width:0,height:0,getContext(){return ctx;}}}};
const B=await import('../js/terrain.js');
const opt=new B.JungleTerrainManager(new THREE.Scene());
let seams=0, maxHeightDelta=0;
for(let i=1;i<=40;i++) for(let k=-16;k<=16;k++){
 const z=-i*B.CHUNK_LEN,x=B.getTrailCenterX(z)+k*.25;
 for(const fn of [B.getGroundHeight,B.getTerrainHeight])
  maxHeightDelta=Math.max(maxHeightDelta,Math.abs(fn(x,z-1e-6)-fn(x,z+1e-6)));
 seams++;
}
assert(maxHeightDelta<0.00002,'chunk height discontinuity');
const oldChunk=opt.chunks.get(0);
opt.update(-1);
assert.equal(opt.chunks.get(0),oldChunk);
let routeChecks=0;
for(let z of [0,-16,-65,-130,-192,-257]){
 const y=()=>B.getTerrainHeight(B.getTrailCenterX(z),z);
 const prior=y();
 for(const mode of ['wood','rock','dirt','mix']){
   B.setRouteMode(mode);opt.rebuildAhead(z);assert(Math.abs(y()-prior)<1e-8,'current surface changed on route switch');routeChecks++;
 }
}
for(let i=9;i<150;i++){ opt.update(-i*B.CHUNK_LEN-1);assert.equal(opt.chunks.size,9); }
const group=new THREE.Group(),geo=new THREE.BoxGeometry(),mat=new THREE.MeshStandardMaterial();
const expected=[];
for(let i=0;i<3;i++){
 const parent=new THREE.Group(),mesh=new THREE.Mesh(geo,mat);
 parent.position.set(i,2,3);parent.rotation.y=i*.4;mesh.position.set(4,5,6);
 mesh.castShadow=true;parent.add(mesh);group.add(parent);
}
group.updateMatrixWorld(true); group.traverse(m=>{if(m.isMesh)expected.push(m.matrixWorld.clone())});
const s=B.batchChunkMeshes(group);assert.equal(s.before,3);assert.equal(s.after,1);
const inst=group.children.find(o=>o.isInstancedMesh);assert(inst.castShadow&&inst.count===3);
const m=new THREE.Matrix4();
expected.forEach((ref,i)=>{inst.getMatrixAt(i,m);m.elements.forEach((v,j)=>assert(Math.abs(v-ref.elements[j])<1e-6))});
const stats=[...opt.chunks.values()].map(x=>x.userData.batchStats);
console.log(JSON.stringify({seams,maxHeightDelta,routeChecks,streamChunks:opt.chunks.size,matrixChecks:48,stats},null,2));
