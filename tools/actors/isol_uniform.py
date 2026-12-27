"""Continuous split-leg cargo trousers, belt equipment and articulated ankle boots."""
from actor_geometry import *
from actor_motion import side,SIDES
from isol_workwear import soft_panel, stripe, BLACK, DARK, MID, EDGE, SILVER, ORANGE, GOLD, AQUA, PACK

CLOTH='364453'; INK='202f3e'; HEM='4e6171'; STITCH='657682'
LEG=[(143,100,-15,44,50),(163,100,-15,50,53),(180,100,-14,51,55),
     (185,100,-14,55,60),(196,100,-15,59,64),(202,100,-15,56,62),(211,100,-13,55,60),
     (222,101,-13,56,61),(238,101,-15,54,58),(248,101,-13,55,60),(257,101,-13,53,59),
     (282,101,-14,56,62),(318,101,-12,60,69),(352,101,-12,63,73),
     (384,100,-9,62,72),(414,99,-5,61,67),(427,99,1,59,62),(436,98,2,60,63),
     (456,97,7,63,67),(468,97,10,64,68),(477,96,12,64,68),(489,95,13,64,69),(502,95,14,64,69),
     (514,94,13,64,69),(523,94,12,64,69),(531,94,10,64,70),(540,94,9,65,71),(557,93,7,64,70),
     (577,92,6,65,70),(591,92,6,66,72),(607,92,7,68,74),(639,91,7,72,77),
     (672,90,7,75,82),(711,90,5,78,87),(740,90,2,80,89),(760,90,1,82,92),(779,90,-2,84,95),
     (798,90,-6,86,97),(826,88,-10,88,99)]
HIP=[(826,176,90,-112),(841,177,94,-116),(856,178,97,-124),(879,181,101,-132),
     (904,182,102,-132),(931,181,103,-127),(952,174,103,-121),(986,162,99,-108),
     (1013,148,96,-105),(1042,141,97,-103)]

def leg_w(s,z,x=92):
    e=side(s)
    if z<210:return wmix('Foot'+e,'Calf'+e,smooth(115,199,z))
    if z<580:return wmix('Calf'+e,'Thigh'+e,smooth(433,574,z))
    leg=wmix('Thigh'+e,'Hips',smooth(829,973,z))
    if abs(x)<49 and z>=800:
        common=wmix(wmix('Thigh.L','Thigh.R',.5),'Hips',smooth(793,940,z))
        return wmix(common,leg,smooth(0,49,abs(x)))
    return leg

def wrinkles(a,z,s):
    return (4.4*sin(.16*z+1.66*cos(a)+.2*s)*gauss(z,222,51)
           +2.4*cos(6*a+.016*z)*gauss(z,302,111)
           -5.2*gauss(z,502,14)*max(0,-cos(a))
           +3.87*sin(.143*z-1.35*cos(a))*gauss(z,501,64)
           +3.23*cos(8*a+.023*z)*gauss(z,670,115)
           +2.70*sin(.114*z+2.8*sin(a)+1.45*cos(a)+s*.9)*gauss(z,797,55))

def leg_pt(s,a,z,offset=0):
    x,y,rx,ry=curve(LEG,z)
    relief=wrinkles(a,z,s)*(.23+.77*smooth(-1,-.4,sin(a)))+offset
    return V((s*(x+(rx+relief)*sgnpow(sin(a),.935)),y+(ry+relief)*sgnpow(cos(a),.87),z))

