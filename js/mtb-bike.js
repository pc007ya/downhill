import * as T from 'three';

// Original fictional MTB meshes. Right +X, up +Y, forward -Z. Dimensions in m.
// Static suspension-neutral geometry; animation must not be represented as actual kinematics.
const v=p=>p.isVector3?p.clone():new T.Vector3(...p);
const mat=(color,roughness=.45,metalness=.45)=>new T.MeshStandardMaterial({color,roughness,metalness});
const part=(parent,geo,m,name,pos)=>{const o=new T.Mesh(geo,m);o.name=name;o.castShadow=true;o.receiveShadow=true;if(pos)o.position.copy(v(pos));parent.add(o);return o};
const grp=(parent,name,pos)=>{const g=new T.Group();g.name=name;if(pos)g.position.copy(v(pos));parent.add(g);return g};
const mix=(a,b,t)=>v(a).lerp(v(b),t);
const side=(p,x)=>[x,p[1],p[2]];
const axisX=(parent,r,width,m,name,pos,n=28)=>{const o=part(parent,new T.CylinderGeometry(r,r,width,n),m,name,pos);o.rotation.z=Math.PI/2;return o};
const tube=(p,a,b,ra,rb,m,name,n=12)=>{const A=v(a),B=v(b),d=B.clone().sub(A);const o=part(p,new T.CylinderGeometry(rb,ra,d.length(),n),m,name,A.clone().lerp(B,.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o};
// Swept oval cross section. Each station defines width and depth radii in frame local X, plane normal.
function loft(parent,points,m,name,n=14){const curve=new T.CatmullRomCurve3(points.map(p=>v(p[0])),false,'centripetal');const steps=Math.max(10,(points.length-1)*5);const pos=[],idx=[];for(let i=0;i<=steps;i++){let u=i/steps,d=curve.getTangent(u).normalize(),c=curve.getPoint(u);let e=new T.Vector3(1,0,0);e.addScaledVector(d,-e.dot(d)).normalize();if(e.lengthSq()<.1)e.set(0,1,0).addScaledVector(d,-d.y).normalize();const f=new T.Vector3().crossVectors(d,e).normalize();const t=u*(points.length-1),j=Math.min(points.length-2,Math.floor(t)),s=t-j;let rx=T.MathUtils.lerp(points[j][1],points[j+1][1],s),ry=T.MathUtils.lerp(points[j][2],points[j+1][2],s);for(let k=0;k<n;k++){let a=k/n*Math.PI*2,P=c.clone().addScaledVector(e,Math.cos(a)*rx).addScaledVector(f,Math.sin(a)*ry);pos.push(P.x,P.y,P.z);if(i<steps){let q=i*n+k,r=i*n+(k+1)%n;idx.push(q,r,q+n,r,r+n,q+n);}}} // caps with explicit fan, then smooth normals
let first=pos.length/3;pos.push(...curve.getPoint(0).toArray());let last=pos.length/3;pos.push(...curve.getPoint(1).toArray());for(let k=0;k<n;k++){idx.push(first,(k+1)%n,k,last,steps*n+k,steps*n+(k+1)%n)}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return part(parent,g,m,name);}
const roundJoint=(parent,xyz,s,m,name)=>{const o=part(parent,new T.SphereGeometry(1,16,10),m,name,xyz);o.scale.set(...s);return o};
const torusX=(p,R,r,m,name,position,n=72,s=8)=>{const o=part(p,new T.TorusGeometry(R,r,s,n),m,name,position);o.rotation.y=Math.PI/2;return o};
function extrudedCircular(parent,outer,inner,thickness,holes,m,name,x,teeth=0){
  const shape=new T.Shape();const count=teeth?teeth*4:96;
  for(let i=0;i<count;i++){const a=i/count*Math.PI*2,R=teeth?outer*(i%4===1||i%4===2?1:.94):outer;const xy=[Math.cos(a)*R,Math.sin(a)*R];i?shape.lineTo(...xy):shape.moveTo(...xy)}shape.closePath();
  const center=new T.Path();center.absarc(0,0,inner,0,2*Math.PI,true);shape.holes.push(center);
  for(const h of holes){const cut=new T.Path();cut.absarc(h[0],h[1],h[2],0,2*Math.PI,true);shape.holes.push(cut)}
  const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:6});g.translate(0,0,-thickness/2);const o=part(parent,g,m,name,[x,0,0]);o.rotation.y=Math.PI/2;return o;
}
function wheel(parent,name,R,W,rimM,materials,rear,discDia,cogsCount){
  const wheel=grp(parent,name);const {rubber,sidewall,steel,black,brake}=materials;
  const rimR=R-W*.86;
  // Torus is deliberately staggered: rim exact bead circle; shoulder & knobs not a simplified sawtooth disc.
  const tubeR=W*.43;torusX(wheel,R-tubeR-.004,tubeR,rubber,'tire carcass',[0,0,0],96,12);
  torusX(wheel,rimR,.011,rimM,'rim bead L',[-W*.26,0,0],80,8);torusX(wheel,rimR,.011,rimM,'rim bead R',[W*.26,0,0],80,8);
  torusX(wheel,rimR,.015,rimM,'rim barrel',[0,0,0],80,8);
  for(const S of [-1,1])torusX(wheel,R-W*.67,.003,sidewall,`sidewall ${S}`,[S*W*.37,0,0],96,6);
  const count=72; const knobG=new T.BoxGeometry(.011,.010,.021), knob=new T.InstancedMesh(knobG,rubber,count*3);knob.name='216 individual tread blocks';knob.castShadow=true;knob.receiveShadow=true;
  const dummy=new T.Object3D();let n=0;for(let i=0;i<count;i++)for(let row=-1;row<=1;row++){const a=(i+(row===0?0:.5))/count*2*Math.PI;const rad=R-(row===0?.006:.012);dummy.position.set(row*W*.34,Math.cos(a)*rad,Math.sin(a)*rad);dummy.rotation.set(a,0,row*.18);dummy.updateMatrix();knob.setMatrixAt(n++,dummy.matrix)}knob.instanceMatrix.needsUpdate=true;wheel.add(knob);
  const half=rear?.074:.056;axisX(wheel,.023,half*2,black,'axle-centred hub',[0,0,0],24);for(const S of [-1,1])axisX(wheel,.039,.007,rimM,`hub flange ${S}`,[S*half*.5,0,0]);
  // 32 laced spokes, hub-flange offset and alternating leading/trailing lacing.
  const spokeGeo=new T.CylinderGeometry(.0009,.0009,1,5), spokes=new T.InstancedMesh(spokeGeo,steel,32);spokes.name='32 crossed spokes';spokes.castShadow=true;let k=0;
  for(const S of [-1,1])for(let i=0;i<16;i++){let a=2*Math.PI*(i/16+(S===1?1/32:0)),b=a+(i%2?1:-1)*.44;let A=new T.Vector3(S*half*.5,Math.cos(b)*.036,Math.sin(b)*.036),B=new T.Vector3(S*W*.20,Math.cos(a)*(rimR-.007),Math.sin(a)*(rimR-.007)),d=B.clone().sub(A);dummy.position.copy(A).lerp(B,.5);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());dummy.scale.set(1,d.length(),1);dummy.updateMatrix();spokes.setMatrixAt(k++,dummy.matrix)}spokes.instanceMatrix.needsUpdate=true;wheel.add(spokes);
  const RR=discDia/2000;const holes=[];for(let i=0;i<18;i++){const a=i/18*2*Math.PI;holes.push([Math.cos(a)*(RR-.012),Math.sin(a)*(RR-.012),.004])}
  extrudedCircular(wheel,RR,RR-.024,.0022,holes,steel,'perforated brake rotor',-half+.008);
  for(let i=0;i<6;i++){let a=i/6*2*Math.PI;tube(wheel,[-half+.008, Math.cos(a)*.024, Math.sin(a)*.024],[-half+.008,Math.cos(a+.12)*(RR-.021),Math.sin(a+.12)*(RR-.021)],.008,.005,brake,`rotor spider ${i}`,6)}axisX(wheel,.021,.008,brake,'rotor lockring',[-half+.008,0,0]);
  // Gear-specific cassette radii use Shimano-like fictional 10–51 tooth sequence, exact gear identity not claimed.
  // Drive-side gear centers share wheel axle; no cogs placed off-axis.
  let gears=[];if(rear){const teeth=cogsCount===7?[34,28,24,21,18,15,12]:[51,45,39,33,28,24,21,18,16,14,12,10];for(let i=0;i<teeth.length;i++){let tooth=teeth[i],x=.039+i*(teeth.length===7?.0049:.00345);let pr=.0127/(2*Math.sin(Math.PI/tooth));extrudedCircular(wheel,pr+.0025,.016,.0018,[],i%3===0?brake:steel,`cassette ${tooth}T`,x,tooth);gears.push({x,r:pr,teeth:tooth})}axisX(wheel,.016,.011,black,'cassette lockring',[gears.at(-1).x+.003,0,0]);}
  wheel.userData={radius:R,rotorRadius:RR,rotorX:-half+.008,gears,rimRadius:rimR,tireWidth:W,axleHalfWidth:half};return wheel;
}
function curveTube(p,pts,r,m,name,segments=16){return part(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v)),segments,r,8,false),m,name)}
function coil(parent,a,b,R,r,turns,m){const A=v(a),D=v(b).sub(A),x=new T.Vector3(1,0,0),z=new T.Vector3().crossVectors(D.clone().normalize(),x).normalize();const points=[];for(let i=0;i<=turns*16;i++){const t=i/(turns*16),angle=t*turns*2*Math.PI;points.push(A.clone().addScaledVector(D,t).addScaledVector(x,R*Math.cos(angle)).addScaledVector(z,R*Math.sin(angle)))}return curveTube(parent,points,r,m,'helical coil spring',turns*16)}
function caliper(p,center,sideX,RR,matA,matB,name,sector=-1){const pos=v(center).add(new T.Vector3(sideX,RR*.72,sector*RR*.68));const a=part(p,new T.BoxGeometry(.035,.044,.027),matA,name,pos);a.rotation.x=-.76;axisX(p,.008,.038,matB,`${name} mounting`,pos);return pos}

