"""Dawn story. Off-duty Isol and the two takeaway cups.

Units in this file are millimetres in Blender model space. +Y is forward.
A cup is rigidly weighted to the hand with a known contact frame. Both
characters target that same frame during the hand-off, then exchange props.
"""
from actor_geometry import *
from actor_motion import pose, rot, side, SIDES, TIMINGS, H
from isol_workwear import arm_w, torso_w, soft_panel, SLEEVE, sleeve_pos
from isol_uniform import leg_w, pants, LEG

BONE='fcf2db'
INK='212f44'
EMBER='db5832'
HONEY='e49644'
CLEAR='278f9c'
MILK='fff9eb'

PINK='f7bfd1'
PIPE='ffe3ea'
DUST='cb849e'
KNIT='f8f5f2'
GRAPHITE='373841'


def active_jacket(m):
    # High waistband, ribbed undershirt, curved princess seams and a
    # standing collar. Dimensions stay in the existing hand-off frame.
    def weight(p):return torso_w(p.z)
    shape=[(971,168,106,-119),(999,159,107,-113),(1030,151,101,-110),(1057,135,96,-96),
           (1080,130,91,-95),(1090,132,92,-95),(1097,136,94,-96),
           (1114,135,89,-95),(1133,131,88,-93),(1159,135,93,-96),
           (1190,143,103,-99),(1216,150,116,-101),(1242,156,131,-107),
           (1263,160,139,-108),(1284,162,128,-111),(1304,163,117,-109),
           (1326,162,110,-102),(1355,171,101,-95),(1378,176,88,-91),
           (1394,173,83,-86),(1406,158,74,-78),(1421,122,62,-69),
           (1434,78,57,-60),(1439,65,57,-60),(1443,63,58,-59),
           (1456,63,58,-59),(1461,65,58,-61)]
    def point(a,z,d=0):
        rx,fr,bk=curve(shape,z)
        q=cos(a)
        creases=(1.83*sin(z*.148+4*sin(a))*gauss(z,1130,35)+.84*cos(8*a-.025*z))
        d+=creases*smooth(1087,1118,z)*smooth(1398,1323,z)
        d-=5*gauss(sin(a),0,.123)*gauss(z,1260,46)*max(q,0)
        return V(((rx+d)*sin(a),(fr+bk)*.5+((fr-bk)*.5+d)*sgnpow(q,.91),z))
    levels=[v[0] for v in shape if v[0]>=999]
    def opening(z):return .018+.48*smooth(1263,1415,z)+.15*smooth(1380,1461,z)
    def fabric(u,z):
        a=opening(z)+u*(tau-2*opening(z))
        return shade(PINK,.96+.048*cos(5*a)+.016*sin(23*a-.04*z)-.09*gauss(z,1100,5))
    # Curved neckline peeks out above the edge where the zip divides.
    soft_panel(m,levels[3:22],lambda u,z:point((u-.5)*1.76,z,-3),weight,
               lambda u,z:shade(KNIT,.91+.055*cos(136*u)+.037*cos(21*u)),36)
    for lo,hi,col in [(971,1078,GRAPHITE),(1078,1081,'484953'),(1081,1090,GRAPHITE)]:
        soft_panel(m,[lo,(lo+hi)*.5,hi],lambda u,z:point(tau*u,z,2.5),weight,col,36)
    m.loft([(1409,0,0,86,63),(1425,0,0,70,59),(1433,0,-1,61,56),(1436,0,-1,60,55)],
           28,'Chest',KNIT)
    soft_panel(m,levels[3:],lambda u,z:point(opening(z)+u*(tau-2*opening(z)),z,2),weight,fabric,44)
    for lo,hi,c in [(1081,1097,DUST),(1086,1098,PINK),(1097,1100,PIPE),(1456,1461,PIPE)]:
        soft_panel(m,[lo,hi],lambda u,z:point(opening(z)+u*(tau-2*opening(z)),z,3),weight,c,44)
    for s in SIDES:
        for offset,width,rise,col in [(0,.064,3.8,DUST),(.015,.034,4.5,PIPE)]:
            soft_panel(m,levels[3:],lambda u,z:point(s*(opening(z)+offset+width*u),z,rise),weight,col,2,flip=s<0)
        def seam(u,z):
            a=.62+.177*gauss(z,1258,62)+.46*smooth(1310,1420,z)+.024*u
            return point(s*a,z,3.5)
        soft_panel(m,levels[4:20],seam,weight,PIPE,1,flip=s<0)
    for z in range(1105,1262,7):
        p=point(0,z,4.7)
        m.box(p,(6,1.8,2.3),weight(p),'e6c3cc',0,'Tech')
    p=point(0,1267,8)
    m.box(p,(11,7,15),'Chest','d7b1c1',2,'Metal')
    m.tube([p+V((0,4,1)),p+V((0,7,-9)),p+V((4,8,-28))],[2.4,2.6,3.2],'Chest',PIPE,6)
    m.track('seamed half-zip and ribbed top')