def pants(mesh,s,cloth=CLOTH,field=True):
    # Reserve the denser cuff rings for the denim hem. The field pants
    # use an articulated insert and boots over both ends of this surface.
    n=20 if field else 24;rows=[]
    # Vertices begin at the inseam; both legs share the same central motion.
    for z,*_ in LEG:
        row=[]
        for j in range(n):
            a=tau*j/n-pi/2
            p=leg_pt(s,a,z)
            if j==0 and z==826:p.x=0
            v=.91+.073*sin(a)+.053*cos(a)+.032*sin(7*a+s*.1*z)
            v+=clamp(wrinkles(a,z,s)*.027,-.19,.12)
            v-=.12*gauss(z,207,17)+.09*gauss(z,489,28)
            row.append(mesh.pt(p,leg_w(s,z,p.x),shade(cloth,v)))
        rows.append(row)
    mesh.grid(rows,flip=s<0,caps=(True,False))
    hips=[rows[-1]+[rows[-1][0]]]
    for z,rx,front,back in HIP[1:]:
        row=[]
        alpha=smooth(821,873,z)
        for j in range(n+1):
            a=pi*j/n
            x=rx*sin(a);y=(front+back)*.5+(front-back)*.5*sgnpow(cos(a),.823)
            if z<886:
                u=2*a-pi/2
                # Blend from a full circle into one half of the seat.
                base=leg_pt(s,u,826)
                if j in (0,n):base.x=0
                x=lerp(abs(base.x),x,alpha);y=lerp(base.y,y,alpha)
            if j in (0,n):x=0
            y+=3*cos(a)*gauss(z,892,64)*sin(5*a+.06*z)**2*sin(a)**2
            v=.91+.032*cos(9*a+.03*z)+.024*cos(19*a-.02*z)-.23*gauss(z,965,17)
            row.append(mesh.pt((s*x,y,z),leg_w(s,z,x),shade(cloth,v)))
        hips.append(row)
    mesh.grid(hips,False,flip=s<0)
    def lw(p):return leg_w(s,p.z,p.x)
    levels=[200,218,243,270,310,355,390,418,440,462,480,501,520,544,570,610,649,680,708,749,781,813]
    for a,col in [(1.35,INK),(1.413,HEM)]:
        soft_panel(mesh,levels,lambda u,z:leg_pt(s,a+u*.033,z,2.7),lw,col,1,flip=s<0)
    if not field:return
    # Abrasion-resistant knee insert with articulated pleats and a raised perimeter.
    def edge(z):return .82+.42*gauss(z,510,52)
    knee=[409,430,455,477,502,523,540,557,573,584]
    soft_panel(mesh,knee,lambda u,z:leg_pt(s,(u*2-1)*edge(z),z,3.3),lw,
              lambda u,z:shade(INK,.88+.13*cos((u-.5)*pi)+.082*cos(z*.14)),10,flip=s<0)
    for z in (434,453,548,567):
        p=[leg_pt(s,a,z+3*(a/.88)**2,5.4) for a in (-.88,-.55,-.28,0,.28,.55,.88)]
        stripe(mesh,p,2.4,(0,1,0),lw,HEM)
    for z,wd,color in [(209,7,INK),(222,6,'91a8ae'),(229,3,BLACK)]:
        soft_panel(mesh,[z,z+wd],lambda u,h:leg_pt(s,u*tau,h,3.1),lw,color,18)
    # Raised darts carry the knee reinforcement into the side seam.
    for cut in (-.91,.91):
        seam=[leg_pt(s,cut*(.80+.37*gauss(z,512,62)),z,5.7)
              for z in (438,453,478,500,524,546,563,577)]
        stripe(mesh,seam,2.6,(s*sin(cut),cos(cut),0),lw,HEM)
    cargo(mesh,s)

def cargo(mesh,s):
    w='Thigh'+side(s)
    # Slight cant follows the thigh and keeps the flap outside the pocket.
    q=axisrot(Y,s*5)@axisrot(X,-5)
    center=V((s*167,-1,713))
    def p(x,y,z):return center+q@V((s*x,y,z))
    def box(delta,size,col,r,mat='Weave'):
        mesh.box(p(*delta),size,w,col,r,mat,q,bevel=size[0]>=9)
    box((0,0,0),(26,123,156),DARK,10)
    box((12,0,-5),(25,116,131),'425360',10)
    box((21,0,-3),(12,106,126),CLOTH,4)
    for y in (-38,38):
        box((27,y,-7),(5,9,114),INK,2)
        box((30,y+3,-9),(1.5,2.5,109),HEM,0)
    box((22,0,54),(19,124,49),INK,8)
    box((31,0,55),(9,119,43),'4e6371',3.1)
    box((35,22,59),(3,50,8),BLACK,1.25)
    box((38,33,59),(2,22,5),ORANGE,0)
    box((31,-28,27),(12,21,55),DARK,4)
    box((38,-28,13),(10,28,24),BLACK,3.3,'Tech')
    box((43,-28,13),(3,16,9),'79898b',1.1,'Metal')
    # Small rear pocket at the side seam.
    mesh.tube([p(0,-72,78),p(-17,-90,113),p(-57,-104,151)],3.4,w,INK,5,'Tech')

