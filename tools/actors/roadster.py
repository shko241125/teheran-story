"""Newspaper courier, calibrated to the city step-through in dawn.py."""
from actor_geometry import *
from actor_motion import SIDES,side,TIMINGS,rest_skeleton,build_rig,rot,pose,FK
import actor_portrait
import citizen
from isol_workwear import glove,textile_texture,textile_uv
from isol_uniform import pants
HAT='ffc451'
TEAL='047671'
WHITE='f1ecda'
SLATE='283242'
HEAD='Head'

def helmet(m):
    # Shock-absorbing liner, split shell with recessed longitudinal vents.
    def surface(a,v,d=0):
        r=sqrt(max(.0001,1-v*v))
        return V(((103+d)*sin(a)*r,(125+d)*cos(a)*r-14-17*v,1612+31*cos(a)*(1-v)+(118+d)*v))
    n=28
    zs=[0,.08,.21,.34,.46,.57,.67,.76,.84,.9,.949,.981,.996]
    rows=[[m.pt(surface(i*tau/n,v),HEAD,SLATE) for i in range(n)] for v in zs]
    m.grid(rows,caps=True)
    rows=[[m.pt(surface(i*tau/n,v,5.1),HEAD,WHITE if v>.1 else TEAL) for i in range(n)] for v in zs]
    def cover(j,i):
        return not(((i in (4,6,7,20,21,23)) and 3<=j<9) or (i in (1,26) and 4<=j<10) or (i in (12,15) and 2<=j<6))
    m.grid(rows,select=cover)
    m.poly(rows[-1],'Weave',True)
    for k in [-1,1]:
        p=V((k*104,-23,1623))
        m.ell(p,(5,24,15),HEAD,TEAL,11,6)
        m.ell(p+X*k*4,(4,13,10),HEAD,HAT,8,5)
        m.tube([(s*k,y,z) for s,y,z in [(91,54,1637),(84,37,1586),(81,25,1554),(72,12,1529),(44,21,1493),(9,31,1481),(0,31,1480)]],
               (5,7),HEAD,SLATE,6)
        m.tube([(s*k,y,z) for s,y,z in [(87,-62,1592),(84,-36,1558),(72,12,1529)]],(5,7),HEAD,SLATE,6)
        m.box((69*k,12,1529),(13,23,15),HEAD,HAT,2)
    m.tube([surface(0,v,8) for v in zs]+[surface(pi,v,8) for v in reversed(zs)],(13,3.3),HEAD,HAT,7)
    m.box((0,-136,1628),(51,17,23),HEAD,'b64735',6,'Tech')
    rows=[[m.pt((121*u,60+41*(1-u*u)+v*(49-27*u*u),1631+22*(1-u*u)-v*15),HEAD,
           HAT if v>.75 else TEAL) for u in [i/9 for i in range(-9,10)]] for v in [0,.43,.71,1]]
    m.grid(rows,False)
    m.grid(rows,False,flip=True)


def create(name):
    table=rest_skeleton(True,False)
    rig=build_rig(name,table)
    mats={'Weave':material('Cyclist_Knit',.8,color_tex=textile_texture(),repeat=True),
          'Tech':material('Cyclist_Lid',.42),
          'Shirt':material('Cyclist_Jersey',.72),
          'Portrait':material('Cyclist_Head',.67,color_tex=actor_portrait.painted_skin('courier'))}
    m=Mesh('Rider')
    skin='b97f62'
    citizen.face_and_hair(m,False,skin)
    helmet(m)
    # A distinct teal jersey and reflective cuff for the dawn delivery run.
    citizen.SHIRT='187773'
    citizen.courier_jacket(m,skin)
    for s in SIDES:
        citizen.arms(m,s,False,skin,True,True)
        cuff='Arm'+side(s)
        for z,h,col in [(1182,16,HAT),(1202,6,WHITE),(1210,5,SLATE)]:
            m.loft([(z,s*213,-12,69,72),(z+h,s*213,-12,69.2,72)],14,cuff,col,'Weave',caps=False)
        glove(m,s)
        pants(m,s,'343e58',False)
        citizen.trainer(m,s)
    textile_uv([m])
    return rig,table,[m.realise(rig,mats)]

def motions():
    TIMINGS['Pedal']=36
    return ('Idle','Pedal'),pedal

def pedal(table,action,t):
    if action!='Pedal':return pose(table,action,t)
    # Centres of thrubolt, saddle and both bar grips match the bicycle.
    a=tau*t
    f=FK(table,(3.7*sin(a),-232+2*cos(2*a),989+4*cos(a*2-.7)))
    f.set('Hips',rot(-8,.83*sin(a),-3.3*sin(a)))
    f.set('Waist',rot(-22,.85*sin(a),-.3*sin(a)))
    torso=rot(-30+1.31*sin(2*a),2.1*sin(a+.7),3.3*sin(a))
    head=rot(-4+1.5*cos(2*a),1.64*cos(a),-3+2*sin(a))
    f.set('Chest',torso)
    f.set('Neck',head.slerp(torso,.45))
    f.set('Head',head)
    f.set('Blink',head)
    f.blink=0
    for s in SIDES:
        e=side(s)
        k=a if s>0 else a+pi
        spindle=V((s*108,-111-172*sin(k),299-172*cos(k)))
        b=rot(-5-7*cos(k+.45),0,1.6*s)
        ankle=spindle-b@V((-s*9,102,-101))
        f.ik('Thigh'+e,'Calf'+e,'Foot'+e,ankle,(s*.122,1,.01),b)
        f.set('Sole'+e,b)
        f.set('Clavicle'+e,torso@rot(0,s*1.1,s*5))
        # X is the hand's natural lateral. Pronation moves the knuckles up.
        grip=V((s*247,401,1083))
        palm=rot(79,-s*82,-s*6)
        wrist=grip-palm@V((-s*37,4,-90))
        f.ik('Arm'+e,'Forearm'+e,'Hand'+e,wrist,(s*.34,-.75,-1),palm)
        f.set('Digits'+e,palm@rot(0,45*s))
        f.set('Tips'+e,palm@rot(0,81*s))
        assert (spindle-(f.j['Foot'+e]+b@V((-s*9,102,-101)))).length<.15
        assert (wrist-f.j['Hand'+e]).length<.15
    return f
