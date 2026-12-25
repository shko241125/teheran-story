"""Dawn story. Off-duty Isol and the two takeaway cups.

Units in this file are millimetres in Blender model space. +Y is forward.
A cup is rigidly weighted to the hand with a known contact frame. Both
characters target that same frame during the hand-off, then exchange props.
"""
from actor_geometry import *
from actor_motion import pose, rot, side, SIDES, TIMINGS, H
from isol_workwear import arm_w, torso_w, soft_panel, stripe, JACKET, SLEEVE, sleeve_pos, jacket_pos
from isol_uniform import leg_pt, leg_w, pants, HIP

PARCHMENT='eadcc2'
BONE='fcf2db'
RIB='c3ae90'
ESPRESSO='7e3823'
DENIM='405776'
INK='212f44'
EMBER='db5832'
HONEY='e49644'
CLEAR='278f9c'
METAL='ba8450'
MILK='fff9eb'

def cotton(m):
    from cast217 import hand,shoes
    def wt(p):return torso_w(p.z)
    def nw(p,*_):return series(p.z,[(1384,'Chest'),(1460,'Neck'),(1527,'Head')])
    m.loft([(1377,0,-5,85,74),(1414,0,-4,69,59),(1440,0,-3,55,50),
            (1475,0,-3,48,44),(1503,0,-1,47,44),(1547,0,6,52,45)],20,nw,
            lambda p,a,k:shade('d49a7d',.86+.08*cos(a)+.06*gauss(p.z,1478,25)),'Skin')
    # Crew neck of a nautical stripe tee, peeking through two lapels.
    m.loft([(1389,0,2,103,91),(1412,0,0,92,77),(1432,0,0,70,66),
            (1440,0,-3,60,55),(1443,0,-3,58,54)],24,'Chest',INK)
    m.loft([(1434,0,-3,70,65),(1438,0,-3,65,61),(1442,0,-3,60,57)],24,'Chest',MILK)
    hem=[(972,174,115,-127),(977,177,116,-128),(994,170,111,-117)]
    top=hem+[r for r in JACKET if r[0]>=1002]
    def P(a,z,d=0):
        p=jacket_pos(a,max(z,1001),0)
        p.z=z
        radius=d+9.5+3.7*cos(14*a+.002*z)*gauss(z,1095,98)+4*gauss(z,1258,150)
        if z<1045:
            q,h,b=curve(top,z)
            p.x=q*sgnpow(sin(a),.97)
            p.y=(h+b)*.5+((h-b)*.5)*sgnpow(cos(a),.84)
        p.x+=radius*sin(a);p.y+=radius*cos(a)
        return p
    def vee(z):
        return .018+.55*smooth(1155,1398,z)+.34*smooth(1340,1437,z)
    levels=sorted(set([r[0] for r in top]+[1071,1099,1166,1343,1416]))
    def cloth(u,z):
        a=vee(z)+u*(tau-2*vee(z))
        return shade(PARCHMENT,.91+.05*cos(4*a+.011*z)+.04*sin(a*19-.02*z)-
                .18*gauss(z,999,10)+.096*cos(a*3)+.08*gauss(z,1360,63))
    soft_panel(m,levels,lambda u,z:P(vee(z)+u*(tau-2*vee(z)),z,0),wt,cloth,44)
    # Close skirt and back neckline. Prevent bright gaps in the seated pose.
    for z,d,bottom in [(972,-32,True),(1437,-26,False)]:
        rows=[[m.pt(P(vee(z)+u*(tau-2*vee(z)),z,t),wt(P(0,z)),shade(RIB,.68))
             for u in [i/44 for i in range(45)]] for t in [d,0]]
        m.grid(rows,False,flip=bottom)
    for z0 in range(1150,1420,24):
        for lo,hi,col in [(0,7,MILK),(7,24,INK)]:
            z=[z0+lo,z0+hi]
            if z[1]>1423: z[1]=1423
            soft_panel(m,z,lambda u,h:P((u*2-1)*(vee(h)+.06),h,-10),
                       wt,col,14)
    for s in SIDES:
        # Thick turned-back woven placket with a fine inset line.
        for start,stop,d,c in [(-.07,.143,5,PARCHMENT),(.103,.116,7,RIB),(-.08,-.039,5,BONE)]:
            soft_panel(m,levels,lambda u,z:P(s*(vee(z)+lerp(start,stop,u)),z,d-s*1.55),
                wt,c,3,flip=s<0)
        soft_panel(m,levels,lambda u,z:P(s*(vee(z)-.077),z,6-s*1.55-23*u),
                   wt,shade(RIB,.84),1,flip=s<0)
        # Double-welt pockets following the side seam.
        def welt(u,z,d):
            return P(s*(.47+.0053*(z-1051)+u),z,d)
        for a,b,d,c in [(-.061,.116,6,RIB),(-.03,.08,8,BONE),(.062,.092,10,INK)]:
            soft_panel(m,[1051,1063,1074,1090,1102,1117,1125,1136],lambda u,z:welt(a+u*(b-a),z,d),wt,c,3,flip=s<0)
        # Back yoke, and a pleat catching the light down the centre seam.
        for a,b,c in [(1315,1321,RIB),(1321,1326,BONE)]:
            soft_panel(m,[a,b],lambda u,z:P(pi+s*u*1.325,z+8*cos(u*pi),5),wt,c,16,flip=s<0)
        soft_panel(m,[1002,1010,1037,1071,1083,1111,1132,1160,1182,1213,1240,1265,1287,1300,1317],
                   lambda u,z:P(pi+s*(.005+u*.08),z,7*(1-u)+1),wt,shade(PARCHMENT,.91),3,flip=s<0)
        # Brass eyelets and folded collar.
        for z,x,r,col in [(1410,.41,8,HONEY),(1410,.41,3,ESPRESSO)]:
            m.ell(P(s*(vee(z)+x),z,8 if r==8 else 11),(r,r*.65,r),'Chest',col,9,5,'Metal')
        rows=[]
        for z,left,right,offset in [(1303,.41,.433,15),(1336,.421,.813,18),(1375,.55,.98,24),
                                    (1405,.647,1.164,18),(1429,.784,1.369,18),(1442,.89,1.71,22)]:
            row=[]
            for u in [0,.18,.76,.91,.94,1]:
                p=P(s*lerp(left,right,u),min(1435,z),offset-7*u)
                p.z=z-11*u*gauss(z,1330,23)
                row.append(m.pt(p,wt(p),RIB if u==.94 else BONE))
            rows.append(row)
        m.grid(rows,False,flip=s<0)
        for i in [0,-1]:
            m.tube([m.verts[r[i]] for r in rows],1.8,'Chest',RIB,5)
    for z in [996,1054,1112,1170,1228]:
        p=P(-vee(z),z,10)
        for d,r,c in [(0,9.2,ESPRESSO),(1.9,6.8,METAL)]:
            m.ell(p+Y*d,(r,2.9,r),wt(p),c,12,5,'Tech')
        for x in [-2.5,2.5]:m.ell(p+Y*5+X*x,(1.25,1,1.25),wt(p),INK,5,3,'Tech')
    # Embroidered rising sun and two geese on the left breast.
    p=P(-.655,1307,8);q=axisrot(Z,27)
    m.ell(p,(27,4,27),'Chest',INK,16,6,rot=q)
    m.ell(p+q@V((4,3,5)),(12,3,12),'Chest',EMBER,15,6,rot=q)
    for x,y,l,c in [(-5,-3,14,BONE),(11,-11,8,HONEY)]:
        m.tube([p+q@V((x+l*u,7,y+l*h)) for u,h in [(-1,.25),(-.36,.13),(0,-.17),(.38,.12),(1,.37)]],
            2.1,'Chest',c,6)
    m.track('shoulder yoke, placket and pockets')