def belt(mesh):
    def bw(p,a,i):return 'Hips'
    mesh.loft([(963,0,-8,174,117),(966,0,-8,178,121),(973,0,-8,178,121),
               (1007,0,-4,164,114),(1014,0,-4,163,113)],24,bw,
              lambda p,a,i:shade(BLACK if i in (0,4) else DARK,.86+.15*cos(8*a)),expo=.9)
    # Anodised snap buckle and orange latch.
    for c,d,col,r,m in [((0,115,984),(95,17,41),BLACK,5,'Tech'),
                        ((1,125,984),(53,8,32),'5c6b6e',3.5,'Metal'),
                        ((0,130,984),(32,6,17),BLACK,2.3,'Tech'),
                        ((25,132,984),(8,3,23),ORANGE,1,'Weave')]:
        mesh.box(c,d,'Hips',col,r,m)
    for s in SIDES:
        for a in (.45,1.03,1.64,2.34,2.94):
            x=s*174*sgnpow(sin(a),.9);y=119*sgnpow(cos(a),.9)-6
            mesh.box((x,y,985),(21,15,56),'Hips',INK,4,'Weave',axisrot(Z,-s*a*180/pi),bevel=False)
    # Electronics and soft pouch sit just aft of the arm swing.
    for s in SIDES:
        center=V((s*131,-103,955));q=axisrot(Z,s*38)
        for offset,d,col,r in [((0,0,0),(78,43,100),DARK,13),((0,-21,18),(75,13,47),MID,5),
                                ((-13,-26,8),(18,9,43),BLACK,3),((-13,-31,0),(20,6,10),HEM,2)]:
            mesh.box(center+q@V(offset),d,'Hips',col,r,'Weave',q,bevel=d[0]>20)
    mesh.tube([(92,-106,926),(107,-121,906),(125,-125,879),(139,-118,888),(147,-108,925)],
              4.0,'Hips','b0aaaa',6,'Metal')
    mesh.tube([(103,-119,911),(126,-125,880)],5.2,'Hips',GOLD,6,'Metal')

SOLE=[(-81,19,3),(-76,35,2),(-63,42,1),(-32,47,0),(-2,47,2),
      (33,45,6),(68,48,3),(101,53,-2),(130,55,-3),
      (151,53,-4),(171,43,-7),(183,26,-7),(187,9,-6)]
UPPER=[(-79,20,82),(-72,32,132),(-55,40,149),(-21,43,157),(8,44,142),
       (32,44,126),(54,45,106),(75,48,89),(95,50,78),
       (119,52,71),(145,51,65),(165,44,60),(179,28,50),(184,12,39)]

def shoe_w(p,s):
    return wmix('Foot'+side(s),'Sole'+side(s),smooth(75,134,p.y))

