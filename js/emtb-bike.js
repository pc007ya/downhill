import * as T from 'three';
import {attachHandContacts} from './mtb-hand-contacts.js';

// Independent reference-based e-MTB game meshes; no OEM geometry or external bitmap assets. Right +X, up +Y, forward -Z. Dimensions in m.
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
function wheel(parent,name,R,W,rimM,materials,rear,discDia,cogsCount,rotorThickness=.0025){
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
  const spokeN=rear?32:28,halfN=spokeN/2,spokeGeo=new T.CylinderGeometry(.0009,.0009,1,5), spokes=new T.InstancedMesh(spokeGeo,steel,spokeN);spokes.name=`${spokeN} crossed spokes`;spokes.castShadow=true;let k=0;
  for(const S of [-1,1])for(let i=0;i<halfN;i++){let a=2*Math.PI*(i/halfN+(S===1?1/spokeN:0)),b=a+(i%2?1:-1)*.44;let A=new T.Vector3(S*half*.5,Math.cos(b)*.036,Math.sin(b)*.036),B=new T.Vector3(S*W*.20,Math.cos(a)*(rimR-.007),Math.sin(a)*(rimR-.007)),d=B.clone().sub(A);dummy.position.copy(A).lerp(B,.5);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());dummy.scale.set(1,d.length(),1);dummy.updateMatrix();spokes.setMatrixAt(k++,dummy.matrix)}spokes.instanceMatrix.needsUpdate=true;wheel.add(spokes);
  const RR=discDia/2000;const holes=[];for(let i=0;i<18;i++){const a=i/18*2*Math.PI;holes.push([Math.cos(a)*(RR-.012),Math.sin(a)*(RR-.012),.004])}
  extrudedCircular(wheel,RR,RR-.024,rotorThickness,holes,steel,'perforated brake rotor',-half+.008);
  for(let i=0;i<6;i++){let a=i/6*2*Math.PI;tube(wheel,[-half+.008, Math.cos(a)*.024, Math.sin(a)*.024],[-half+.008,Math.cos(a+.12)*(RR-.021),Math.sin(a+.12)*(RR-.021)],.008,.005,brake,`rotor spider ${i}`,6)}axisX(wheel,.021,.008,brake,'rotor lockring',[-half+.008,0,0]);
  // Gear-specific cassette radii use Shimano-like fictional 10–51 tooth sequence, exact gear identity not claimed.
  // Drive-side gear centers share wheel axle; no cogs placed off-axis.
  let gears=[];if(rear){const teeth=cogsCount===7?[34,28,24,21,18,15,12]:[52,44,38,32,28,24,21,18,16,14,12,10];for(let i=0;i<teeth.length;i++){let tooth=teeth[i],x=.039+i*(teeth.length===7?.0049:.00345);let pr=.0127/(2*Math.sin(Math.PI/tooth));extrudedCircular(wheel,pr+.0025,.016,.0018,[],i%3===0?brake:steel,`cassette ${tooth}T`,x,tooth);gears.push({x,r:pr,teeth:tooth})}axisX(wheel,.016,.011,black,'cassette lockring',[gears.at(-1).x+.003,0,0]);}
  wheel.userData={radius:R,rotorRadius:RR,rotorX:-half+.008,gears,rimRadius:rimR,tireWidth:W,axleHalfWidth:half};return wheel;
}
function curveTube(p,pts,r,m,name,segments=16){return part(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v)),segments,r,8,false),m,name)}
function coil(parent,a,b,R,r,turns,m){const A=v(a),D=v(b).sub(A),x=new T.Vector3(1,0,0),z=new T.Vector3().crossVectors(D.clone().normalize(),x).normalize();const points=[];for(let i=0;i<=turns*16;i++){const t=i/(turns*16),angle=t*turns*2*Math.PI;points.push(A.clone().addScaledVector(D,t).addScaledVector(x,R*Math.cos(angle)).addScaledVector(z,R*Math.sin(angle)))}return curveTube(parent,points,r,m,'helical coil spring',turns*16)}
function caliper(p,center,sideX,RR,matA,matB,name,sector=-1){const pos=v(center).add(new T.Vector3(sideX,RR*.72,sector*RR*.68));const a=part(p,new T.BoxGeometry(.035,.044,.027),matA,name,pos);a.rotation.x=-.76;axisX(p,.008,.038,matB,`${name} mounting`,pos);return pos}