def arms(m,s):
    from cast217 import hand
    hand(m,s,False,True)
    def w(p):return arm_w(p.z,s)
    def P(a,z,d=0):
        return sleeve_pos(s,z,a,d+6*gauss(z,995,117)+3*gauss(z,1240,146))
    zs=[z[0] for z in SLEEVE]
    rows=[]
    for z in zs:
        row=[]
        for i in range(20):
            a=tau*i/20
            p=P(a,z)
            col=RIB if z<=883 else PARCHMENT
            c=shade(col,.917+.108*s*sin(a)+.057*cos(a)+.054*sin(z*.10+cos(a*3))-.076*gauss(z,891,9))
            row.append(m.pt(p,w(p),c))
        rows.append(row)
    m.grid(rows,caps=True)
    for lo,hi,col,d in [(844,849,INK,2.4),(850,857,BONE,2.5),(858,864,EMBER,2.7),(866,878,INK,2.5)]:
        soft_panel(m,[lo,hi],lambda u,z:P(u*tau,z,d),w,col,20)
    for a,c in [(2.45,RIB),(2.498,BONE)]:
        soft_panel(m,zs[4:],lambda u,z:P(s*(a+u*.047),z,2.7),w,c,1,flip=s<0)
    for z in (1334,1342):
        soft_panel(m,[z,z+3],lambda u,h:P(u*tau,h+8*sin(u*tau),2.4),w,RIB,22)

