"""Sculpted cast for the Yeoksam crossing and route 217.

Minseo's folding cane uses the walking rig's heel-strike phase. The grip
target determines the right elbow, wrist and tip. All dimensions in mm.
"""
from actor_geometry import *
import actor_expression as expression
from actor_motion import pose,rot,side,rest_skeleton,build_rig,SIDES,TIMINGS
from isol_workwear import stripe,soft_panel,arm_w,torso_w,textile_texture,textile_uv
from isol_uniform import shoe_w
import actor_portrait as portrait
import numpy as np

HN='Head'
INK='182737'
BRASS='deb474'
PAPER='f2ecde'
TEAL='206b74'
BLUE='144682'
LEATHER='854326'
TONE='d8a07e'
SILVER='c9d4d2'
HANDLE=V((213,27,762))
LENGTH=1204
ROLLER=20
def motions(name):
    # The last clip is a low greeting or an open-palm signal.
    TIMINGS['Answer']=90
    TIMINGS['Board']=70
    TIMINGS['Accept']=102
    TIMINGS['Enjoying']=120
    clips=('Idle','Walk','Answer','Board','Accept','Enjoying') if name=='minseo' else ('Idle','Walk','Answer','Drive')
    from offshift import guest
    return clips, guest if name=='minseo' else driver

def rider(table,action,t):
    if action=='Board':return board(table,t)
    if action in ('Accept','Enjoying'):
        from offshift import accept
        return accept(table,action,t)
    walking=action=='Walk'
    f=pose(table,'Walk' if walking else 'Idle',t)
    ang=t*tau
    # With the right foot moving forward, scan the left edge of the path.
    head=f.q[HN]
    if action=='Answer':
        smile=sin(pi*t)**2
        head@=rot(4*smile+4*sin(tau*t*2)*smile,3*smile,14*smile)
    elif walking:
        head@=rot(1,0,2*sin(ang))
    f.set('Head',head);f.set('Blink',head)
    if walking:
        sweep=-cos(ang+.055)
        grip=V((103+36*sweep,264-17*sweep**2,900-10*cos(2*ang)))
        tipX=325*sweep
    else:
        grip=V((149+8*sin(ang),235,934+4*sin(ang)))
        tipX=127+33*sin(ang)
    h=ROLLER
    return guide(f,table,t,grip,h,tipX)

def board(table,t):
    """Four steps into the front vestibule of Haru.
    Root motion is in the clip. At 97% scale the sill is 1.775 m ahead,
    0.275 m up. The third footfall must land past it before weight transfer.
    """
    # First two steps on the pavement. Then the leading left leg and the
    # trailing right must both clear the nosing before they can descend.
    def stride(t0,t1,ya,yb,za,zb,high):
        a=clamp((t-t0)/(t1-t0),0,1)
        y=lerp(ya,yb,smooth(.044,.96,a))
        z=lerp(za,zb,smooth(0,.49,a))+high*sin(pi*a)**2
        return y,z+91
    feet={
        -1:stride(.025,.203,-37,538,0,0,85) if t<.39 else stride(.469,.721,538,2078,0,284,129),
         1:stride(.239,.437,9,1228,0,0,110) if t<.68 else stride(.729,.961,1228,2400,0,284,110)
    }
    # As the hips pass a planted heel, the stance shoe rolls over the
    # metatarsal joint. Keeping that joint fixed buys 70–80 mm of reach
    # without dropping the pelvis or sliding the shoes over the edge.
    roll={}
    for s,windows in [(-1,[(.35,.461,.58)]),(1,[(.135,.234,.324),(.622,.727,.825)])]:
        a=-52*sum(smooth(i,j,t)*(1-smooth(j,k,t)) for i,j,k in windows)
        roll[s]=a
        r=a*pi/180
        y,z=feet[s]
        feet[s]=y+120*(1-cos(r))-56*sin(r),z+56*(cos(r)-1)-120*sin(r)-1.45*sin(2*r)
    for s,touch in [(-1,.203),(1,.437),(-1,.721),(1,.961)]:
        # Contact on the heel. Roll forward onto the entire sole.
        a=16*smooth(touch-.081,touch-.024,t)*(1-smooth(touch-.016,touch+.042,t))
        roll[s]+=a
        r=a*pi/180
        y,z=feet[s]
        feet[s]=y-65*(1-cos(r))-91*sin(r),z+91*(cos(r)-1)+65*sin(r)
    y,hip=curve([(0,-4,916),(.072,45,924),(.2,262,886),(.325,589,916),
            (.442,890,862),(.556,1199,918),(.704,1578,876),(.751,1721,917),
            (.842,1946,1104),(.94,2160,1194),(1,2240,1201)],t)
    f=pose(table,'Walk',(t-.44)*2.025)
    for s,(dy,h) in feet.items():
        # Prevent the stance foot from sliding as the pelvis rises.
        hip=min(hip,h+sqrt(max(0,837**2-(dy-y)**2))-(f.anchor('Thigh'+side(s)).z-f.j['Hips'].z))
    d=V((0,y,hip-f.j['Hips'].z))
    for name in f.j:f.j[name]+=d
    for s,(dy,h) in feet.items():
        e=side(s)
        foot=rot(roll[s],0,-s*4)
        f.ik('Thigh'+e,'Calf'+e,'Foot'+e,(s*104,dy,h),(s*.052,1,0),foot)
        f.set('Sole'+e,rot(0,0,-s*4))
        assert abs(f.j['Foot'+e].z-h)<.5,(t,h,f.j['Foot'+e])
    # Slow the sweep, carry the cane over the gap, touch the floor, then
    # bring the shaft vertical so the tip remains in front of the partition.
    rise=smooth(.249,.455,t)
    h=ROLLER+284*rise+124*sin(pi*rise)
    dx=161-136*sin(4*pi*t)*sin(pi*t)*(1-smooth(.37,.72,t))
    gx=149+49*smooth(.67,.94,t)
    gy=y+235-93*smooth(.722,.984,t)
    ty=min(2583,gy+774-34*sin(tau*t))
    gz=h+sqrt(LENGTH**2-(dx-gx)**2-(ty-gy)**2)
    return guide(f,table,t,V((gx,gy,gz)),h,dx)

