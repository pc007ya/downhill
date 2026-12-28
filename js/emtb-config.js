// Independently built visual interpretations of two owner-requested commercial bicycles.
// Manufacturer's published base geometries cited in QA; no OEM CAD or source images embedded.
export const NEW_EMTB_BIKES=Object.freeze([
 {
   id:'sworks-turbo-levo-4',name:'S-Works Turbo Levo 4',tag:'全功率電動林道車・S3',
   desc:'Laurel Green Metallic｜前 29、後 27.5 吋，前 160 / 後 150 mm；虛擬電輔。',
   geometry:'emtb-r02',type:'full-sus',build:'levo4',electric:true,dualCrown:false,
   frameColor:'#746b3c',accentColor:'#bca36b',forkColor:'#202125',stanchionColor:'#c6a45d',rimColor:'#24262a',
   tireWidth:.061, wheelRadius:.3795,frontWheelRadius:.3795,rearWheelRadius:.356,
   baseCruiseSpeed:20.8,maxSpeed:31.3,handling:.97,suspensionSoftness:1.12,
   stats:{suspension:89,speed:88,handling:91},
   spec:{size:'S3',trim:'S-Works Turbo Levo 4',color:'Laurel Green Metallic',wheelbase:1.223,frontCenter:.789,chainstay:.435,headAngle:64.5,headTube:.103,reach:.455,stack:.626,bbHeight:.350,frontTravel:160,rearTravel:150,shockLength:.210,shockStroke:.055,crank:.160,barWidth:.800,barRise:.055,stemLength:.040,rotorFront:220,rotorRear:200,rotorThickness:.002,ring:34,batteryWh:840,driveUnit:'Specialized 3.1 S-Works',source:'https://www.specialized.com/us/en/s-works-turbo-levo-4/p/4291509'}
 },
 {
   id:'amflow-px-carbon-pro',name:'Amflow PX Carbon Pro',tag:'輕量電動林道車・M',
   desc:'Moonstone Grey｜前 29、後 27.5 吋，前 160 / 後 150 mm；虛擬電輔。',
   geometry:'emtb-r02',type:'full-sus',build:'px',electric:true,dualCrown:false,
   frameColor:'#a8adb0',accentColor:'#20242a',forkColor:'#16191d',stanchionColor:'#c29e54',rimColor:'#22262a',
   tireWidth:.0635,wheelRadius:.3692,frontWheelRadius:.3692,rearWheelRadius:.356,
   baseCruiseSpeed:20.6,maxSpeed:31.1,handling:1.02,suspensionSoftness:1.10,
   stats:{suspension:88,speed:88,handling:94},
   spec:{size:'M',trim:'PX Carbon Pro',color:'Moonstone Grey',wheelbase:1.2313,frontCenter:.7931,chainstay:.438,headAngle:64.2,headTube:.109,reach:.455,stack:.6221,bbHeight:.3455,frontTravel:160,rearTravel:150,shockLength:.210,shockStroke:.055,crank:.155,barWidth:.800,barRise:.040,stemLength:.035,rotorFront:203,rotorRear:203,rotorThickness:.0025,ring:38,batteryWh:700,driveUnit:'Avinox M2S',source:'https://www.amflowbikes.com/global/px-carbon/specs?from=site-nav&set_region=OR'}
 }
]);