def denim(m,s):
    from cast217 import shoes
    pants(m,s,DENIM,False)
    def lw(p):return leg_w(s,p.z,p.x)
    for lo,hi,c,d in [(144,172,'7089a0',3.1),(166,172,'a4a998',4.1),(172,178,'1c2e41',3.7)]:
        soft_panel(m,[lo,(lo+hi)*.5,hi],lambda u,z:leg_pt(s,tau*u,z,d),lw,c,24,flip=s<0)
    for z in range(226,808,23):
        soft_panel(m,[z,z+10],lambda u,h:leg_pt(s,1.371+.023*u,h,4.2),lw,'cbb58c',1,flip=s<0)
    def pocket(x,z,k):
        w,f,b=curve(HIP,z)
        a=.248+.839*x
        return V((s*(w+k)*sin(a),(b+f)*.5-((f-b)*.5+k)*cos(a)**.823,z))
    for a,b,col in [(852,931,DENIM),(920,924,'b99c76')]:
        soft_panel(m,[a,b],lambda u,z:pocket(u,z+26*abs(u-.55)*smooth(891,852,z),6.4 if a==852 else 9),lw,col,10,flip=s>0)
    for u in [.04,.94]:
        m.ell(pocket(u,924,9),(3.9,3.9,3.9),'Hips',METAL,7,4,'Metal')
    i0=len(m.verts)
    shoes(m,s,True)
    for p in m.verts[i0:]:p.z-=4*smooth(35,9,p.z)
    foot='Foot'+side(s)
    for z,c in [(39,HONEY),(44,INK)]:
        m.tube([(s*x,y,z) for x,y in [(101,-81),(132,-77),(141,-64),(146,-32),(150,1),(155,35)]],2.1,foot,c,5,guide=Z)
    m.tube([(s*103,-76,88),(s*104,-75,117),(s*103,-63,134),(s*103,-55,126)],(8,3),foot,EMBER,6)
    m.track('leg, trainers and rolled hem')

def dress_day(m):
    cotton(m)
    for s in SIDES:
        arms(m,s)
        denim(m,s)

# The lid, centreline and sleeve all share a single origin. The recipient
# grasps 69 mm higher on the same cup, away from Isol's fingers.
def offset(s,receiver=False):
    return V((-s*(60 if receiver else 54.5 if s>0 else 57.5),(-26 if receiver else 43 if s>0 else 8),-86))