export function buildMTB(cfg){
  if(cfg.geometry!=='mtb-r1')throw Error('Unsupported MTB model');
  const root=new T.Group();root.name=cfg.id;
  const chassis=grp(root,'main chassis');const dh=cfg.build==='dh', R=cfg.wheelRadius,W=cfg.tireWidth;
  const frame=mat(cfg.frameColor,.31,.53),accent=mat(cfg.accentColor,.36,.48),fork=mat(cfg.forkColor,.4,.42),stanchion=mat(cfg.stanchionColor,.15,.93), rubber=mat(0x16191a,.95,.01),black=mat(0x1b2024,.52,.50),steel=mat(0xbfc7cc,.25,.91),brake=mat(0x41464a,.37,.73),rimM=mat(cfg.rimColor,.32,.65),sidewall=mat(0x33302d,.82,.03);const M={rubber,black,steel,brake,sidewall};
  const bb=[0,dh?.337:.343,.08], chainstay=cfg.spec.chainstay;const rearZ=bb[2]+Math.sqrt(chainstay**2-(R-bb[1])**2),frontZ=rearZ-cfg.spec.wheelbase;
  const hta=cfg.spec.headAngle*Math.PI/180,htlen=dh?.155:.145,headY=dh?.985:.955,rake=dh?.048:.044;
  const headTop=[0,headY,frontZ+rake*Math.sin(hta)-(R-rake*Math.cos(hta)-headY)*Math.cos(hta)/Math.sin(hta)];
  const headBot=[0,headTop[1]-htlen*Math.sin(hta),headTop[2]-htlen*Math.cos(hta)];
  const seat=[0,dh?.701:.755,dh?.212:.167];const pivot=[0,bb[1]+.035,bb[2]+.044];const rocker=[0,seat[1]-.065,seat[2]+.020];
  // Main frame - smooth lofts, exact aligned joints, hydroformed cross sections. Head axis and bottom bracket shell explicit.
  loft(chassis,[[headBot,.033,.039],[mix(headBot,headTop,.5).toArray(),.030,.032],[headTop,.034,.035]],frame,'hydroformed head tube',20);
  loft(chassis,[[[0,headBot[1]+.020,headBot[2]+.023],.035,.037],[[0,headBot[1]-.15,headBot[2]+.15],.034,.044],[[0,bb[1]+.093,bb[2]-.105],.039,.043],[bb,.038,.045]],frame,'down tube',18);
  loft(chassis,[[[0,headTop[1]-.021,headTop[2]+.023],.029,.032],[[0,headTop[1]-.081,headTop[2]+.19],.027,.027],[[0,seat[1]+.027,seat[2]-.078],.025,.022],[seat,.025,.028]],frame,'sloping top tube',16);
  loft(chassis,[[bb,.035,.035],[[0,bb[1]+.17,bb[2]+.07],.028,.030],[[0,seat[1]-.06,seat[2]],.026,.029],[seat,.027,.028]],frame,'kinked seat tube',18);
  roundJoint(chassis,headTop,[.034,.032,.037],frame,'head top blend');roundJoint(chassis,headBot,[.033,.036,.038],frame,'head lower blend');roundJoint(chassis,seat,[.027,.027,.031],frame,'seat cluster blend');axisX(chassis,.032,.085,frame,'bottom bracket shell',bb,32);
  // Rear linkage: distinct four pivot nodes, static neutral arrangement, staggered clearance for tire.
  const rearAx=[0,R,rearZ], rearPv=[0,R+.045,rearZ-.024],upperRock=[0,rocker[1]+.045,rocker[2]+.091], shockRock=[0,rocker[1]+.020,rocker[2]-.078];
  const rearHalf=.094;
  for(const S of [-1,1]){
    const b=side(pivot,S*.032),e=side(rearAx,S*rearHalf),p=side(rearPv,S*.094),u=side(upperRock,S*.051);
    loft(chassis,[[b,.010,.018],[[S*.043,pivot[1]-.010,bb[2]+.065],.0045,.018],[[S*.049,pivot[1]-.020,bb[2]+.095],.006,.018],[[S*.087,pivot[1]-.035,bb[2]+.166],.011,.021],[[S*.099,R+.003,rearZ-.115],.011,.021],[e,.009,.019]],frame,`chainstay ${S}`,12);
    loft(chassis,[[u,.016,.021],[[S*.077,upperRock[1]-.08,upperRock[2]+.08],.013,.015],[[S*.100,R+.105,rearZ-.050],.010,.015],[p,.009,.016]],frame,`seatstay ${S}`,12);
    loft(chassis,[[p,.009,.018],[mix(p,e,.5).toArray(),.008,.017],[e,.009,.018]],frame,`rear dropout ${S}`,14);
    loft(chassis,[[side(shockRock,S*.038),.008,.019],[side(rocker,S*.047),.012,.024],[u,.008,.018]],accent,`rocker lever ${S}`,16);
    for(const [name,c] of [['main pivot',b],['dropout pivot',p],['rocker frame pin',side(rocker,S*.047)],['rocker seatstay pin',u]])axisX(chassis,.013,.009,black,`${name} ${S}`,c,16);
    axisX(chassis,.012,.014,black,`axle cap ${S}`,e,18);axisX(chassis,.009,.027,steel,`rear hub endcap ${S}`,[S*.082,R,rearZ],18);
  }
  axisX(chassis,.012,.076,black,'through main pivot',pivot,24);
  const shockFrame=dh?[0,bb[1]+.15,bb[2]-.13]:[0,rocker[1]-.095,-.137], shockEnd=shockRock;
  const q1=mix(shockFrame,shockEnd,.18),q2=mix(shockFrame,shockEnd,.64),q3=mix(shockFrame,shockEnd,.90);
  for(const [name,p] of [['shock frame eye',shockFrame],['shock rocker eye',shockEnd]]){axisX(chassis,.015,.035,brake,name,p,20);for(const S of [-1,1])axisX(chassis,.008,.006,steel,`${name} pin ${S}`,v(p).add(new T.Vector3(S*.020,0,0)),14)}
  tube(chassis,shockFrame,q2,.019,.019,black,'shock damper body',20);tube(chassis,q2,shockEnd,.008,.008,stanchion,'shock shaft',16);
  if(dh){coil(chassis,q1,q3,.026,.0045,6,accent);for(const p of [q1,q3]){const A=v(shockEnd).sub(v(shockFrame)).normalize().multiplyScalar(.007);tube(chassis,p.clone().sub(A),p.clone().add(A),.033,.033,brake,'spring preload collar',20)}}else{tube(chassis,q1,q2,.024,.022,brake,'air sleeve',20);tube(chassis,v(q1).add(new T.Vector3(.025,0,.012)),v(q2).add(new T.Vector3(.025,0,.012)),.012,.012,accent,'piggyback reservoir',16)}
  const rearWheel=wheel(root,'rear wheel',R,W,rimM,M,true,cfg.spec.rotorRear,dh?7:12);rearWheel.position.copy(v(rearAx));const rearCal=caliper(chassis,rearAx,rearWheel.userData.rotorX,cfg.spec.rotorRear/2000,black,steel,'rear hydraulic caliper');
  // Steerer is tilted. Existing game sets rotation.y on this group; helper uses actual matrix so grip follows current transform.
  const steeringGroup=grp(chassis,'steering group',headTop);const rel=p=>v(p).sub(v(headTop));const frontAx=[0,R,frontZ],ax=rel(frontAx),frontHalf=.056,span=.061;
  const axis=v(headBot).sub(v(headTop)).normalize();const elong=rel(headBot).addScaledVector(axis,.019),offset=new T.Vector3(0,Math.cos(hta)*rake,-Math.sin(hta)*rake); // constant rake from steering axis
  const crown=elong.clone();const crownLeg=crown.clone().add(offset);const legEnd=ax.clone().add(new T.Vector3(0,0,0));
  const d=legEnd.clone().sub(crownLeg).normalize();const stBottom=crownLeg.clone().lerp(legEnd,dh?.51:.43);
  tube(steeringGroup,[0,0,0],crown,.021,.021,steel,'steerer',18);
  loft(steeringGroup,[[[-span,crownLeg.y,crownLeg.z],.018,.018],[[0,crown.y,crown.z],.022,.025],[[span,crownLeg.y,crownLeg.z],.018,.018]],fork,'lower fork crown',12);
  for(const S of [-1,1]){
    const upperY=.060,upperZ=stBottom.z+(upperY-stBottom.y)*d.z/d.y;const start=dh?new T.Vector3(S*span,upperY,upperZ):new T.Vector3(S*span,crownLeg.y,crownLeg.z);const mid=new T.Vector3(S*span,stBottom.y,stBottom.z);const end=new T.Vector3(S*span,ax.y,ax.z);
    tube(steeringGroup,start,mid,dh?.019:.018,dh?.019:.018,stanchion,`straight stanchion ${S}`,20);
    tube(steeringGroup,mid,end,dh?.025:.024,.021,fork,`fork lower ${S}`,18);const a=d.clone().multiplyScalar(.008);tube(steeringGroup,mid.clone().sub(a),mid.clone().add(a),.027,.027,black,`dust seal ${S}`,18);
    axisX(steeringGroup,.016,.021,fork,`front dropout ${S}`,[S*frontHalf,ax.y,ax.z],20);axisX(steeringGroup,.011,.024,steel,`through axle cap ${S}`,[S*frontHalf,ax.y,ax.z],20);
  }
  if(dh){const y=.052,z=stBottom.z+(y-stBottom.y)*d.z/d.y;loft(steeringGroup,[[[-span,y,z],.019,.018],[[0,y,y*Math.cos(hta)/Math.sin(hta)],.024,.019],[[span,y,z],.019,.018]],fork,'upper fork crown',12);}
  const archLeg=stBottom.clone().lerp(ax,.035),arch=[[-span,archLeg.y,archLeg.z],[-.049,ax.y+R+.002,ax.z+.110],[0,ax.y+R+.008,ax.z+.115],[.049,ax.y+R+.002,ax.z+.110],[span,archLeg.y,archLeg.z]];
  curveTube(steeringGroup,arch,.010,fork,'curved fork arch',24);
  const frontWheel=wheel(steeringGroup,'front wheel',R,W,rimM,M,false,cfg.spec.rotorFront);frontWheel.position.copy(ax);const frontCal=caliper(steeringGroup,ax,frontWheel.userData.rotorX,cfg.spec.rotorFront/2000,black,steel,'front hydraulic caliper',1);
  tube(steeringGroup,[-span-.013,ax.y+.055,ax.z+.043],v(frontCal).add(new T.Vector3(-.012,0,0)),.008,.008,brake,'front caliper fork mount',10);
  tube(chassis,[-rearHalf-.006,R+.024,rearZ-.040],v(rearCal).add(new T.Vector3(-.012,0,0)),.008,.008,brake,'rear caliper frame mount',10);
  // Dropper post aligned with straight top portion of seat tube. Saddle is shaped instead of a rectangle.
  const railY=dh?.860:.923, railZ=seat[2]+.043;const clamp=[0,railY,railZ];tube(chassis,seat,[0,railY-.048,railZ-.008],.017,.016,black,'dropper outer body',18);tube(chassis,[0,railY-.057,railZ-.008],clamp,.012,.012,stanchion,'dropper stanchion',20);
  const saddleTopY=railY+.029;
  for(const S of [-1,1])curveTube(chassis,[[S*.021,railY+.003,railZ-.095],[S*.021,railY-.011,railZ-.021],[S*.040,railY+.010,railZ+.092]],.0035,steel,`saddle rail ${S}`,10);
  loft(chassis,[[[0,saddleTopY-.004,railZ-.119],.018,.007],[[0,saddleTopY,railZ-.054],.030,.011],[[0,saddleTopY+.006,railZ+.023],.062,.014],[[0,saddleTopY+.007,railZ+.098],.064,.012],[[0,saddleTopY+.004,railZ+.124],.036,.007]],black,'sculpted MTB saddle',18);
  // Stem & backswept handlebar, with actual center grip nodes for IK.
  const stemSteerer=[0,.066,.028],stemBar=[0,.087,-.024];tube(steeringGroup,[0,.017,.009],stemSteerer,.023,.020,black,'stem steerer clamp',20);loft(steeringGroup,[[stemSteerer,.023,.020],[[0,.078,.002],.018,.018],[stemBar,.019,.019]],black,'short MTB stem',16);
  const width=cfg.spec.barWidth/2, gL=[],gR=[];const gripPts=[];for(const S of [-1,1]){
    const pts=[stemBar,[S*.10,.092,-.020],[S*.19,.119,.005],[S*(width-.137),.133,.039],[S*width,.140,.069]];
    curveTube(steeringGroup,pts,.013,black,`backswept riser bar ${S}`,20);
    const inner=pts[3],outer=pts[4],center=mix(inner,outer,.5),gd=v(outer).sub(v(inner)).normalize();tube(steeringGroup,inner,outer,.016,.016,rubber,`rubber grip ${S}`,20);for(const p of [inner,outer]){const a=gd.clone().multiplyScalar(.004);tube(steeringGroup,v(p).sub(a),v(p).add(a),.018,.018,accent,`lock ring ${S}`,18)}
    const gp=new T.Object3D();gp.name=S<0?'left grip contact':'right grip contact';gp.position.copy(center);steeringGroup.add(gp);gripPts.push(gp);
    const leverBase=v(inner).add(new T.Vector3(-S*.025,-.012,-.017));roundJoint(steeringGroup,leverBase,[.023,.012,.014],black,`hydraulic master cylinder ${S}`);curveTube(steeringGroup,[leverBase.toArray(),[S*(width-.090),center.y-.020,center.z-.044],[S*(width-.045),center.y-.022,center.z-.030]],.004,steel,`brake lever ${S}`,10);
    const end=S<0?frontCal:rel([0,headBot[1]-.075,headBot[2]+.095]);if(S<0)curveTube(steeringGroup,[leverBase.toArray(),[-.12,.045,-.145],[-.055,-.038,-.088],[-span-.005,crownLeg.y-.018,crownLeg.z-.018],[-span-.010,stBottom.y,stBottom.z-.015],[-span-.008,frontCal.y+.045,frontCal.z-.022],frontCal.toArray()],.0025,black,'front brake hose on fork',24);else curveTube(steeringGroup,[leverBase.toArray(),[.12,.045,-.145],[.034,-.038,-.088],end.toArray()],.0025,black,'rear brake cockpit hose',18);
  }
  curveTube(chassis,[[.012,headBot[1]-.075,headBot[2]+.095],[-.031,headBot[1]-.17,headBot[2]+.18],[-.033,bb[1]+.052,bb[2]-.05],[-.046,pivot[1],pivot[2]+.015],[-.087,R-.004,rearZ-.135],rearCal.toArray()],.0025,black,'rear brake frame hose',24);
  // Drive line: choose a real cassette cog; fixed chainline in m shared with 32T ring and return pulleys.
  const gear=rearWheel.userData.gears.find(g=>g.teeth===(dh?21:28))||rearWheel.userData.gears[3],x=gear.x, teeth=32, ringR=.0127/(2*Math.sin(Math.PI/teeth));
  const crankGroup=grp(chassis,'crank rotation',bb);const spiderHoles=Array.from({length:4},(_,i)=>{const a=(i+.5)*Math.PI/2;return[Math.cos(a)*.040,Math.sin(a)*.040,.015]});extrudedCircular(crankGroup,ringR+.0025,.021,.003,spiderHoles,steel,'32T narrow-wide chainring',x,teeth);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;axisX(crankGroup,.005,.005,black,'chainring bolt',[x+.002,Math.sin(a)*.039,Math.cos(a)*.039],12)}
  axisX(crankGroup,.016,.168,black,'crank spindle',[0,0,0]);
  const crankLen=cfg.spec.crank;const leftPedal=grp(crankGroup,'left flat pedal',[-.119,-crankLen,0]),rightPedal=grp(crankGroup,'right flat pedal',[.119,crankLen,0]);
  for(const [S,ped,y] of [[-1,leftPedal,-crankLen],[1,rightPedal,crankLen]]){
    loft(crankGroup,[[[S*.079,0,0],.012,.019],[[S*.087,y*.45,0],.011,.016],[[S*.088,y,0],.013,.014]],black,`forged crank arm ${S}`,14);
    axisX(ped,.006,.070,steel,`pedal spindle ${S}`,[-S*.020,0,0],16);
    // Platform rails plus central body; visible openings and traction pins.
    part(ped,new T.BoxGeometry(.097,.013,.023),black,`pedal center ${S}`);for(const f of [-1,1]){part(ped,new T.BoxGeometry(.096,.014,.011),black,'pedal outer rail',[0,0,f*.043]);part(ped,new T.BoxGeometry(.010,.014,.073),black,'pedal side rail',[f*.043,0,0]);for(let i=-2;i<=2;i++)part(ped,new T.CylinderGeometry(.002,.002,.006,8),steel,'pedal pin',[i*.019,.008,f*.043])}
  }
  // 2D external tangent to two concentric pitch circles, closed guided return around derailleur jockey wheels.
  const rearC=new T.Vector2(rearZ,R),frontC=new T.Vector2(bb[2],bb[1]);
  // Tangents use signed radius: clockwise wheels +r, counterclockwise guide pulley -r.
  const tangent=(a,ar,b,br)=>{let D=b.clone().sub(a),L=D.length(),u=D.clone().divideScalar(L),k=(ar-br)/L,t=Math.sqrt(Math.max(0,1-k*k));const n=new T.Vector2(u.x*k-u.y*t,u.y*k+u.x*t);return[a.clone().addScaledVector(n,ar),b.clone().addScaledVector(n,br)]};
  const jockeyR=.022,J1=new T.Vector2(rearZ+.011,R-.127),J2=new T.Vector2(rearZ-.047,R-.199),top=tangent(frontC,ringR,rearC,gear.r),lo1=tangent(rearC,gear.r,J1,-jockeyR),lo2=tangent(J1,-jockeyR,J2,jockeyR),lo3=tangent(J2,jockeyR,frontC,ringR);
  const path=[];const addLine=(a,b)=>{let n=Math.ceil(a.distanceTo(b)/.006);for(let i=0;i<n;i++)path.push(a.clone().lerp(b,i/n))};const addArc=(center,r,a,b,dir)=>{const a0=Math.atan2(a.y-center.y,a.x-center.x);let delta=Math.atan2(b.y-center.y,b.x-center.x)-a0;while(dir*delta<0)delta+=dir*Math.PI*2;while(Math.abs(delta)>2*Math.PI)delta-=dir*Math.PI*2;let n=Math.max(2,Math.ceil(Math.abs(delta*r)/.006));for(let i=0;i<n;i++){let x=a0+delta*i/n;path.push(center.clone().add(new T.Vector2(Math.cos(x)*r,Math.sin(x)*r)))}};
  addLine(top[0],top[1]);addArc(rearC,gear.r,top[1],lo1[0],-1);addLine(...lo1);addArc(J1,jockeyR,lo1[1],lo2[0],1);addLine(...lo2);addArc(J2,jockeyR,lo2[1],lo3[0],-1);addLine(...lo3);addArc(frontC,ringR,lo3[1],top[0],-1);
  // Discrete chain plates every 12.7 mm approximated by resampling full closed pitch curve.
  let dist=[0];for(let i=1;i<=path.length;i++)dist.push(dist.at(-1)+path[(i-1)%path.length].distanceTo(path[i%path.length]));const L=dist.at(-1),links=2*Math.round(L/.0254),dg=new T.BoxGeometry(.009,.005,.0113),chain=new T.InstancedMesh(dg,steel,links);chain.name='closed chain plates';chain.castShadow=true;chain.receiveShadow=true;let ci=0;
  const sample=s=>{s=(s+L)%L;while(ci+1<dist.length-1&&dist[ci+1]<s)ci++;while(ci>0&&dist[ci]>s)ci--;return path[ci].clone().lerp(path[(ci+1)%path.length],(s-dist[ci])/Math.max(.000001,dist[ci+1]-dist[ci]))};
  const obj=new T.Object3D();for(let i=0;i<links;i++){const s=L*i/links,p=sample(s),q=sample(s+L/links),dz=q.x-p.x,dy=q.y-p.y;obj.position.set(x,p.y,p.x);obj.rotation.set(-Math.atan2(dy,dz),0,0);obj.updateMatrix();chain.setMatrixAt(i,obj.matrix)}chain.instanceMatrix.needsUpdate=true;chassis.add(chain);
  // Rear derailleur hanger and parallelogram cage, aligned to selected cog rather than fictional intersecting centerline.
  const j1=[x,J1.y,J1.x],j2=[x,J2.y,J2.x],hanger=[x,R-.035,rearZ+.023];tube(chassis,[.074,R-.014,rearZ+.009],hanger,.009,.010,brake,'rear derailleur hanger',12);tube(chassis,hanger,j1,.010,.013,black,'derailleur parallelogram housing',12);for(const S of [-1,1])tube(chassis,v(j1).add(new T.Vector3(S*.009,0,0)),v(j2).add(new T.Vector3(S*.009,0,0)),.007,.007,black,`derailleur cage ${S}`,10);for(const P of [j1,j2])axisX(chassis,jockeyR,.006,brake,'derailleur jockey pulley',P,16);
  const saddlePos=new T.Vector3(0,saddleTopY+.012,railZ+.028),bbPos=v(bb),leftGripLocal=gripPts[0].position.clone().add(v(headTop)),rightGripLocal=gripPts[1].position.clone().add(v(headTop));
  // API compatible with old buildBike. Additional anchors allow exact world coordinates under actual transforms.
  const meta={name:cfg.id,model:'mtb-r1',fictional:true,staticRearLinkage:true,BB:bbPos.toArray(),frontAxle:frontAx,rearAxle:rearAx,wheelbase:rearZ-frontZ,headAngle:cfg.spec.headAngle,chainstay:bbPos.distanceTo(v(rearAx)),gripWidth:gripPts[1].position.x-gripPts[0].position.x,chainline:x,forkAxisAngleToSteerer:Math.acos(T.MathUtils.clamp(axis.dot(d),-1,1))*180/Math.PI,chainLength:L,approxChainLinks:links,gearTeeth:gear.teeth,crankLen,brakeRotor:{front:frontWheel.userData.rotorRadius*2,rear:rearWheel.userData.rotorRadius*2}};
  root.userData.mtb=meta;
  const getContacts=(space='world')=>{root.updateWorldMatrix(true,true);const conv=o=>{const w=o.getWorldPosition(new T.Vector3());return space==='root'?root.worldToLocal(w):w};const saddleW=chassis.localToWorld(saddlePos.clone());const lp=leftPedal.localToWorld(new T.Vector3(0,.011,0)),rp=rightPedal.localToWorld(new T.Vector3(0,.011,0));return{leftGrip:conv(gripPts[0]),rightGrip:conv(gripPts[1]),leftPedal:conv(leftPedal),rightPedal:conv(rightPedal),leftPedalSurface:space==='root'?root.worldToLocal(lp):lp,rightPedalSurface:space==='root'?root.worldToLocal(rp):rp,saddle:space==='root'?root.worldToLocal(saddleW):saddleW,frontAxle:conv(frontWheel),rearAxle:conv(rearWheel)}};
  const updatePedals=()=>{leftPedal.rotation.x=-crankGroup.rotation.x;rightPedal.rotation.x=-crankGroup.rotation.x;};
  return {root,chassis,steeringGroup,frontWheel,rearWheel,crankGroup,leftPedal,rightPedal,leftGripLocal,rightGripLocal,saddlePos,bbPos,crankLen,steeringPivot:v(headTop),gripAnchors:gripPts,meta,getContacts,updatePedals};
}