def guide(f,table,t,grip,h,tipX):
    dz=grip.z-h
    dx=tipX-grip.x
    dy=sqrt(LENGTH**2-dz**2-dx**2)
    q=Q(Z,-atan2(dx,dy))@Q(X,acos(dz/LENGTH))
    local=HANDLE-table['Hand.R'][0]
    wrist=grip-q@local
    f.ik('Arm.R','Forearm.R','Hand.R',wrist,(.23,-.94,-.51),q)
    f.set('Digits.R',q);f.set('Tips.R',q)
    contact=f.j['Hand.R']+q@(local-Z*LENGTH)
    assert abs(contact.z-h)<.22,(t,contact.z,h,wrist)
    return f

def driver(table,action,t):
    f=pose(table,'Idle' if action=='Answer' else action,t)
    if action=='Answer':
        a=sin(pi*t)**2
        # Open hand sweeps towards the entrance, head follows the gesture.
        q=rot(-1-6*a,2*a,16*a)
        f.set('Head',q);f.set('Blink',q)
        w='Hand.R'
        shoulder=f.j[w].lerp(V((371,314,1232+51*cos(4*pi*t))),a)
        h=f.q[w].slerp(rot(126,24,32+11*sin(4*pi*t)),a)
        f.ik('Arm.R','Forearm.R',w,shoulder,(.56,-.28,-.8),h)
        f.set('Digits.R',h);f.set('Tips.R',h)
    return f

def features(mesh,woman):
    # Fit a new jaw, temple, cheek and brow to the shared face UV layout.
    ref=portrait.SKULL
    original=portrait.sculpt
    def sculpt(x,z):
        base=original(x,z)
        def g(a,b,c,d):return gauss(abs(x),a,c)*gauss(z,b,d)
        if woman:
            return base-2.85*g(0,1562,9,12)+1.75*g(49,1562,14,13)+1.85*g(21,1530,7,6)
        return base+3.6*g(0,1573,10,15)+3.1*g(34,1605,19,9)+2.42*g(33,1519,18,18)
    portrait.SKULL=[(z,rx*(1+(.086 if woman else .151)*gauss(z,1516,23)+(.06 if not woman else .022)*gauss(z,1583,51)),
            fr+(1.8 if woman else 4.05)*gauss(z,1513,15),bk-3.6*gauss(z,1603,40)) for z,rx,fr,bk in ref]
    portrait.sculpt=sculpt
    portrait.head(mesh,field=False,round_lid=woman,expressive=True)
    if not woman:
        # A denser, greying brow. Individual shafts and the stippled
        # density underneath follow the same two expression controls.
        for side in SIDES:
            rng=np.random.default_rng(541+side)
            for j in range(72):
                u=j/72
                x=11.6+37*u
                h=1603.3+3.68*sin(u*pi)-u*u+rng.uniform(-2.73,.64)
                length=rng.uniform(2.19,5.53)
                row=[]
                for t in (0,.43,1):
                    px=side*(x+t*length)
                    z=h+sin(pi*t)*.67+t*(4.3-4.6*u)
                    row.append((px,portrait.face(px,z)+.36,z))
                bone=expression.brow(row[1][0],row[1][2])
                portrait.fibre(mesh,row,bone,'514541' if j%8==0 else '312826',Z,.23,.31,side<0)
    portrait.sculpt=original;portrait.SKULL=ref
    # Optical frames with a curved bridge, separate end pieces and temple arms.
    for s in SIDES:
        x0=s*33;z0=1588
        def ring(a,d=0):
            x=25.3*sgnpow(sin(a),1 if woman else .69)
            z=(22 if woman else 15)*sgnpow(cos(a),1 if woman else .73)
            return V((x0+s*x,82.2-x*.122+d,z0+z+x*.049))
        col='9d6747' if woman else '342f30'
        mesh.tube([ring(i*tau/36) for i in range(37)],1.55 if woman else 1.94,HN,col,6,'Metal',guide=Y)
        mesh.tube([(s*56,79,1592),(s*66,77,1593),(s*72,68,1593),(s*80,15,1589),(s*80,-5,1589),(s*78,-16,1571)],[(2.6,3.4),(2.6,3),(2.1,2.8),(2,2.6),(2,3),(2,2.2)],HN,col,7,'Metal',guide=Z)
        mesh.box((s*62,79,1592),(7.2,3,4.3),HN,BRASS,1,'Metal')
        mesh.ell((s*63,80.4,1592),(1.2,.83,1.28),HN,'f8dcac',7,4,'Metal')
        if woman:
            mesh.ell((s*78,8,1547),(4.1,4.1,5.1),HN,'ead7b7',9,5,'Metal')
            mesh.ell((s*79,11,1539),(3.4,3.1,5.5),HN,'ebaa72',8,4,'Metal')
    mesh.tube([(-10,86,1591),(-6,89,1596),(0,90,1597),(6,89,1596),(10,86,1591)],
              1.66,HN,BRASS if woman else '423b39',7,'Metal',guide=Y)
    mesh.track('features')

