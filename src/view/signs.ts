import * as T from 'three'
import type {V4} from './mesh'
const names=[
 '온유약국','모퉁이 식당','하늘공인중개사','디딤 정형외과','삼성문고','어제의 빵','솔담 한의원',
 '서울이발소','오후 커피','역삼 사진관','한강 세탁소','가온 안경','모아 금융','푸른빛 치과',
 '한낮 마켓','달맞이 미용실','심야 국수','선릉 냉면','열두시 분식','은하 수선','테헤란 꽃집',
 '다온 이비인후과','한빛 영어','소리 전자','마루 한식당','도담 인쇄','정원 베이커리','시계 공방',
 '어느 날 서점','구름 세무사','보통의 샌드위치','점심의 발견','삼성 부동산','영동 자동차',
 '리듬 스튜디오','차림 도시락','서림 산부인과','처음 내과','선릉 만두','대치 반점'
]
const tones=[['#017653','#eeffdb'],['#85292b','#fee9ad'],['#173953','#ffbb42'],['#eff4ec','#327890'],['#1c386b','#f8f3e8'],['#f0cb9a','#783616'],['#e3dcd5','#30674d'],['#8b4942','#fffce4'],['#253636','#f6fff4'],['#e9e2d5','#234134'],['#26598b','#fafdff'],['#fcfbf6','#2b343d']]
const corporate=['해오름 자산','유진미래관','가람타워','서울산업개발','역삼플라자','주안금융센터','한빛네트웍스','스튜디오 서림','삼성 메트로','담원빌딩','선릉연구소','미래의 도시']
const white='#fffef4'
export class Signs {
 readonly canvas=document.createElement('canvas')
 readonly ctx:CanvasRenderingContext2D
 readonly map:T.CanvasTexture
 readonly material:T.MeshBasicMaterial
 cells:V4[]=[]
 constructor(){
  const c=this.canvas;c.width=2048;c.height=2048
  this.ctx=c.getContext('2d')!
  this.map=new T.CanvasTexture(c)
  this.map.colorSpace=T.SRGBColorSpace;this.map.anisotropy=8
  this.material=new T.MeshBasicMaterial({map:this.map,vertexColors:true,side:T.DoubleSide,toneMapped:false})
  this.make()
 }
 private slot(key:number,x:number,y:number,w:number,h:number,bg:string){
  const c=this.ctx
  c.setTransform(1,0,0,1,x,y)
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  this.cells[key]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048]
  return c
 }
 uv(i:number){return this.cells[i]||this.cells[0]}
 private text(str:string,x:number,y:number,size:number,col=white,width=480,weight=760){
  const c=this.ctx
  c.font=weight+' '+size+'px Pretendard, "Noto Sans CJK KR",sans-serif'
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=col
  c.fillText(str,x,y,width)
 }
 private line(x0:number,y0:number,x1:number,y1:number,w:number,col=white){
  const c=this.ctx;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=col;c.stroke()
 }
 private dot(x:number,y:number,r:number,col:string){const c=this.ctx;c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill()}
 private make(){
  for(let i=0;i<56;i++){
   const [bg,ink]=tones[i%tones.length]
   const c=this.slot(i,(i%8)*256,Math.floor(i/8)*80,256,80,i<40?bg:'#203442')
   if(i<40){
    this.text(names[i],128,40,i%3===2?38:43,ink,224)
    if(i%4===0){this.line(9,8,247,8,2,ink);this.line(9,72,247,72,2,ink)}
   }else{
    const company=corporate[(i-40)%corporate.length]
    c.fillStyle=i%2?'#f7a362':'#43b2d4'
    c.beginPath();c.moveTo(15,58);c.lineTo(30,21);c.lineTo(40,21);c.lineTo(25,58);c.fill()
    c.fillRect(35,35,12,23)
    this.text(company,151,39,35,'#f4f6f1',182)
   }
  }
  for(let i=0;i<30;i++){
   const name=['삼성','선릉','역삼'][Math.floor(i/10)],num=i%10+1
   const c=this.slot(60+i,(i%6)*340,560+Math.floor(i/6)*74,340,74,'#183341')
   c.fillStyle='#11a653';c.fillRect(0,0,340,7);this.dot(38,39,25,'#09a650')
   this.text('2',38,39,38)
   this.text(name+'역',124,40,38,white,114)
   this.text(['Samseong','Seolleung','Yeoksam'][Math.floor(i/10)],228,41,17,'#f6f9fa',89,620)
   this.dot(304,39,24,'#ffc025');this.text(String(num),304,40,34,'#21221e')
  }
  const roads=[
   ['선릉역','Seolleung Stn.','코엑스','COEX'],['역삼역','Yeoksam Stn.','선릉로','Seolleung-ro'],
   ['강남역','Gangnam Stn.','논현로','Nonhyeon-ro'],['삼성역','Samseong Stn.','영동대로','Yeongdong-daero'],
   ['잠실역','Jamsil Stn.','삼성로','Samseong-ro'],['선릉역','Seolleung Stn.','언주로','Eonju-ro']
  ]
  roads.forEach(([a,b,u,v],i)=>{
   const c=this.slot(100+i,(i%3)*680,930+Math.floor(i/3)*176,680,176,'#067559')
   c.lineWidth=4;c.strokeStyle=white;c.beginPath();c.roundRect(6,6,668,164,8);c.stroke()
   this.line(357,13,357,163,3)
   this.text(a,222,65,59,white,230);this.text(b,221,127,27,white,219,560)
   this.text(u,484,61,48,white,207);this.text(v,490,121,23,white,202,560)
   this.line(63,145,63,33,14);this.line(62,30,37,60,12);this.line(61,30,90,60,12)
   this.line(585,82,648,82,12);this.line(650,82,622,57,12);this.line(650,82,622,107,12)
  })
  for(let i=0;i<4;i++){
   const c=this.slot(110+i,i*510,1284,510,273,['#1442a2','#f16330','#13363a','#ebede2'][i])
   const ink=i===3?'#162c65':white
   this.text(['서울의 내일','오후의 온도','숨 쉬는 정원','도시를 잇다'][i],188,112,58,ink,324,880)
   this.text(['SEOUL   /   TOMORROW','14:17     SUNNY DAYS','GARDEN    ON    AIR','NEXT    GRID'][i],175,176,20,ink,292,610)
   c.save()
   for(let j=0;j<7;j++){
    c.lineWidth=7;c.strokeStyle=['#6de4d5','#ffe092','#88e5a4','#2a72d6'][i]
    c.beginPath();c.ellipse(466,132,68+j*8,54+j*22,.82,0,Math.PI*2);c.stroke()
   }
   c.restore()
  }
  for(let i=0;i<14;i++){
   const c=this.slot(120+i,i%7*292,1558+Math.floor(i/7)*90,292,90,i<7?'#1253a0':'#252e39')
   this.text(['테헤란로','영동대로','삼성로','선릉로','언주로','논현로','선릉로93길','삼성역','포스코사거리','선릉역','센터필드','역삼역','무역센터','서울버스'][i],146,33,42,white,260)
   this.text(['Teheran-ro','Yeongdong-daero','Samseong-ro','Seolleung-ro','Eonju-ro','Nonhyeon-ro','Seolleung-ro 93-gil','Samseong','POSCO','Seolleung','Centerfield','Yeoksam','Trade Center','SEOUL BUS'][i],146,69,19,'#cde4dc',248,520)
   c.strokeStyle=white;c.lineWidth=2;c.strokeRect(5,5,282,80)
  }
  for(let i=0;i<8;i++){
   const bg=['#eff4f3','#162c53','#163337','#ffbf29','#4f7084','#337557','#2846ac','#112d46'][i]
   const c=this.slot(140+i,256*i,1740,256,306,bg)
   if(i===0){
    this.dot(128,145,114,'#be2920');this.dot(128,145,91,'white')
    this.text('50',128,150,118,'#252734',168,880)
   }else if(i<3){
    c.fillStyle=i===1?'#2c75c1':'#14a16c';c.fillRect(14,14,228,68)
    this.text(i===1?'간선버스':'지선버스',130,49,37,white)
    this.text(i===1?'217   146':'3412',128,114,39,'#ffffff')
    for(let j=0;j<6;j++)this.line(30,161+j*20,110+(j%4)*31,161+j*20,5,'#d8ebf0')
   }else if(i===3){
    this.text('고압 주의',128,62,42,'#18252d',208)
    c.fillStyle='#16212d';c.beginPath();c.moveTo(141,95);c.lineTo(78,197);c.lineTo(126,197);c.lineTo(109,273);c.lineTo(183,156);c.lineTo(135,156);c.fill()
   }else{
    this.text(['약','꽃','P','24'][i-4],128,146,158,white,188)
   }
  }
  this.map.needsUpdate=true
 }
}