def active_sleeve(m,s):
    from cast217 import hand
    hand(m,s,False,True)
    def wt(p):return arm_w(p.z,s)
    def P(a,z,d=0):
        p=sleeve_pos(s,z,a,d-11.4*smooth(1430,1374,z))
        p.x-=s*13*smooth(980,1270,z)
        p.z-=(18+9*s*sin(a))*smooth(1332,1433,z)
        return p
    levels=[row[0] for row in SLEEVE]
    rows=soft_panel(m,levels,lambda u,z:P(tau*u,z),wt,
               lambda u,z:shade(PINK,.946+.051*sin(6*pi*u)+.045*sin(z*.09+u*4)),18)
    m.poly(rows[-1][:-1],flip=True)
    for a,c in [(1.78,PIPE),(1.815,DUST)]:
        soft_panel(m,levels[4:-1],lambda u,z:P(s*(a+.029*u+.16*sin(z*.01)),z,1.5),wt,c,1,flip=s<0)
    # The cutout leaves the rigged thumb free for the cup.
    rings=[]
    for z in (788,796,810,824,841,852,886,893):
        tab=smooth(853,789,z)
        row=[]
        for j in range(20):
            a=j*tau/20
            p=V((s*(241+(31-8*tab)*sin(a)),17+(33+8*tab)*cos(a),z))
            c=PIPE if z in (788,886) else shade(PINK,.945+.046*cos(8*a))
            row.append(m.pt(p,wt(p),c))
        rings.append(row)
    m.grid(rings,flip=s<0,select=lambda k,i:not(1<=k<=3 and i in (16,17,18,19)))


def active_leg(m,s):
    from cast217 import shoes
    start=len(m.verts)
    pants(m,s,GRAPHITE,False)
    for i in range(start,len(m.verts)):
        p=m.verts[i]
        x,y,_,_=curve(LEG,p.z)
        fit=(.18*gauss(p.z,208,79)+.092*gauss(p.z,523,161))*smooth(827,734,p.z)
        p.x=lerp(p.x,s*x,fit)
        p.y=lerp(p.y,y,fit)
        p.x*=1-.064*gauss(p.z,897,86)
    # A low-profile waistband overlaps the entire hip loop even in a stride.
    start=len(m.verts)
    shoes(m,s,True)
    for i in range(start,len(m.verts)):
        p=m.verts[i]
        p.z-=4*smooth(35,9,p.z)
        v=sum(m.vertex_colors[i])/3
        m.vertex_colors[i]=shade('f9fbff',.42+.57*v)
    def sock(u,z):
        a=tau*u
        r=1.12*cos(a*24)+.064*(z-130)
        return V((s*(100+(43+r)*sin(a)),-14+(49+r)*cos(a),z))
    for start,end,col in [(109,220,'f7f6f1'),(220,226,'ced4df'),(226,236,KNIT)]:
        soft_panel(m,[start,end],sock,lambda p:leg_w(s,p.z),col,48,flip=s<0)
    m.track('ankle leggings, socks and trainers')


def dress_day(m):
    active_jacket(m)
    for s in SIDES:
        active_sleeve(m,s)
        active_leg(m,s)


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