def hair(mesh,woman):
    colour='593832' if woman else '39393a'
    curvepoints=[(1440,63,48,-74),(1483,85,56,-92),(1520,91,64,-102),(1565,90,76,-108),
                 (1610,88,84,-108),(1645,84,85,-108),(1670,78,77,-98),(1692,65,58,-83),
                 (1710,43,35,-54),(1722,24,11,-36),(1728,1,-4,-6)]
    def lock(a,t,r=0):
        g=abs(a)
        lower=(1644-8*sin(5*a)+5*cos(8*a)-158*smooth(.39,1.18,g)-15*smooth(1.39,2.65,g)+9*cos(12*a)*smooth(.5,1.32,g)) if woman else (
          1642-7*sin(5*a)-27*smooth(.72,1.04,g)-40*gauss(g,1.23,.092)-27*smooth(1.14,1.45,g)-77*smooth(1.61,2.43,g))
        z=lerp(lower,(1727 if woman else 1722),t)
        rx,fr,bk=curve(curvepoints,z)
        v=a+(-.155 if woman else .35)*t+.035*sin(t*6+a*3)+.093*smooth(1.14,2,g)*sin(4*t)
        wave=1.9*sin(a*24+t*.93)+.62*sin(a*41-4*t)+r
        if not woman:wave=.53*wave-10*(1-smooth(1579,1664,z))-21*smooth(1540,1482,z)
        x=sgnpow(sin(v),.96)*(rx+wave)+(-12 if woman else 17)*smooth(1652,1728,z)
        y=(fr+bk)*.5+sgnpow(cos(v),.93)*((fr-bk)*.5+wave)
        return V((x,y,z+.76*r*smooth(1698,1728,z)))
    rows=[]
    count=80
    for i in range(22):
        t=max(0,(i-1)/20)
        row=[]
        for k in range(count+1):
            u=k/count;a=(u-.5)*tau
            v=lock(a,t,-10 if i==0 else 0)
            f=.923+.096*sin(a*35)+.044*sin(12*a+.6*t)
            col=shade(colour,f) if woman else tint(shade(colour,f), '9a938d',.83*gauss(abs(a),1.55,.4)*(1-t)**2)
            row.append(mesh.pt(v,HN,col,(u,t)))
        rows.append(row)
    mesh.grid(rows,False,mat='Hair')
    mesh.poly(rows[-1],mat='Hair',flip=True)
    # Crown breaks into separately outlined tapered, combed strands.
    for k in range(34):
        a=(k-.072*sin(k*4))/34*tau-pi
        pts=[lock(a,t/11*.91,1.2) for t in range(12)]
        col='704438' if woman else '686563' if k%4 else '928880'
        rad=[.1,.65,1.22,1.11,.95,.82,.74,.7,.68,.51,.41,.09]
        mesh.tube(pts,[v*.69 for v in rad] if woman else rad,HN,shade(col,.72+.21*sin(13*k)),4,'Hair',guide=Y)
    if not woman:
        for i in range(15):
            base=1629+i*3
            span=[(-62,41,base-13),(-51,63,base),(-33,76,base+6),
                  (-12,82,base+13),(11,81,base+20),(36,68,base+23),
                  (57,44,base+24),(68,13,base+22)]
            pts=[(x,y-i*i*.12,z+.6*cos(i*2)) for x,y,z in span]
            mcol=shade('474545',.9+.19*sin(i*13))
            mesh.tube(pts,[(2,2),(4,4),(5,4),(6,5),(6,5),(7,5),(6,4),(1,1)],HN,mcol,7,'Hair',guide=Z)
    if woman:
        # Smooth arcs in angle and height. Orient the breadth of each lock
        # across the local tangent so its tips taper around the temples.
        for s in SIDES:
            rng=np.random.default_rng(719+s)
            for r in range(14):
                fine=r>=7
                strand=(r%7-3)/3
                d=strand*6.2+1.71*s
                end=rng.uniform(-13,9)-(11 if fine else 0)
                verts=[(.048,1689),(.126,1663),(.216,1641),(.369,1626),
                       (.602,1614),(.868,1601),(1.04,1579+end)]
                path=[(j,a+.085*strand+.037*s+.018*sin(r*2+j*.682),
                       z+d*(.41+.61*sin(j*pi/6))+.76*cos(j*1.41+r))
                      for j,(a,z) in enumerate(verts)]
                rows=[]
                for i in range(13):
                    t=i/12;u=6*t
                    bend=sin(t*pi)
                    a,z=curve(path,u)
                    left=curve(path,u-.12);right=curve(path,u+.12)
                    dx=(right[0]-left[0])*84
                    dz=right[1]-left[1]
                    length=sqrt(dx*dx+dz*dz)
                    width=(.47 if fine else 6.4+1.5*cos(r*4))*(.036+.964*bend**.69)
                    row=[]
                    for k in ((-1,1) if fine else (-1,-.5,0,.5,1)):
                        phi=s*(a-k*width*dz/length/84)
                        h=z+k*width*dx/length
                        rx,fr,bk=curve(curvepoints,h)
                        layer=6.17+.85*sin(r*2.8) if fine else 3.22+1.84*(1-k*k)+.92*sin(r*2.8)
                        lift=layer*bend-3.6*(1-bend)
                        p=(sin(phi)*(rx+lift),.5*(fr+bk)+cos(phi)*(.5*(fr-bk)+lift),h)
                        tone=.89+.063*sin(r*5)+.108*(1-k*k)
                        uv=(.12+.052*r+(.001 if fine else .012)*k,1-t)
                        row.append(mesh.pt(p,HN,shade('5e3b32' if not fine else '4d322e',tone),uv))
                    rows.append(row)
                mesh.grid(rows,False,flip=s>0,mat='Hair')
    mesh.track('hair')