def coffee(s,receiver=False):
    m=Mesh('CoffeeL' if s<0 else 'CoffeeR','Tech')
    h='Hand'+side(s)
    q=rot(90)
    def profile(rows,col,n=28):
        m.loft([(z,0,0,r,r) for z,r in rows],n,h,col)
    profile([(-70,31),(-68,32),(-66,31),(-50,32),(59,42),(61,42.5)],MILK)
    profile([(-54,32.6),(-53,33.9),(22,40.7),(23,39.3)],CLEAR if s<0 and not receiver else EMBER)
    for z in [-48,-43,15]:
        r=38.8+z*.09
        profile([(z,r),(z+1.6,r+.2)],HONEY if z==-43 else BONE)
    profile([(54,43),(56,44.7),(60,44.9),(62,43.9),(62.2,41.8),(66,40.1),
             (67,39.2),(67,36.5),(65,35),(63.7,34.1),(63.4,30)],INK)
    for z,r,c in [(55,45,'556176'),(59,45,'2e4058'),(67,39,'425063')]:
        profile([(z,r),(z+.85,r-.1)],c)
    m.ell((0,-31,66),(17,9.5,6),h,'34465a',12,6,expo=.69)
    m.ell((0,-31,71),(9,3,1.8),h,'0d161a',10,5,expo=.67)
    m.ell((0,24,64),(1.7,1.7,1),h,'0c1422',8,4)
    # A rising sun over a pair of stylised ridges, repeated on two sides.
    for a in (0,pi):
        u=axisrot(Z,a)
        m.ell(u@V((0,39,-10)),(12,1.7,12),h,BONE,16,5,rot=u)
        m.ell(u@V((1,40,-8)),(6,1.6,6),h,HONEY,14,5,rot=u)
        m.tube([u@V((x,38.2-x*x*.012,z)) for x,z in [(-19,-29),(-7,-23),(0,-27),(6,-24),(19,-26)]],
            1.8,h,BONE,6)
    origin=V((s*241,17,842))+offset(s,receiver)
    if receiver:q=axisrot(Z,180)@q
    for i,p in enumerate(m.verts):
        m.verts[i]=origin+q.inverted()@p
    return m


def thumb_rig(table,both):
    for s in (SIDES if both else [-1]):
        e=side(s)
        table['Thumb'+e]=(V((s*233,38,808)),V((s*180,37,808)),'Hand'+e)

def relax(f):
    for s in SIDES:
        e=side(s)
        if 'Thumb'+e in f.table and 'Thumb'+e not in f.q:
            f.set('Thumb'+e,f.q['Hand'+e]@rot(0,-s*51,4*s))
    return f

def daypose(table,action,t):
    return relax(gesture(table,action,t))

def guest(table,action,t):
    from cast217 import rider
    return relax(rider(table,action,t))

def motions():
    TIMINGS.update(Carry=30,Hold=120,Serve=102,Enjoy=120,Collect=66,Salute=100)
    return ('Idle','Walk','Run','Ride','Settle','Hold','Carry','Collect','Serve','Enjoy','Salute'), daypose

def lift(f,s,cup,angles=(90,0,0),grip=1,receiver=False,weight=1,release=None):
    e=side(s); hand='Hand'+e; arm='Arm'+e; fore='Forearm'+e
    wrist=rot(*angles)
    goal=cup-wrist@offset(s,receiver)
    initial=[f.q[name+e] for name in ('Arm','Forearm','Hand','Digits','Tips')]
    if release:goal+=V(release)
    f.ik(arm,fore,hand,goal,(s*.36,-.45,-1),wrist)
    curl=20 if receiver else 22 if s>0 else 20
    f.set('Digits'+e,wrist@rot(0,s*(curl*grip-6.5*(1-grip)),0))
    f.set('Tips'+e,wrist@rot(0,s*(2.05*curl*grip-13*(1-grip)),0))
    if weight<1:
        for i,name in enumerate(('Arm','Forearm','Hand','Digits','Tips')):
            joint=name+e
            f.set(joint,initial[i].slerp(f.q[joint],weight))

    thumb=1.15 if receiver else -7.7 if s>0 else -4
    f.set('Thumb'+e,f.q[hand]@rot(0,s*lerp(-51,thumb,weight*grip),4*s*(1-weight*grip)))