def boot(mesh,s):
    foot='Foot'+side(s)
    cx=s*100;lw=lambda point:shoe_w(point,s)
    def fw(p,a,k):return lw(p)
    outline=[(cx+s*(x+w),y) for y,w,x in SOLE[::-1]]+[(cx+s*(x-w),y) for y,w,x in SOLE]
    rows=[]
    for z,scale,c in [(4,.973,'0c131c'),(9,1.006,BLACK),(17,1.010,'1d2936'),(20,1.012,'465360'),
                      (25,1.014,'75828a'),(28,1.008,'3d4957'),(36,.987,DARK)]:
        row=[]
        for x,y in outline:
            toe=5*smooth(152,187,y)
            arch=5*gauss(y,40,24)
            p=V((cx+(x-cx)*scale,y,z+toe+arch))
            row.append(mesh.pt(p,lw(p),shade(c,.86+.12*cos(y*.053))))
        rows.append(row)
    mesh.grid(rows,flip=s<0,caps=True)
    for i,y in enumerate((-65,-45,-24,-3,39,65,89,113,137,158,172)):
        width,bias=curve(SOLE,y)
        for j in (-1,1):
            z=4.2+3.5*gauss(y,39,21)+4.8*smooth(154,181,y)
            point=V((cx+s*(bias+j*.49*width),y,z))
            mesh.box(point,(width*.94,13 if i<10 else 10,8.4),lw(point),'111921',0,'Tech',
                     rot=axisrot(Z,s*j*11))
    # Sculpted leather quarters, padded toe cap and tongue.
    def upper(y,a,d=0):
        width,height=curve(UPPER,y)
        width=width+d
        _,bias=curve(SOLE,y)
        return V((cx+s*(bias+width*sgnpow(sin(a),.81)),y,
                  31+(height-31+d)*sgnpow(cos(a),.7)))
    rows=[]
    for y,_,_ in UPPER:
        row=[]
        for i in range(13):
            a=-pi*.5+i*pi/12;p=upper(y,a)
            row.append(mesh.pt(p,lw(p),shade('25313b' if y<=111 else '1c262f',.78+.21*cos(2*a)+.1*i/12)))
        rows.append(row)
    mesh.grid(rows,False,flip=s>0)
    for i in [0,-1]:
        mesh.poly(rows[i],'Weave',flip=(i==-1)==(s>0))
    # Collar gives the ankle room to flex. Rear loop and lateral protection.
    mesh.loft([(69,cx,-15,43,59),(100,cx,-17,46,62),(142,cx,-16,48,62),
               (158,cx,-14,49,62),(170,cx,-14,52,65),(183,cx,-14,50,61)],
              14,lambda p,a,k:wmix(foot,'Calf'+side(s),smooth(114,173,p.z)),
              lambda p,a,k:shade(BLACK if k>=3 else INK,.75+.22*cos(3*a+.4*k)),expo=.81)
    mesh.tube([(cx,-73,139),(cx,-81,184),(cx,-77,193),(cx,-66,196),(cx,-61,174)],
              (9,4),wmix(foot,'Calf'+side(s),.73),ORANGE,6,'Weave')
    mesh.tube([(cx+s*41,-61,77),(cx+s*49,-11,94),(cx+s*45,25,106),
               (cx+s*41,55,91),(cx+s*42,81,69),(cx+s*45,103,50)],
              [(9,6),(13,7),(13,8),(13,6),(9,6),(5,3)],foot,EDGE,6,'Tech',guide=Z)
    # Toe seam and reflective heel tab.
    tp=[upper(129-8*cos(a),a,2.3) for a in [pi*(i/12-.5) for i in range(13)]]
    mesh.tube(tp,1.65,fw,MID,4,'Tech',guide=Y)
    mesh.box((cx,-77,91),(45,7,15),foot,'97aaa9',3,'Tech')
    mesh.box((cx+s*51,-33,87),(8,33,18),foot,MID,2.5,'Tech',rot=axisrot(X,15))
    mesh.box((cx+s*55,-33,87),(3,21,5),foot,GOLD,0)
    # Tongue wings and twin lace crossings.
    laces=[]
    for y,zt,w in [(105,75,28),(87,87,29),(70,101,31),(53,117,32),
                   (43,133,32),(41,148,31),(43,164,31)]:
        laces.append([V((cx+k*w,y,zt-6)) for k in (-1,1)])
    for k in (0,1):
        row=[q[k] for q in laces]
        mesh.tube(row,(7,5),fw,'3a4853',6,'Weave',guide=X)
        for p in row:mesh.ell(p+Y*1+Z*3,(5.5,5,4.2),lw(p),'869399',5,2,'Metal')
    for i,(low,high) in enumerate(zip(laces, laces[1:])):
        for k in (0,1):
            a,b=low[k],high[1-k]
            mid=(a+b)*.5+V((0,5+i*.31,8+3*k))
            mesh.tube([a+Z*4,mid,b+Z*4],2.65,fw,'536576' if i<5 else ORANGE,5,'Weave',caps=False)

def gear(mesh):
    from han_form import legs
    for s in SIDES:legs(mesh,s,CLOTH,True)
    mesh.track('cargo trousers')
    belt(mesh);mesh.track('belt and accessories')
    for s in SIDES:boot(mesh,s)
    mesh.track('boots')