def create(name,partial=False):
    woman=name=='minseo'
    table=rest_skeleton(True,False)
    if woman:
        from offshift import thumb_rig
        thumb_rig(table,False)
    rig=build_rig(name,expression.rig(table))
    mats={'Weave':material('217_Cloth',.77,color_tex=textile_texture(),repeat=True),
          'Tech':material('217_Equipment',.43),'Skin':material('217_Skin',.65),
          'Metal':material('217_Hardware',.27,.53),
          'Hair':material('217_Hair',.48,color_tex=portrait.painted_fibres()),
          **portrait.portrait_materials("217",name)}
    m=Mesh(name.title())
    features(m,woman)
    hair(m,woman)
    parts=[m]
    if not partial:
        dress(m,woman)
        if woman:
            shaft=Mesh('Cane','Tech')
            cane(shaft)
            parts.append(shaft)
            from offshift import coffee
            parts.append(coffee(-1,True))
    textile_uv(parts)
    return rig,table,[mesh.realise(rig,mats) for mesh in parts]


def cane(m):
    # Roller tip at z=20 mm on level pavement, constant-contact technique.
    h='Hand.R'
    P=lambda t:HANDLE-Z*t
    def span(a,b,r,col,mat='Tech'):
        m.tube([P(a),P(b)],r,h,col,12,mat,guide=X)
    span(-98,127,13.8,'16212b')
    span(-103,-92,15.3,'55616a')
    for x in range(-85,108,9):span(x,x+3,14.5,'293642')
    m.ell(P(-103),(15,15,10),h,INK,10,6)
    m.tube([P(-92)+Y*7,P(-102)+Y*27,P(-134)+Y*36,P(-158)-Y*10,P(-122)-Y*13,P(-99)-Y*7],2.8,h,'624031',6)
    span(116,141,13,'7b8a99','Metal')
    span(138,1001,8.7,'f9faf6')
    for joint in (356,616,878):
        span(joint-15,joint+12,9.7,'dae0e1','Metal')
        span(joint,joint+5,9.8,'626970')
    span(1000,1153,8.8,'e33222')
    span(1153,1197,8.7,'ebeedd')
    span(1170,1191,10.2,'677188')
    m.ell(P(LENGTH),(ROLLER,ROLLER,ROLLER),h,'f1eae3',15,10)
    m.track('folding cane')

