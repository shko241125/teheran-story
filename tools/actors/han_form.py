"""Isol's fitted body. All figure stations are in mm in rig coordinates.
MakeHuman sections are re-centred from an A-pose to the motion skeleton;
we only keep section statistics. The two outfits use the same foundation.
"""
from pathlib import Path
import json
from actor_geometry import curve, lerp, smooth, gauss, sin, cos, tau, pi, shade, sgnpow, V

data=json.loads(Path(__file__).with_name('form.json').read_text())
measure=data['section']

def torso(z,field=False):
    # Back length, acromion slope and collar cut are authored for this rig.
    if z<1270:
        _,w,d=curve(measure,z)
        y=curve([(940,-8),(1050,-4),(1130,-1),(1230,7),(1270,11)],z)[0]
        w+=2-5*gauss(z,1101,63)
        d=d*.98+2
    else:
        w,d,y=curve([(1270,151.4,212,11),(1290,150,204,8),(1321,147,184,4),
             (1356,152,167,1),(1377,158,150,-1),(1395,146,140,-2),
             (1406,123,127,-4),(1418,94,111,-5),(1430,57,96,-6),
             (1438,48,90,-6),(1461,48,91,-6)],z)
    if field:
        w+=12+4*gauss(z,1120,102)
        d+=21
    return w,y+d/2,y-d/2

# The arms hang close to the torso at the deltoid. Interpolate back to
# the fixed wrist targets instead of scaling the hand and its cup.
def arm(s,z,a,d=0,field=False):
    x,y,rx,ry=curve([(836,241,17,34,35),(886,237,13,33,37),(950,224,5,38,41),
        (1025,207,-8,43,46),(1095,195,-16,39,41),(1152,186,-16,41,46),
        (1230,177,-9,42,49),(1314,170,-4,43,49),(1358,165,-2,46,53),
        (1386,154,-1,44,49),(1406,139,-2,34,40),(1418,123,-3,25,32),
        (1433,98,-4,7,12)],z)
    h=smooth(1350,1433,z)
    fold=(2.4*sin(.13*z+1.9*cos(a))*gauss(z,1091,46)+1.5*cos(4*a+.09*z)*gauss(z,906,45))
    r=d+fold+(11 if field else 0)
    return V((s*x+(rx+r)*sin(a),y+(ry+r)*cos(a),z-h*(8+s*sin(a)*6)))

# Positive half of a split trouser block. Each thigh is solved on a full
# loop until the inseam, then the loops open into mirror halves of the seat.
def leg_point(s,z,a,field):
    low,high,depth=curve(measure,min(770,z))
    x,y=curve([(140,100,-15),(315,98,-14),(419,94,-7),(501,91,12),
               (628,87,7),(753,85,3),(811,84,-2),(840,84,-5)],z)
    ease=12 if field else 0
    cuff=smooth(260,164,z)
    w=(high-low)*.48+ease
    w=lerp(w,x,smooth(734,840,z))
    h=depth*.48+ease
    w=lerp(w,50 if field else 35,cuff)
    h=lerp(h,56 if field else 39,cuff)
    # A continuous patella, medial calf and the alternating side seams.
    lift=3.6*gauss(z,498,32)*max(0,cos(a))+2.4*gauss(z,361,62)*max(0,-sin(a))
    if field:lift+=1.8*sin(z*.126+cos(a)*2)*gauss(z,464,72)
    return V((s*(x+(w+lift)*sin(a)),y+(h+lift)*sgnpow(cos(a),.92),z))

def legs(m,s,colour,field):
    from isol_uniform import leg_w
    from isol_workwear import soft_panel
    n=18 if field else 26
    rows=[]
    levels=[145,170,194,216,234,260,286,318,341,364,389,419,441,465,481,494,
            505,519,538,559,584,608,635,666,692,719,748,770,792,810,826,840]
    def wt(p):return leg_w(s,p.z,p.x)
    for z in levels:
        row=[]
        for k in range(n):
            a=k*tau/n-pi/2
            p=leg_point(s,z,a,field)
            if z==840 and k==0:p.x=0
            tone=.94+.05*cos(a)+.064*sin(a)-.075*gauss(z,489,18)*max(0,-cos(a))
            row.append(m.pt(p,wt(p),shade(colour,tone)))
        rows.append(row)
    m.grid(rows,flip=s<0,caps=(True,False))
    pelvis=[rows[-1]+[rows[-1][0]]]
    for z in (847,856,868,880,895,910,927,950,970,988,1004,1020,1036,1050):
        row=[]
        _,w,d=curve(measure,z)
        w+=9*gauss(z,913,55)+(9 if field else 1)
        d+=21 if field else 6
        cy=-11+8*smooth(934,1040,z)
        for k in range(n+1):
            a=k*pi/n
            t=smooth(840,890,z)
            q=leg_point(s,840,2*a-pi/2,field)
            p=q.lerp(V((s*w*sin(a),cy+.5*d*sgnpow(cos(a),.88),z)),t)
            p.z=z
            if k in (0,n):p.x=0
            row.append(m.pt(p,wt(p),shade(colour,.94+.045*cos(a)-.055*gauss(z,985,24))))
        pelvis.append(row)
    m.grid(pelvis,False,flip=s<0)
    def panel(u,z):
        a=1.55+.115*sin((z-361)*.008)+.038*u
        return leg_point(s,z,a,field)+V((s*1.4,0,0))
    soft_panel(m,levels[3:],panel,wt,'536373' if field else '4e505e',1,flip=s<0)
    if field:
        def knee(u,z):
            a=(u*2-1)*(.69+.21*gauss(z,505,59))
            return leg_point(s,z,a,True)+V((s*3*sin(a),3*cos(a),0))
        soft_panel(m,levels[11:21],knee,wt,'263745',10,flip=s<0)
        for y in (458,474,545,555):
            soft_panel(m,[y,y+4],lambda u,z:knee(u,z)+V((0,2,0)),wt,'546574',9,flip=s<0)
        from isol_uniform import cargo
        start=len(m.verts)
        cargo(m,s)
        for p in m.verts[start:]:
            p.x-=s*6
