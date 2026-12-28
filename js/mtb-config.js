// Original fictional game bikes, dimensioned in meters. Not OEM or manufacturing specifications.
export const NEW_MTB_BIKES = Object.freeze([
  {
    id:'ridge-enduro-170', name:'Ridge Enduro 170', tag:'全避震耐力登山車',
    desc:'29 吋輪組、單肩前叉、四連桿後三角與氣壓避震。',
    geometry:'mtb-r1', type:'full-sus', build:'enduro', dualCrown:false,
    frameColor:'#73978f', accentColor:'#d89a43', forkColor:'#25383c', stanchionColor:'#c8a156', rimColor:'#25272a',
    tireWidth:0.064, wheelRadius:0.372, baseCruiseSpeed:20.2, maxSpeed:31.0, handling:0.96, suspensionSoftness:1.16,
    stats:{suspension:89,speed:87,handling:91},
    spec:{wheelbase:1.252, chainstay:0.445, headAngle:64, frontTravel:170, rearTravel:165, crank:0.165, barWidth:0.780, rotorFront:203, rotorRear:203}
  },
  {
    id:'summit-dh-200', name:'Summit DH 200', tag:'雙肩重力下坡車',
    desc:'27.5 吋輪組、雙肩前叉、四連桿後三角與線圈避震。',
    geometry:'mtb-r1', type:'downhill', build:'dh', dualCrown:true,
    frameColor:'#613d64', accentColor:'#ead3a5', forkColor:'#23272d', stanchionColor:'#b5aca0', rimColor:'#272b35',
    tireWidth:0.068, wheelRadius:0.355, baseCruiseSpeed:21.8, maxSpeed:32.8, handling:0.91, suspensionSoftness:1.32,
    stats:{suspension:98,speed:95,handling:79},
    spec:{wheelbase:1.278, chainstay:0.446, headAngle:63, frontTravel:200,rearTravel:200,crank:0.160,barWidth:0.800,rotorFront:220,rotorRear:203}
  }
]);