def hand(m,s,woman,casual=False):
    held=woman and s>0
    h='Hand'+side(s);D='Digits'+side(s);T='Tips'+side(s)
    skin='d59b7e' if casual else TONE if woman else 'c58a68'
    m.loft([(741,s*240,23,14,27),(750,s*241,23,19,37),(774,s*242,24,20,39),(791,s*242,23,19,37),
            (823,s*241,17,20,29),(850,s*241,17,26,28),(882,s*240,15,30,31)],
           14,lambda p,a,k:series(p.z,[(742,h),(834,h),(880,'Forearm'+side(s))]),
           lambda p,a,k:shade(skin,.97+.08*cos(a)),'Skin',expo=.81)
    for i,(y,l,r) in enumerate([(53,70,9.51),(34,77,9.9),(15,71,9.32),(-3,57,8.92)]):
        if held:
            # Wrap around the front of a cylindrical rubber handle.
            z=785-i*18.6
            pts=[(240,40,z+4),(231,47,z+2),(219,51,z),(208,51,z),
                 (198,46,z-1),(191,37,z-2),(190,26,z-3),(191,19,z-6)]
            bone=h
        else:
            curl=[23,37,38,25] if woman else [26,33,38,28.55] if s>0 else [35.5,33,37,27]
            curve_x=curl[i] if woman or casual else 32
            pts=[(s*(241-curve_x*u**1.69),y+(23-y)*u*.09,759-l*u) for u in (0,.19,.38,.47,.67,.75,.91,1)]
            bone=lambda p,a,k:series(p.z,[(697,T),(724,D),(744,D),(764,h)])
        m.tube(pts,[r*f for f in (1.04,1.02,.93,.99,.89,.97,.8,.46)],bone,skin,8,'Skin',guide=Y)
        if not held:m.ell(V(pts[-2])+X*s*5,(2,5.5,6.9),bone,'edb6a1',7,4,'Skin',rot=axisrot(Y,s*25))
    thumb=[(s*234,38,809),(s*224,49,797),(s*207,49,783),(s*194,44,770),(s*192,42,761),(s*190,42,755)]
    if casual or (woman and s<0):
        thumb=[(s*x,y,z) for x,y,z in [(234,38,809),(226,50,803),(214,53,804),(202,48,806),(190,42,808),(181,37,809),(177,34,808)]]
    if held:thumb=[(231,13,817),(222,6,808),(209,3,797),(197,6,786),(192,13,779),(190,16,774)]
    tw=lambda p,*_:wmix(h,'Thumb'+side(s),smooth(232,208,abs(p.x)))
    m.tube(thumb,[(13,15),(15,14),(13,11),(11,10),(10,9)]+([(8,8)] if len(thumb)==7 else [])+[(5,5)],tw if len(thumb)==7 else h,skin,9,'Skin',guide=Y)
    if woman and s<0:
        m.loft([(846,s*241,17,28,29),(850,s*241,17,28,29),(860,s*241,17,28,29)],14,'Forearm.L',BRASS,'Metal')
        m.box((-269,17,854),(6,21,26),'Forearm.L',BRASS,3,'Metal')
        m.box((-273,17,854),(3,17,22),'Forearm.L','393054',1,'Tech')

def shoes(m,s,woman):
    from isol_uniform import SOLE,UPPER
    foot='Foot'+side(s)
    cx=100*s
    skin=lambda p,*_:shoe_w(p,s)
    outline=[(cx+s*(x+w),y) for y,w,x in SOLE[::-1]]+[(cx+s*(x-w),y) for y,w,x in SOLE]
    layers=[(4,.998,'9e5838' if woman else '151718'),(9,1.02,'bc7c52' if woman else '171b22'),
            (13,1.005,'d4cbbd' if woman else '564c44'),(27,1.007,'f4e9d9' if woman else '322d2a'),
            (30,.98,'dab19e' if woman else '735946'),(33,.975,'ebdfcd' if woman else '36261e')]
    rows=[]
    for z,u,c in layers:
        current=[]
        for x,y in outline:
            v=V((cx+(x-cx)*u,y,z+8*smooth(135,185,y)+5*gauss(y,36,24)))
            current.append(m.pt(v,skin(v),c))
        rows.append(current)
    m.grid(rows,caps=True,flip=s<0,mat='Tech')
    def surface(y,a,d=0):
        width,height=curve(UPPER,y)
        _,bias=curve(SOLE,y)
        return V((cx+s*(bias+(width+d)*sgnpow(sin(a),.83)),y,
                  28+(height-32+d)*sgnpow(cos(a),.69)))
    rows=[]
    for y,_,_ in UPPER:
        row=[]
        for i in range(17):
            p=surface(y,pi*(i/16-.5))
            col=('f7eeec' if y<119 else 'e1d2c3') if woman else '4a3127'
            row.append(m.pt(p,skin(p),shade(col,.83+.16*sin(i*pi/16))))
        rows.append(row)
    m.grid(rows,False,flip=s>0)
    for i in [0,-1]:m.poly(rows[i],'Weave',flip=(i==-1)==(s>0))
    m.loft([(81,cx,-13,38,42),(128,cx,-14,38,45),(185,cx,-14,37,44),(245,cx,-14,42,43)],
           16,lambda p,a,k:wmix(foot,'Calf'+side(s),smooth(104,161,p.z)),'dbc9af' if woman else INK)
    m.tube([surface(127-10*cos(a),a,1.3) for a in [pi*(i/12-.5) for i in range(13)]],
              1.75,skin,'9e7664' if woman else '231a17',5,'Tech',guide=Y)
    colour=TEAL if woman else '2b1e17'
    for u in [-1,1]:
        m.tube([surface(y,u*angle,4) for y,angle in [(-69,.26),(-38,1.15),(0,1.24),(32,1.17),(55,.89),(81,.85)]],
               [(7,6),(9,5),(8,5),(10,6),(9,4),(2,3)],skin,colour,7,guide=Z)
    for i in range(5):
        y=50+i*12
        for u in SIDES:
            m.tube([surface(y,.58*u,6),surface(y+6,.0,14),surface(y+12,-.58*u,6)],3.25,skin,'eee5ce' if woman else '221b19',6,'Weave')
    m.box((cx,-77,78),(42,10,26),foot,colour,4)
    m.box((cx,-82,78),(32,4,8),foot,BRASS,1,'Tech')