// Soft-sided motor enclosure, profile points are Y/Z relative to the bottom bracket.
// The shape is modeled as a bevelled production-game shell, not measured Avinox/Specialized CAD.
function motorShell(parent,bb,M,name,pro){
  const q=pro?[[.043,-.083],[.075,-.043],[.074,.029],[.041,.081],[-.020,.077],[-.075,.037],[-.080,-.029],[-.045,-.077]]:[[.041,-.088],[.082,-.046],[.079,.035],[.044,.074],[-.026,.079],[-.068,.050],[-.078,-.037],[-.049,-.081]];
  const s=new T.Shape();const xy=q.map(([y,z])=>new T.Vector2(-z,y));const start=xy[0].clone().lerp(xy.at(-1),.5);s.moveTo(start.x,start.y);for(let i=0;i<xy.length;i++){let P=xy[i],N=xy[(i+1)%xy.length],end=P.clone().lerp(N,.5);s.quadraticCurveTo(P.x,P.y,end.x,end.y)}s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:.082,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.0065,bevelThickness:.0065,curveSegments:8});g.translate(0,0,-.041);const shell=part(parent,g,M,name,bb);shell.rotation.y=Math.PI/2;
  for(const S of [-1,1])axisX(parent,.020,.007,M,`${name} BB collar ${S}`,[S*.051,bb[1],bb[2]],24);return shell;
}
// Geometric design is derived from the two official product profiles and published datums.
export function buildEMTB(cfg){
  if(cfg.geometry!=='emtb-r02')throw Error('Unsupported e-MTB');
  const root=new T.Group();root.name=cfg.id;
  const chassis=grp(root,'main chassis'),px=cfg.build==='px',dh=false,RF=cfg.frontWheelRadius,RR=cfg.rearWheelRadius,W=cfg.tireWidth;
  const frame=mat(cfg.frameColor,.30,.59),accent=mat(cfg.accentColor,.36,.45),fork=mat(cfg.forkColor,.4,.40),stanchion=mat(cfg.stanchionColor,.15,.94),rubber=mat(0x15181b,.93,.01),black=mat(0x191d22,.46,.49),steel=mat(0xc2c8cd,.24,.88),brake=mat(0x3d4248,.34,.69),rimM=mat(cfg.rimColor,.31,.66),sidewall=mat(0x2b2e30,.82,.04),batteryPanel=mat(px?0x7d8184:0x514b2c,.50,.38),M={rubber,black,steel,brake,sidewall};
  const bb=[0,cfg.spec.bbHeight,.08],frontZ=bb[2]-cfg.spec.frontCenter,rearZ=frontZ+cfg.spec.wheelbase,hta=cfg.spec.headAngle*Math.PI/180,htlen=cfg.spec.headTube;
  const headTop=[0,bb[1]+cfg.spec.stack,bb[2]-cfg.spec.reach],headBot=[0,headTop[1]-htlen*Math.sin(hta),headTop[2]-htlen*Math.cos(hta)];
  // Project the documented mixed wheel axles onto the exact steering-axis normal; the effective rake may differ slightly from nominal 44mm due to rounded official dimensions/radius assumptions.
  const rake=(RF-headTop[1])*Math.cos(hta)-(frontZ-headTop[2])*Math.sin(hta);
  const seat=px?[0,.738,.167]:[0,.746,.174],topSeat=px?[0,.707,.159]:[0,.656,.156],pivot=px?[0,.409,.119]:[0,.407,.121],rocker=px?[0,.568,.119]:[0,.571,.109],upperRock=px?[0,.572,.199]:[0,.571,.192],shockRock=px?[0,.612,.084]:[0,.607,.074];
  loft(chassis,[[headBot,.039,.041],[mix(headBot,headTop,.5).toArray(),.035,.036],[headTop,.030,.030]],frame,'ovalled head tube',22);
  if(px){
   // Slim PX downtube; rounded motor transition and a distinct top-tube break/gusset.
   loft(chassis,[[[0,headBot[1]+.014,headBot[2]+.024],.035,.060],[[0,.780,-.294],.044,.050],[[0,.601,-.184],.046,.051],[[0,.467,-.075],.044,.054],[[0,.406,-.015],.045,.057],[[0,.375,.047],.043,.043]],frame,'PX integrated battery down tube',18);
   loft(chassis,[[[0,headTop[1]-.023,headTop[2]+.033],.030,.033],[[0,.858,-.236],.024,.024],[[0,.790,-.087],.024,.021],[[0,.755,.006],.021,.020],[topSeat,.022,.022]],frame,'PX kinked sloping top tube',16);
   loft(chassis,[[[0,.398,.111],.034,.038],[[0,.473,.116],.031,.030],[[0,.544,.119],.024,.030],[[0,.628,.141],.023,.023],[seat,.021,.022]],frame,'PX curved seat tube',20);
  }else{
   // Levo 4 battery is noticeably bulkier; head transition and lower frame shield fuller than PX.
   loft(chassis,[[[0,headBot[1]+.021,headBot[2]+.036],.045,.066],[[0,.791,-.292],.055,.069],[[0,.628,-.187],.057,.066],[[0,.470,-.087],.055,.064],[[0,.408,-.032],.051,.062],[[0,.376,.052],.043,.049]],frame,'Levo side-entry battery down tube',20);
   loft(chassis,[[[0,headTop[1]-.021,headTop[2]+.029],.033,.034],[[0,.878,-.234],.029,.027],[[0,.793,-.077],.023,.023],[[0,.719,.053],.020,.021],[topSeat,.023,.025]],frame,'Levo long tapered top tube',18);
   loft(chassis,[[[0,.397,.115],.038,.036],[[0,.488,.127],.028,.034],[[0,.578,.135],.024,.027],[[0,.658,.158],.024,.023],[seat,.022,.022]],frame,'Levo raked seat tube',18);
   // Side entry hatch seam with subtle visible elongated inset along drive-side face.
   curveTube(chassis,[[.052,.768,-.277],[.058,.632,-.181],[.056,.487,-.097],[.050,.437,-.061]],.0019,batteryPanel,'Levo battery access seam',20);
  }
  const htAxis=v(headBot).sub(v(headTop)).normalize();tube(chassis,v(headTop).addScaledVector(htAxis,.004),v(headTop).addScaledVector(htAxis,-.009),.026,.026,black,'integrated upper headset cap',24);tube(chassis,v(headBot).addScaledVector(htAxis,-.004),v(headBot).addScaledVector(htAxis,.009),.029,.029,black,'integrated lower headset cap',24);roundJoint(chassis,topSeat,[.024,.025,.028],frame,'seat cluster blend');
  motorShell(chassis,bb,black,px?'PX compact Avinox motor housing':'Levo 3.1 motor housing',px);
  // Top tube inset control display and charge port, both original textured-free game geometry.
  const disp=[0,headTop[1]-.041,headTop[2]+.080];let dash=part(chassis,new T.BoxGeometry(.029,.007,.058),black,px?'2-inch OLED display game detail':'2.2-inch TCU display game detail',disp);dash.rotation.x=.47;let dashScreen=part(chassis,new T.BoxGeometry(.022,.002,.041),mat(0x32484b,.23,.45),'display glass',[0,disp[1]+.004,disp[2]]);dashScreen.rotation.x=.47;
  if(px){axisX(chassis,.012,.006,black,'charge port cover',[-.048,.437,-.055],20);curveTube(chassis,[[.016,.523,-.065],[.024,.555,-.098],[.024,.585,-.115],[.006,.585,-.104],[-.026,.563,-.066],[-.025,.506,-.033],[-.005,.479,-.019]],.0045,black,'bottle cage rail',24)}
  else axisX(chassis,.011,.006,black,'charge port cover',[-.050,.440,-.054],20);
  const rearAx=[0,RR,rearZ],rearPv=px?[0,RR+.038,rearZ-.030]:[0,RR+.039,rearZ-.032],rearHalf=.094;
  for(const S of [-1,1]){
    const b=side(pivot,S*.032),e=side(rearAx,S*rearHalf),p=side(rearPv,S*.095),u=side(upperRock,S*.049);
    // Motorcycle-like thick battery shell must not be used as the chainstay; narrow yoke follows motor/ring clearance, then flares around tyre.
    loft(chassis,[[b,.010,.017],[[S*.043,pivot[1]-.022,bb[2]+.066],.0045,.018],[[S*.050,pivot[1]-.045,bb[2]+.095],.006,.017],[[S*.088,RR+.002,bb[2]+.169],.010,.020],[[S*.100,RR+.003,rearZ-.112],.011,px?.019:.022],[e,.009,.018]],frame,`chainstay ${S}`,14);
    loft(chassis,[[u,.013,.016],[[S*.085,T.MathUtils.lerp(u[1],p[1],.31),T.MathUtils.lerp(u[2],p[2],.31)],.012,px?.015:.018],[[S*.101,T.MathUtils.lerp(u[1],p[1],.82),T.MathUtils.lerp(u[2],p[2],.82)],.010,.015],[p,.009,.016]],frame,`seatstay ${S}`,14);
    loft(chassis,[[p,.009,.017],[mix(p,e,.5).toArray(),.008,.015],[e,.009,.016]],frame,`rear dropout ${S}`,14);
    // Short distinctive low-horizontal rocker: Levo has elongated carbon extension; PX compact black two-bolt link.
    loft(chassis,[[side(rocker,S*.035),.011,.017],[[S*.043,rocker[1]+(px?.010:.002),T.MathUtils.lerp(rocker[2],upperRock[2],.5)],.009,px?.013:.014],[u,.008,.015]],black,`rocker lever ${S}`,14);
    tube(chassis,side(rocker,S*.031),side(shockRock,S*.024),.009,.009,black,`shock yoke extension ${S}`,12);
    for(const [name,c] of [['main pivot',b],['dropout pivot',p],['rocker frame pin',side(rocker,S*.036)],['rocker seatstay pin',u]])axisX(chassis,.012,.009,black,`${name} ${S}`,c,18);
    axisX(chassis,.012,.014,black,`axle cap ${S}`,e,18);axisX(chassis,.009,.027,steel,`rear hub endcap ${S}`,[S*.082,RR,rearZ],18);
  }
  axisX(chassis,.012,.076,black,'through main pivot',pivot,24);
  // Fix shock eye-to-eye to published 210mm; front projection picked from actual profile.
  const nominalFixed=v(px?[0,.734,-.091]:[0,.745,-.092]),fo=v(shockRock).sub(nominalFixed).normalize(),shockEnd=shockRock,shockFrame=v(shockEnd).addScaledVector(fo,-cfg.spec.shockLength).toArray();
  const q1=mix(shockFrame,shockEnd,.16),q2=mix(shockFrame,shockEnd,.59),q3=mix(shockFrame,shockEnd,.90);
  for(const S of [-1,1]){loft(chassis,[[[S*.023,shockFrame[1]+.054,shockFrame[2]-.003],.009,.026],[side(shockFrame,S*.020),.008,.016]],frame,`carbon shock lug ${S}`,12)}
  for(const [name,p] of [['shock frame eye',shockFrame],['shock rocker eye',shockEnd]]){axisX(chassis,.014,.036,brake,name,p,20);for(const S of [-1,1])axisX(chassis,.008,.006,steel,`${name} pin ${S}`,v(p).add(new T.Vector3(S*.020,0,0)),14)}
  tube(chassis,shockFrame,q2,.020,.020,black,'shock damper body',20);tube(chassis,q2,shockEnd,.009,.009,stanchion,'shock shaft',16);tube(chassis,q1,q2,px?.022:.026,.022,brake,'air sleeve',20);
  tube(chassis,v(q1).add(new T.Vector3(.0,-.026,-.004)),v(q2).add(new T.Vector3(0,-.026,-.004)),.012,.012,black,'Float X piggyback reservoir',16);roundJoint(chassis,v(q1).add(new T.Vector3(0,-.026,-.004)),[.011,.011,.011],mat(0x3567a0), 'shock adjuster');
  const rearWheel=wheel(root,'rear wheel',RR,W,rimM,M,true,cfg.spec.rotorRear,12,cfg.spec.rotorThickness);rearWheel.position.copy(v(rearAx));const rearCal=caliper(chassis,rearAx,rearWheel.userData.rotorX,cfg.spec.rotorRear/2000,black,steel,'rear hydraulic caliper');
  // Steerer is tilted. Existing game sets rotation.y on this group; helper uses actual matrix so grip follows current transform.
  const steeringGroup=grp(chassis,'steering group',headTop);const rel=p=>v(p).sub(v(headTop));const frontAx=[0,RF,frontZ],ax=rel(frontAx),frontHalf=.056,span=.062;
  const axis=v(headBot).sub(v(headTop)).normalize();const elong=rel(headBot).addScaledVector(axis,.019),offset=new T.Vector3(0,Math.cos(hta)*rake,-Math.sin(hta)*rake); // constant rake from steering axis
  const crown=elong.clone();const crownLeg=crown.clone().add(offset);const legEnd=ax.clone().add(new T.Vector3(0,0,0));
  const d=legEnd.clone().sub(crownLeg).normalize();const stBottom=crownLeg.clone().lerp(legEnd,px?.43:.45);
  tube(steeringGroup,[0,0,0],crown,.021,.021,steel,'steerer',18);
  loft(steeringGroup,[[[-span,crownLeg.y,crownLeg.z],.018,.018],[[0,crown.y,crown.z],.022,.025],[[span,crownLeg.y,crownLeg.z],.018,.018]],fork,'lower fork crown',12);
  for(const S of [-1,1]){
    const upperY=.060,upperZ=stBottom.z+(upperY-stBottom.y)*d.z/d.y;const start=dh?new T.Vector3(S*span,upperY,upperZ):new T.Vector3(S*span,crownLeg.y,crownLeg.z);const mid=new T.Vector3(S*span,stBottom.y,stBottom.z);const end=new T.Vector3(S*span,ax.y,ax.z);
    tube(steeringGroup,start,mid,px?.018:.019,px?.018:.019,stanchion,`straight stanchion ${S}`,20);
    tube(steeringGroup,mid,end,dh?.025:.024,.021,fork,`fork lower ${S}`,18);const a=d.clone().multiplyScalar(.008);tube(steeringGroup,mid.clone().sub(a),mid.clone().add(a),.027,.027,black,`dust seal ${S}`,18);
    axisX(steeringGroup,.016,.021,fork,`front dropout ${S}`,[S*frontHalf,ax.y,ax.z],20);axisX(steeringGroup,.011,.024,steel,`through axle cap ${S}`,[S*frontHalf,ax.y,ax.z],20);
  }
  if(dh){const y=.052,z=stBottom.z+(y-stBottom.y)*d.z/d.y;loft(steeringGroup,[[[-span,y,z],.019,.018],[[0,y,y*Math.cos(hta)/Math.sin(hta)],.024,.019],[[span,y,z],.019,.018]],fork,'upper fork crown',12);}
  const archLeg=stBottom.clone().lerp(ax,.035),arch=[[-span,archLeg.y,archLeg.z],[-.049,ax.y+RF+.002,ax.z+.110],[0,ax.y+RF+.008,ax.z+.115],[.049,ax.y+RF+.002,ax.z+.110],[span,archLeg.y,archLeg.z]];
  curveTube(steeringGroup,arch,.010,fork,'curved fork arch',24);
  // Short curved mudguard above the tyre, present in both official side references. Swept surface rather than flat panel.
  const fPos=[],fIdx=[],fN=24,fRadius=RF+.012;for(let i=0;i<=fN;i++){const t=i/fN,a=-.24+t*.92,w=(W+.020)*(.82+.18*Math.sin(Math.PI*t))/2;for(let k=0;k<2;k++){const x=(k===0?-1:1)*w;fPos.push(x,ax.y+Math.cos(a)*fRadius,ax.z+Math.sin(a)*fRadius)}if(i<fN){let k=i*2;fIdx.push(k,k+1,k+2,k+1,k+3,k+2)}}const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(fPos,3));fg.setIndex(fIdx);fg.computeVertexNormals();const fmat=black.clone();fmat.side=T.DoubleSide;part(steeringGroup,fg,fmat,'curved front mudguard');

  const frontWheel=wheel(steeringGroup,'front wheel',RF,W,rimM,M,false,cfg.spec.rotorFront,12,cfg.spec.rotorThickness);frontWheel.position.copy(ax);const frontCal=caliper(steeringGroup,ax,frontWheel.userData.rotorX,cfg.spec.rotorFront/2000,black,steel,'front hydraulic caliper',1);
  tube(steeringGroup,[-span-.013,ax.y+.055,ax.z+.043],v(frontCal).add(new T.Vector3(-.012,0,0)),.008,.008,brake,'front caliper fork mount',10);
  tube(chassis,[-rearHalf-.006,RR+.024,rearZ-.040],v(rearCal).add(new T.Vector3(-.012,0,0)),.008,.008,brake,'rear caliper frame mount',10);
  // Dropper post aligned with straight top portion of seat tube. Saddle is shaped instead of a rectangle.
  const railY=px?.970:.992, railZ=seat[2]+.070;const clamp=[0,railY,railZ],postA=mix(seat,clamp,px?.48:.44),postB=mix(seat,clamp,px?.44:.40);tube(chassis,seat,postA,.017,.016,black,'dropper outer body',18);tube(chassis,postB,clamp,.012,.012,px?black:stanchion,'dropper stanchion',20);const collarDir=v(clamp).sub(v(seat)).normalize().multiplyScalar(.007);tube(chassis,postA.clone().sub(collarDir),postA.clone().add(collarDir),.019,.019,black,'dropper collar',20);
  const saddleTopY=railY+.029;
  for(const S of [-1,1])curveTube(chassis,[[S*.021,railY+.003,railZ-.095],[S*.021,railY-.011,railZ-.021],[S*.040,railY+.010,railZ+.092]],.0035,steel,`saddle rail ${S}`,10);
  loft(chassis,[[[0,saddleTopY-.004,railZ-.119],.018,.007],[[0,saddleTopY,railZ-.054],.030,.011],[[0,saddleTopY+.006,railZ+.023],.062,.014],[[0,saddleTopY+.007,railZ+.098],.064,.012],[[0,saddleTopY+.004,railZ+.124],.036,.007]],black,'sculpted MTB saddle',18);
  // Stem & backswept handlebar, with actual center grip nodes for IK.
  const stemSteerer=[0,.066,.028],stemBar=[0,.083,.028-cfg.spec.stemLength];tube(steeringGroup,[0,.017,.009],stemSteerer,.023,.020,black,'stem steerer clamp',20);loft(steeringGroup,[[stemSteerer,.023,.020],[mix(stemSteerer,stemBar,.5).toArray(),.018,.018],[stemBar,.019,.019]],black,'short MTB stem',16);
  const width=cfg.spec.barWidth/2, gL=[],gR=[];const gripPts=[];for(const S of [-1,1]){
    const base=stemBar[1],rise=cfg.spec.barRise;const pts=[stemBar,[S*.10,base+.004,stemBar[2]+.004],[S*.19,base+rise*.62,stemBar[2]+.030],[S*(width-.133),base+rise*.86,stemBar[2]+.052],[S*width,base+rise,stemBar[2]+.072]];
    curveTube(steeringGroup,pts,.013,black,`backswept riser bar ${S}`,20);
    const inner=pts[3],outer=pts[4],center=mix(inner,outer,.5),gd=v(outer).sub(v(inner)).normalize();tube(steeringGroup,inner,outer,.016,.016,rubber,`rubber grip ${S}`,20);for(const p of [inner,outer]){const a=gd.clone().multiplyScalar(.004);tube(steeringGroup,v(p).sub(a),v(p).add(a),.018,.018,accent,`lock ring ${S}`,18)}
    const gp=new T.Object3D();gp.name=S<0?'left grip contact':'right grip contact';gp.position.copy(center);steeringGroup.add(gp);gripPts.push(gp);
    const leverBase=v(inner).add(new T.Vector3(-S*.025,-.012,-.017));roundJoint(steeringGroup,leverBase,[.023,.012,.014],black,`hydraulic master cylinder ${S}`);curveTube(steeringGroup,[leverBase.toArray(),[S*(width-.090),center.y-.020,center.z-.044],[S*(width-.045),center.y-.022,center.z-.030]],.004,steel,`brake lever ${S}`,10);
    const end=S<0?frontCal:rel([0,headBot[1]-.075,headBot[2]+.095]);if(S<0)curveTube(steeringGroup,[leverBase.toArray(),[-.12,.045,-.145],[-.055,-.038,-.088],[-span-.005,crownLeg.y-.018,crownLeg.z-.018],[-span-.010,stBottom.y,stBottom.z-.015],[-span-.008,frontCal.y+.045,frontCal.z-.022],frontCal.toArray()],.0025,black,'front brake hose on fork',24);else curveTube(steeringGroup,[leverBase.toArray(),[.12,.045,-.145],[.034,-.038,-.088],end.toArray()],.0025,black,'rear brake cockpit hose',18);
  }
  curveTube(chassis,[[.012,headBot[1]-.075,headBot[2]+.095],[-.031,headBot[1]-.17,headBot[2]+.18],[-.033,bb[1]+.052,bb[2]-.05],[-.046,pivot[1],pivot[2]+.015],[-.087,RR-.004,rearZ-.135],rearCal.toArray()],.0025,black,'rear brake frame hose',24);
  // Drive line: choose a real cassette cog; fixed chainline in m shared with 32T ring and return pulleys.
  const gear=rearWheel.userData.gears.find(g=>g.teeth===24)||rearWheel.userData.gears[5],x=gear.x, teeth=cfg.spec.ring, ringR=.0127/(2*Math.sin(Math.PI/teeth));
  const crankGroup=grp(chassis,'crank rotation',bb);const spiderHoles=Array.from({length:4},(_,i)=>{const a=(i+.5)*Math.PI/2;return[Math.cos(a)*.040,Math.sin(a)*.040,.015]});extrudedCircular(crankGroup,ringR+.0025,.021,.003,spiderHoles,brake,`${teeth}T narrow-wide chainring`,x,teeth);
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
  const rearC=new T.Vector2(rearZ,RR),frontC=new T.Vector2(bb[2],bb[1]);
  // Tangents use signed radius: clockwise wheels +r, counterclockwise guide pulley -r.
  const tangent=(a,ar,b,br)=>{let D=b.clone().sub(a),L=D.length(),u=D.clone().divideScalar(L),k=(ar-br)/L,t=Math.sqrt(Math.max(0,1-k*k));const n=new T.Vector2(u.x*k-u.y*t,u.y*k+u.x*t);return[a.clone().addScaledVector(n,ar),b.clone().addScaledVector(n,br)]};
  const jockeyR=.022,J1=new T.Vector2(rearZ+.011,RR-.127),J2=new T.Vector2(rearZ-.047,RR-.199),top=tangent(frontC,ringR,rearC,gear.r),lo1=tangent(rearC,gear.r,J1,-jockeyR),lo2=tangent(J1,-jockeyR,J2,jockeyR),lo3=tangent(J2,jockeyR,frontC,ringR);
  const path=[];const addLine=(a,b)=>{let n=Math.ceil(a.distanceTo(b)/.006);for(let i=0;i<n;i++)path.push(a.clone().lerp(b,i/n))};const addArc=(center,r,a,b,dir)=>{const a0=Math.atan2(a.y-center.y,a.x-center.x);let delta=Math.atan2(b.y-center.y,b.x-center.x)-a0;while(dir*delta<0)delta+=dir*Math.PI*2;while(Math.abs(delta)>2*Math.PI)delta-=dir*Math.PI*2;let n=Math.max(2,Math.ceil(Math.abs(delta*r)/.006));for(let i=0;i<n;i++){let x=a0+delta*i/n;path.push(center.clone().add(new T.Vector2(Math.cos(x)*r,Math.sin(x)*r)))}};
  addLine(top[0],top[1]);addArc(rearC,gear.r,top[1],lo1[0],-1);addLine(...lo1);addArc(J1,jockeyR,lo1[1],lo2[0],1);addLine(...lo2);addArc(J2,jockeyR,lo2[1],lo3[0],-1);addLine(...lo3);addArc(frontC,ringR,lo3[1],top[0],-1);
  // Discrete chain plates every 12.7 mm approximated by resampling full closed pitch curve.
  let dist=[0];for(let i=1;i<=path.length;i++)dist.push(dist.at(-1)+path[(i-1)%path.length].distanceTo(path[i%path.length]));const L=dist.at(-1),links=2*Math.round(L/.0254),dg=new T.BoxGeometry(.009,.005,.0113),chain=new T.InstancedMesh(dg,steel,links);chain.name='closed chain plates';chain.castShadow=true;chain.receiveShadow=true;let ci=0;
  const sample=s=>{s=(s+L)%L;while(ci+1<dist.length-1&&dist[ci+1]<s)ci++;while(ci>0&&dist[ci]>s)ci--;return path[ci].clone().lerp(path[(ci+1)%path.length],(s-dist[ci])/Math.max(.000001,dist[ci+1]-dist[ci]))};
  const obj=new T.Object3D();for(let i=0;i<links;i++){const s=L*i/links,p=sample(s),q=sample(s+L/links),dz=q.x-p.x,dy=q.y-p.y;obj.position.set(x,p.y,p.x);obj.rotation.set(-Math.atan2(dy,dz),0,0);obj.updateMatrix();chain.setMatrixAt(i,obj.matrix)}chain.instanceMatrix.needsUpdate=true;chassis.add(chain);
  // Rear derailleur hanger and parallelogram cage, aligned to selected cog rather than fictional intersecting centerline.
  const j1=[x,J1.y,J1.x],j2=[x,J2.y,J2.x],hanger=[x,RR-.035,rearZ+.023];tube(chassis,[.074,RR-.014,rearZ+.009],hanger,.009,.010,brake,'rear derailleur hanger',12);tube(chassis,hanger,j1,.010,.013,black,'derailleur parallelogram housing',12);for(const S of [-1,1])tube(chassis,v(j1).add(new T.Vector3(S*.009,0,0)),v(j2).add(new T.Vector3(S*.009,0,0)),.007,.007,black,`derailleur cage ${S}`,10);for(const P of [j1,j2])axisX(chassis,jockeyR,.006,brake,'derailleur jockey pulley',P,16);
  const saddlePos=new T.Vector3(0,saddleTopY+.012,railZ+.028),bbPos=v(bb),leftGripLocal=gripPts[0].position.clone().add(v(headTop)),rightGripLocal=gripPts[1].position.clone().add(v(headTop));
  // API compatible with old buildBike. Additional anchors allow exact world coordinates under actual transforms.
  const meta={name:cfg.id,model:'emtb-r02',illustrative:true,manufacturerCAD:false,staticRearLinkage:true,frontWheelRadius:RF,rearWheelRadius:RR,official:cfg.spec,headTop:headTop,headBottom:headBot,geometryReach:bb[2]-headTop[2],geometryStack:headTop[1]-bb[1],nominalRake:0.044,effectiveRake:rake,shockLength:v(shockFrame).distanceTo(v(shockEnd)),chainring:teeth,BB:bbPos.toArray(),frontAxle:frontAx,rearAxle:rearAx,wheelbase:rearZ-frontZ,headAngle:cfg.spec.headAngle,chainstay:bbPos.distanceTo(v(rearAx)),gripWidth:gripPts[1].position.x-gripPts[0].position.x,chainline:x,forkAxisAngleToSteerer:Math.acos(T.MathUtils.clamp(axis.dot(d),-1,1))*180/Math.PI,chainLength:L,approxChainLinks:links,gearTeeth:gear.teeth,crankLen,brakeRotor:{front:frontWheel.userData.rotorRadius*2,rear:rearWheel.userData.rotorRadius*2}};
  root.userData.mtb=meta;
  const getContacts=(space='world')=>{root.updateWorldMatrix(true,true);const conv=o=>{const w=o.getWorldPosition(new T.Vector3());return space==='root'?root.worldToLocal(w):w};const saddleW=chassis.localToWorld(saddlePos.clone());const lp=leftPedal.localToWorld(new T.Vector3(0,.011,0)),rp=rightPedal.localToWorld(new T.Vector3(0,.011,0));return{leftGrip:conv(gripPts[0]),rightGrip:conv(gripPts[1]),leftPedal:conv(leftPedal),rightPedal:conv(rightPedal),leftPedalSurface:space==='root'?root.worldToLocal(lp):lp,rightPedalSurface:space==='root'?root.worldToLocal(rp):rp,saddle:space==='root'?root.worldToLocal(saddleW):saddleW,frontAxle:conv(frontWheel),rearAxle:conv(rearWheel)}};
  const updatePedals=()=>{leftPedal.rotation.x=-crankGroup.rotation.x;rightPedal.rotation.x=-crankGroup.rotation.x;};
  return attachHandContacts({root,chassis,steeringGroup,frontWheel,rearWheel,crankGroup,leftPedal,rightPedal,leftGripLocal,rightGripLocal,saddlePos,bbPos,crankLen,steeringPivot:v(headTop),gripAnchors:gripPts,frontWheelRadius:RF,rearWheelRadius:RR,meta,getContacts,updatePedals});
}