def eye(f,angles):
    q=f.q['Head']@rot(*angles)
    for h in ['Tail','TailTip']:
        if h in f.q:f.set(h,q@f.q['Head'].inverted()@f.q[h])
    f.set('Head',q)
    f.set('Blink',q)

def gesture(table,action,t):
    if action not in ('Hold','Carry','Serve','Enjoy','Collect','Salute'):
        return pose(table,action,t)
    carry=action=='Carry';offer=action=='Serve';collect=action=='Collect';free=action in ('Enjoy','Salute')
    f=pose(table,'Walk' if carry else 'Idle',t)
    wave=sin(t*tau); pulse=sin(t*tau*2)
    giving=(smooth(.065,.41,t) if offer else float(free))
    lowering=(smooth(.59,.98,t) if offer else float(free))
    pickup=(smooth(.0,.38,t) if collect else 1)
    draw=(smooth(.49,.93,t) if collect else 1)
    if carry:eye(f,(-4,-2,1.7*wave))
    elif offer:eye(f,(-9*(giving-lowering),-2*giving,3*wave*giving))
    elif collect:eye(f,(-11*(pickup-draw),.3,1.8*wave))
    elif action=='Salute':eye(f,(-4*sin(pi*t)**2,1.4*wave,-7.3*sin(pi*t)**2))
    else:eye(f,(-1.2,1.9*wave,.6))
    for s in SIDES:
        if free and s>0:continue
        grip=1
        cup=V((s*151+6,328-s*8,1105+s*24))
        rx,ry,rz=90.,0.,s*10.
        if carry:
            cup+=V((f.j['Hips'].x*.61,s*wave*18+8*abs(pulse),(f.j['Hips'].z-H)*.46+6*pulse))
            rx+=1.45*pulse;ry=1.64*wave;rz+=2.6*wave
        else:
            cup+=V((4*wave,5*pulse,3*wave))
            rx+=.41*pulse
        weight=1
        shift=None
        if collect:
            # Reach beside the other cup, close both hands and return.
            cup=V((s*122,487,1129)).lerp(cup,draw)
            cup.z+=42*sin(pi*draw)
            rx=lerp(90,rx,draw)
            rz*=draw
            grip=smooth(.285,.429,t)
            weight=pickup
            shift=(s*24*(1-grip),-16*(1-grip),0)
        if s>0 and offer:
            cup=cup.lerp(V((152,478,1162)),giving)
            rx=lerp(rx,90,giving)
            rz*=1-giving
            release=smooth(.51,.64,t)
            grip=1-smooth(.478,.607,t)
            shift=(43*release,-99*release,-70*release)
            weight=1-lowering
        if s<0:
            cup+=V((-7*giving,-9*giving,31*giving))
            if action=='Salute':
                k=sin(pi*t)**3
                cup=cup.lerp(V((-136,404,1338)),k)
                rx+=2*k;rz+=.9*k
        lift(f,s,cup,(rx,ry,rz),grip,False,weight,shift)
    return f

def accept(table,action,t):
    from cast217 import rider
    f=rider(table,'Idle',t)
    hold=action=='Enjoying'
    reach=1 if hold else smooth(.11,.42,t)
    take=1 if hold else smooth(.326,.455,t)
    back=1 if hold else smooth(.604,.973,t)
    wave=sin(tau*t)
    # Plant the cane to the right, leaving both pairs of shoes clear.
    from cast217 import guide,ROLLER
    side=1 if hold else smooth(.002,.248,t)
    guide(f,table,t,V((149+8*wave+78*side,235-24*side,934+4*wave)),ROLLER,127+33*wave+402*side)
    cup=V((-152,478,1162)).lerp(V((-153+3*wave,333,1134+5*wave)),back)
    cup.z+=23*sin(pi*back)
    lift(f,-1,cup,(90,0,-10*back),take,True,reach,(-38*(1-take),-32*(1-take),19*(1-take)))
    eye(f,(3*wave*back+2*reach,3*reach,-6*reach))
    return f