def sleeve(m,woman,s):
    cloth='efe1c3' if woman else '9bcce5'
    def sw(p,a=0,k=0):return arm_w(p.z,s)
    points=[(862,240,12,32,38),(874,240,12,36,38),(901,240,10,34,39),
            (904,240,10,49,50),(912,240,10,52,53),(924,240,9,49,52),
            (954,238,7,48,53),(972,238,4,50,53),(984,237,0,48,51),
            (1018,232,-8,52,56),(1054,227,-12,52,57),(1074,223,-14,53,54),
            (1082,223,-15,51,56),(1096,220,-14,56,59),(1105,218,-13,55,58),
            (1125,215,-11,55,58),(1155,211,-10,57,61),(1197,208,-8,59,64),
            (1232,204,-4,64,70),(1260,202,-4,65,72),(1347,184,0,65,75),
            (1375,183,-2,61,61),(1392,181,-4,56,56),(1413,176,-6,46,43),
            (1424,166,-4,28,36),(1429,163,-5,11,20)]
    def shape(a,z,d=0):
        x,y,rx,ry=curve(points,z)
        w=gauss(z,1095,81)
        fold=3.73*sin(z*.025+4*a)+3*cos(7*a+z*.023)*gauss(z,1213,111)+w*4.2*sin(z*.142+1.95*cos(a))
        if not woman:fold+=3
        r=d+fold*.63
        return V((s*(x+(rx+r)*sin(a)),y+(ry+r)*cos(a),z))
    levels=[p[0] for p in points]
    soft_panel(m,levels,lambda u,z:shape(tau*u,z),sw,lambda u,z:shade(cloth,.916+.073*cos(tau*u)+.031*sin(37*u+.053*z)-.16*gauss(z,894,9)),22,flip=s<0)
    # The shoulder and cuff are closed separately, including where the
    # clavicle rotates away from the arm to lift a hand.
    m.ell((s*170,-3,1390),(54,55,39),'Clavicle'+side(s),cloth,18,10)
    m.ell((s*241,12,866),(34,38,9),'Forearm'+side(s),shade(cloth,.77),14,6)
    for a in (1.5,1.54):
        pts=[shape(a,z,2) for z in levels[6:-2]]
        stripe(m,pts,1.6,(s,0,0),sw,shade(cloth,.73))
    outer=shape(1.5,882,3)
    m.ell(outer,(3,7,7),sw(outer),LEATHER if woman else SILVER,10,5,'Tech')
    for z in ([918,926] if woman else [874,906]):
        soft_panel(m,[z,z+2],lambda u,v:shape(u*tau,v,2.4),sw,shade(cloth,.78),17,flip=s<0)
    if not woman:
        # Route badge on the upper sleeve.
        p=shape(1.48,1284,1.4)
        m.box(p,(8,83,91),sw(p),BLUE,4,'Tech')
        m.ell(p+X*5*s,(4,31,31),sw(p),'edf8f5',14,7,'Weave')
        m.ell(p+X*7*s,(4,25,25),sw(p),TEAL,14,7,'Weave')
        for d in [-1,1]:m.box(p+V((s*12,d*10,0)),(3,8,27),sw(p),PAPER,1.3,'Tech',rot=axisrot(X,24))

def clothes(m,woman):
    coat='f1e3c5' if woman else '243d5c'
    seam='b3956d' if woman else '5d8099'
    neck=lambda p,a,k:series(p.z,[(1394,'Chest'),(1462,'Neck'),(1523,HN)])
    expression.neck(m,neck,'deb092' if woman else 'c89272')
    profile=[(905,187,113,-147),(912,192,118,-148),(937,187,117,-144),(983,172,116,-128),
        (1001,168,114,-125),(1025,164,109,-124),(1064,157,103,-118),
        (1094,154,106,-116),(1111,153,105,-117),(1145,158,112,-114),
        (1187,167,114,-115),(1217,174,118,-117),(1265,180,126,-114),
        (1304,181,121,-108),(1328,184,114,-107),(1350,185,102,-99),
        (1375,193,89,-94),(1396,189,76,-87),(1410,164,69,-80),
        (1428,112,68,-77),(1437,71,61,-64),(1445,61,55,-60)]
    def P(a,z,d=0):
        rx,fr,bk=curve(profile,z)
        v=1.74*cos(7*a+z*.017)+2.61*sin(11*a-z*.021)+2.14*cos(15*a+z*.013)
        r=d+v*(1-.6*smooth(1270,1430,z))
        r+=2.55*sin(z*.087+3*cos(a))*gauss(z,1091,91)
        if not woman:
            r+=10+17*gauss(z,1122,127)+6*gauss(z,1377,83)
        return V(((rx+r)*sgnpow(sin(a),.89),.5*(fr+bk)+(.5*(fr-bk)+r)*sgnpow(cos(a),.93),z))
    def wt(p):return torso_w(p.z)
    zs=[p[0] for p in profile]
    levels=zs if woman else [984,991,995]+zs[5:]
    n=42
    soft_panel(m,levels,lambda u,z:P(u*tau,z),wt,
        lambda u,z:shade(coat,.91+.052*sin(tau*13*u+z*.017)+.037*cos(31*u)+.03*sin(102*u)),n)
    for s in SIDES:
        # Folded lapels meet at the centre placket.
        def vee(z):return .004+.63*smooth(1144 if woman else 1156,1444,z)
        lapels=[z for z in zs if z>1141]
        soft_panel(m,lapels,lambda u,z:P(s*u*vee(z),z,4),wt,TEAL if woman else 'a6d3e9',8,flip=s<0)
        soft_panel(m,lapels,lambda u,z:P(s*(vee(z)+u*.225*smooth(1144,1217,z)),z,5+4*u),wt,
                   lambda u,z:shade(coat,1+.034*u),4,flip=s<0)
        soft_panel(m,lapels,lambda u,z:P(s*(vee(z)+(.212+.022*u)*smooth(1144,1217,z)),z,11),wt,seam,1,flip=s<0)
        edge=[P(s*(.58+.39*t),1031+83*t,6) for t in (0,.15,.32,.5,.65,.84,1)]
        stripe(m,edge,14,(s*.62,.87,0),wt,seam)
        stripe(m,[p+Y*2 for p in edge],7,(s*.62,.87,0),wt,shade(coat,.71))
    soft_panel(m,[z for z in levels if z<1188],lambda u,z:P(u*.052-.095,z,4),wt,seam,2)
    for z in ([968,1058,1153] if woman else [1031,1092,1154]):
        pos=P(.063,z,7)
        m.ell(pos,(10,4,10),wt(pos),LEATHER if woman else INK,12,5,'Tech')
        for s in SIDES:m.ell(pos+V((s*2.25,4,0)),(1.2,1.08,1.6),wt(pos),BRASS,6,4,'Metal')
    if woman:
        # Rolled silk neckerchief with a tucked, printed corner.
        scarf='ae3934'
        bands=[(1396,0,8,86,76),(1412,0,4,96,86),(1425,0,0,95,84),
               (1431,0,0,89,80),(1444,0,-4,97,85),(1451,0,-5,91,85),
               (1462,0,-5,79,72),(1469,0,-7,61,64)]
        m.loft(bands,29,neck,lambda p,a,k:shade(scarf,1+.086*cos(k*3)+.086*sin(8*a+k)),deform=lambda p,a,k:p+Z*(6*sin(3*a+k*.45)))
        m.ell((-28,94,1410),(31,23,30),'Chest',scarf,12,8,expo=.72)
        for s in SIDES:
            for j in range(7):
                t=j/6
                u=-.19+t*s*.19;z=1414-(104 if s>0 else 151)*t
                if j:
                    last=pts
                pts=[P(u+r*(.114-.071*t),z,9.5+6*(1-t)+3.2*sin(t*pi)) for r in [-1,1]]
                if j:m.quad([*last,*pts[::-1]],'Chest','dc8a4c' if j==5 else scarf,flip=False)
    else:
        # Driver uniform. Open blue vest around a shirt, tie and magnetic card.
        for s in SIDES:
            raw=[P(s*a,z,11) for a,z in [(0,1431),(.53,1441),(.56,1383),(.28,1351)]]
            m.slab(raw,(0,3,0),'Chest','deeff4')
        m.ell(P(0,1408,13),(25,14,25),'Chest',BLUE,12,6,expo=.73)
        tie=[1190,1212,1250,1284,1311,1339,1362,1392]
        soft_panel(m,tie,lambda u,z:P((u-.5)*(.32-.25*gauss(z,1190,10)),z,11),wt,'18436f',5)
        for z in [1220,1290,1350]:
            stripe(m,[P(i/100,z-49*i/100,15) for i in range(-14,17,5)],7,Y,wt,'7bbcca')
        m.loft([(1422,0,-5,72,74),(1441,0,-5,65,66),(1463,0,-6,60,64)],
               18,neck,'d3e8ee',expo=.91)
        p=P(-.602,1295,8)
        q=axisrot(Z,18)
        def tag(x,z,w,h,c,y=6):
            m.box(p+q@V((x,y,z)),(w,3.4,h),'Chest',c,1.6,'Tech',rot=q)
        tag(0,0,95,45,'142943',1.7);tag(0,0,90,39,'f4f1df',4)
        tag(-30,0,22,28,'1c95a3',7)
        for k in range(3):tag(12,9-k*9,46-k*5,4,INK,7)
        tag(0,23,20,8,SILVER,7)
        # Seven-segment route number on the other side of the vest.
        p=P(.69,1295,18);q=axisrot(Z,-19)
        tag(0,0,77,42,'1c334a',4)
        for x,group in zip((-22,0,22),('abdeg','bc','abc')):
            for key,dx,dz in [('a',0,13),('b',7,6.5),('c',7,-6.5),('d',0,-13),('e',-7,-6.5),('g',0,0)]:
                if key in group:tag(-x-dx,dz,3 if dx else 14,12 if dx else 3,'effadf',7)
    if woman:satchel(m,P,wt)
    m.track('torso')

def dress(m,woman):
    from isol_uniform import pants
    clothes(m,woman)
    for s in SIDES:
        sleeve(m,woman,s)
        hand(m,s,woman)
        pants(m,s,'34535c' if woman else '243040',field=False)
        shoes(m,s,woman)
    m.track('arms hands slacks and shoes')


def satchel(m,P,wt):
    # A worn recorder case worn cross-body. Both ends of the strap run
    # behind the brass fittings. Each segment inherits its torso weights.
    def strap(points,normal):
        stripe(m,points,31,normal,wt,'663223')
        stripe(m,[p+normal*2.1 for p in points],24,normal,wt,'a45630')
        stripe(m,[p+normal*3.4+X*9 for p in points],1.7,normal,wt,'efb367')
    chest=[P(a,z,d) for a,z,d in [(1.15,1416,4),(1.015,1397,10),(.769,1342,11),(.562,1295,23),
               (.451,1256,17),(.258,1199,17),(.11,1154,19),(.068,1129,22),(-.06,1089,38),(-.13,1068,56)]]
    back=[P(a,z,9) for a,z in [(1.92,1417),(2.13,1396),(2.46,1331),(2.81,1237),
                               (3.08,1167),(3.4,1112),(3.89,1048),(4.19,1022),(4.58,1018)]]
    strap(chest[2:],Y);strap(back[1:],-Y)
    bridge=[chest[2],V((143,78,1370)),V((148,68,1392)),V((148,55,1413)),
            V((145,40,1423)),V((145,23,1428)),V((145,4,1431)),V((147,-24,1430)),
            V((151,-45,1422)),V((153,-60,1414)),V((157,-72,1398)),back[1]-Y*2.5,back[2]]
    # Leather folds around the shoulder. Keep a real cross-section so
    # both the top and the edge survive back-face culling in the game.
    m.tube(bridge,(15.75,4.6),lambda p,a,k:wt(p),'954322',10,'Weave',guide=X,expo=.45)
    for s in [-1,1]:
        m.tube([p+X*(s*11.9) for p in bridge],1.86,lambda p,a,k:wt(p),'d59056',6,'Weave',guide=X)
    strap([back[-1],V((-178,-10,1019)),V((-171,38,1023)),V((-159,83,1034)),V((-142,111,1049))],-X)
    p=V((-82,143,989));q=rot(0,5,21)
    def box(x,y,z,a,b,h,col,r=3,mat='Weave'):
        m.box(p+q@V((x,y,z)),(a,b,h),'Hips',col,r,mat,rot=q,s=3)
    box(0,0,0,172,76,142,LEATHER,18)
    box(0,33,1,168,22,125,'6b3729',10)
    box(0,45,17,159,13,92,'a75930',6)
    box(0,51,13,151,5,73,'af6036',2)
    for s in SIDES:
        box(s*70,-4,73,35,13,20,BRASS,3,'Metal')
        box(s*70,-4,82,28,6,12,LEATHER)
        box(s*60,53,-10,19,9,92,'56291d')
        box(s*60,58,-24,22,5,16,BRASS,2,'Metal')
    # Portable two-channel recorder with windscreen, gain dials, battery
    # indicator and diagonal zipper pull on the flap.
    box(-8,1,85,81,41,32,INK,6,'Tech')
    for s in SIDES:
        m.ell(p+q@V((-8+s*24,2,110)),(22,21,20),'Hips','30313d',11,7,'Weave')
    box(-6,21,86,46,4,11,'070912',1,'Tech')
    for i in range(5):box(-19+i*7,23,85,3,2,3+i,'64cd91' if i<4 else 'ed552c',.6,'Tech')
    box(0,55,25,56,5,19,'422419')
    for j in range(5):box(-14+7*j,58,25,2.5,1.2,5+5*cos(j*1.9),PAPER,.48,'Tech')
