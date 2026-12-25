"""Two lightweight, independent Gangnam commuter designs. Both share the
locomotion rig. Their shirts and trousers multiply two runtime material colours.
The 256 px portrait atlas, hands, shoes and accessories are all part of each GLB.
"""
from actor_geometry import *
from actor_motion import side,SIDES
from actor_portrait import SKULL,skin_uv,face

INK='28252d'
BOOT='32282b'
SHIRT='fffefd'
SLACK='858991'
TEAL='206674'
LIGHT='dbe9eb'
HEAD='Head'

def face_and_hair(mesh,woman,skin,courier=False):
    widen=1. if woman else 1.081
    hair='3d292a' if woman else '201f26'
    zs=[1488,1498,1512,1527,1536,1548,1556,1562,1576,1590,1606,1624,1649,1677]
    angles=[0,10,24,40,58,78,102,136]
    angles=[radians(v) for v in (angles+[180]+[360-a for a in angles[:0:-1]])]
    rows=[]
    for z in zs:
        rx,fr,bk=curve(SKULL,z)
        row=[]
        for a in angles:
            x=rx*sin(a);cs=cos(a)
            y=face(x,z) if cs>0 else (fr+bk)*.5+(fr-bk)*.5*cs
            # Squarer lower face on the man, softer eyes and nose on the woman.
            px=x*widen*(1+(.005 if woman else .113)*gauss(z,1518,21))
            y+=(2.1 if woman else 1.5)*gauss(x,0,10)*gauss(z,1562,12)
            z0=z-(0 if woman else 8)*gauss(z,1490,17)
            col=shade('fffdfb',.82+.18*smooth(-.5,.3,cs)-.12*gauss(z,1649,13))
            row.append(mesh.pt((px,y,z0),HEAD,col,skin_uv(x,z)))
        rows.append(row)
    mesh.grid(rows,caps=True,mat='Portrait')
    for s in SIDES:
        mesh.ell((s*70*widen,0,1569),(11,15,28),HEAD,shade(skin,.95),6,3)
        if woman:mesh.ell((s*78,8,1552),(4,4,5),HEAD,'f0d9b4',4,2)
    if courier:
        courier_cap(mesh)
        mesh.track('portrait & cap')
        return
    # The lower hairline sweeps into a parted fringe and a tapered neckline.
    rows=[]
    n=20
    for level in range(7 if woman else 6):
        row=[]
        for j in range(n):
            a=j*tau/n
            u=sin(a);v=cos(a)
            if woman:
                fringe=smooth(.52,.805,v)
                base=1468+9*sin(a*6+.4)-7*u-26*gauss(v,.42,.32)
                base=lerp(base,1590+58*gauss(u,-.34,.334)+20*gauss(u,.43,.24),fringe)
                layers=[(80,86,base,-8),(95,101,max(1504,base+5),-10),(96,102,max(1572,base+12),-7),
                        (89,98,max(1634,base+17),-6),(74,86,1678-6*u,-6),
                        (47,61,1702-3*u,-13),(11,16,1711,-13)]
            else:
                fringe=smooth(.35,.76,v)
                base=1528+47*(1+v)
                base=lerp(base,1612+34*gauss(u,.44,.22)+9*gauss(u,-.46,.27)-9*gauss(u,-.10,.14),fringe)
                layers=[(68,72,base,0),(82,94,max(1590,base+9),-6),
                        (85,102,max(1640,base+22),-3),(74,91,1680+7*v-5*u,-3),
                        (49,61,1700+6*v-4*u,-8),(16,17,1713,-14)]
            rx,ry,z,y=layers[level]
            x=rx*u+(-5 if woman else -13)*smooth(0,5,level)
            power=1+.093*sin(a*6+.24*level)-.11*sin(a*9-.51*level)
            power*=.70+.38*sin(level*.51+.18)
            row.append(mesh.pt((x,y+ry*v,z),HEAD,shade(hair,power)))
        rows.append(row)
    mesh.grid(rows,caps=(False,True))
    for s in SIDES:
        # Tapered temple locks. Leave a sliver of ear visible under the hair.
        width=s*(73 if woman else 78)
        mesh.tube([(width,20,1548 if woman else 1577),(width,23,1610),(width*.87,45,1644)],
                  [(3,4),(10,18),(12,17)],HEAD,hair,4,caps=False)
    if woman:
        # Bob lower edge folds back in and hides the underside.
        edge=[]
        for idx in rows[0]:
            p=mesh.verts[idx]
            edge.append(mesh.pt((p.x*.81,p.y*.82,p.z+21),HEAD,shade(hair,.62)))
        mesh.grid([edge,rows[0]])
        for s in SIDES:
            mesh.tube([(s*55,65,1632),(s*75,58,1588),(s*82,53,1530),(s*74,51,1460),(s*65,56,1442)],
                      [(6,5),(10,7),(10,5),(6,4),(.9,1)],HEAD,shade(hair,1.16),5,caps=False)
    else:
        # Single swept forelock makes the profile recognisable at street scale.
        mesh.tube([(-50,59,1634),(-27,83,1633),(16,84,1654),(48,61,1670)],
                  [4,8,15,10],HEAD,shade(hair,1.12),5,guide=Z,caps=False)
    mesh.track('portrait & cut')

def torso_weight(p,a=0,k=0):
    return series(p.z,[(987,'Hips'),(1083,'Waist'),(1253,'Chest')])

def clothes(mesh,woman,skin):
    # A crisp short-collar shirt and gathered linen blouse.
    neck=lambda p,a,k:series(p.z,[(1415,'Chest'),(1471,'Neck'),(1516,HEAD)])
    mesh.loft([(1375,0,3,76,63),(1440,0,2,56,49),(1520,0,6,47,49)],9,neck,
              lambda p,a,k:shade(skin,[.75,.96,.79][k]),caps=False)
    if woman:
        top=[(978,0,-3,159,105),(1035,0,-4,157,108),(1092,0,-6,133,95),
             (1163,0,-5,139,99),(1250,0,11,162,122),(1295,0,17,166,119),
             (1368,0,1,190,93),(1399,0,-3,173,89),(1429,0,1,72,72)]
    else:
        top=[(960,0,-3,148,103),(1001,0,-4,156,108),(1028,0,-4,169,120),
             (1052,0,-6,160,115),(1115,0,-5,151,109),(1207,0,-4,168,116),
             (1327,0,0,187,120),(1383,0,0,209,101),(1412,0,-2,160,89),
             (1432,0,0,76,73)]
    def fold(p,a,k):
        amp=gauss(p.z,1040,93)
        p.y+=4.*sin(7*a+p.z*.023)*amp
        p.z+=5.*cos(3*a+.43*k)*amp
        # An opening at the throat, with raised collar around the nape.
        fall=.64 if woman else .43
        p.z-=max(0,p.z-1324)*fall*gauss(sin(a),0,.23)*max(0,cos(a))
        return p
    def linen(p,a,k):
        return shade(SHIRT,.93+.04*sin(7*a+.34*k)+.02*cos(5*a-.13*k)-.085*gauss(p.z,1053,9)-.13*gauss(p.z,1415,31))
    mesh.loft(top,14,torso_weight,linen,'Shirt',expo=.85,caps=(False,True),deform=fold)
    vtop=1336 if woman else 1379
    for s in SIDES:
        v=[(0,120 if woman else 111,vtop),(s*35,98,1390),(s*52,55,1437),(0,57,1435)]
        mesh.quad(v,'Chest',skin,flip=s>0)
        lapel=[(s*5,116,vtop+7),(s*33,81,1421),(s*57,19,1448),(s*85,39,1415),(s*68,109,1363 if woman else 1378)]
        mesh.slab(lapel,(0,3,1),'Chest',SHIRT,'Shirt')
    collar=[]
    for z,x,y in [(1412,80,80),(1444,64,65)]:
        collar.append([mesh.pt((x*sin(a),y*cos(a)-5,z),'Chest',SHIRT)
                       for a in [.48+j*(tau-.96)/11 for j in range(12)]])
    mesh.grid(collar,cyclic=False,mat='Shirt')
    mesh.track('shirt')
    if woman:
        # A fine gold necklace worn over the collar.
        for s in SIDES:
            mesh.tube([(s*31,78,1426),(s*15,116,1365),(0,134,1322)],2.4,'Chest','dca75d',4,caps=False)
        mesh.ell((0,134,1321),(10,3,12),'Chest','d4a15a',5,3)
        # A leather shoulder strap follows the blouse surface over the shoulder.
        curve_pts=[(-117,-39,1419),(-117,3,1425),(-115,53,1417),(-116,82,1393),(-115,93,1360),(-123,112,1292),(-136,96,1220),
                   (-157,47,1136),(-176,-17,996)]
        mesh.tube(curve_pts,(13,4),torso_weight,'765044',4,guide=X,caps=False)
        mesh.tube([(-117,-39,1419),(-119,-81,1395),(-125,-90,1305),(-131,-92,1130),(-131,-149,991)],
                  (13,4),torso_weight,'765044',4,guide=X,caps=False)
        mesh.box((-152,-104,919),(73,206,170),'Hips','754638',19,s=1,bevel=False)
        mesh.box((-155,-104,986),(76,205,33),'Hips','522e27')
        mesh.box((-194,-104,965),(6,34,36),'Hips','cca15d')
    else:
        # Two teal cords and an ID pass, deliberately blank at this scale.
        for s in SIDES:
            mesh.tube([(s*59,55,1424),(s*58,101,1381),(s*36,125,1305),(s*6,129,1222)],
                      (5.5,1.7),torso_weight,TEAL,4,caps=False)
        mesh.box((0,122,1175),(66,8,100),'Chest','d6e7ea')
        mesh.box((0,127,1208),(66,4,24),'Chest',TEAL)
        mesh.box((-11,127,1170),(25,3,29),'Chest','74949c')
        mesh.box((0,128,1145),(42,1.7,5),'Chest','556877')
        mesh.box((0,128,1225),(24,8,19),'Chest',TEAL)
        mesh.box((0,133,1229),(17,4,6),'Chest','8299a1')
        # A folded pen pocket, with top-skirt shadow and brushed silver clip.
        r=axisrot(Z,26)
        mesh.box((-94,102,1279),(82,6,96),'Chest','f6f5f1',0,'Shirt',r)
        mesh.box((-94,106,1317),(83,4,13),'Chest','e9e8e8',0,'Shirt',r)
        mesh.box((-82,114,1320),(7,6,45),'Chest',INK,0,'Weave',r)
        mesh.box((-83,118,1319),(3,2,31),'Chest','b0afb0',0,'Weave',r)
    mesh.track('accessories')


def arms(mesh,s,woman,skin,courier=False,rider=False):
    e=side(s)
    a='Arm'+e;b='Forearm'+e;h='Hand'+e
    w=lambda p,angle,k:series(p.z,[(819,h),(887,b),(1023,b),(1160,a),(1340,a),(1414,'Clavicle'+e)])
    size=.915 if woman else 1.05
    cap=1186 if woman else 1020
    short=woman or courier
    if short:
        sleeve=[(1182,213,-12,58,66),(1196,213,-12,63,71),(1212,212,-12,61,66),
                (1297,198,-5,62,68),(1368,180,1,65,69),(1390,165,0,58,57),(1409,145,1,35,36)]
    else:
        sleeve=[(1008,226,-9,54,57),(1069,223,-14,54,59),(1084,221,-15,58,62),
                (1114,220,-17,56,59),(1186,211,-14,58,64),(1362,186,0,68,74),
                (1391,178,0,55,56),(1413,151,0,42,38)]
    mesh.loft([(z,x*s,y,rx*size,ry*size) for z,x,y,rx,ry in sleeve],9,w,
              lambda p,a,k:shade(SHIRT,.90+.05*sin(a*5+k*.61)+.07*cos(a)-.13*gauss(p.z,cap,9)),
              'Shirt',caps=(True,False))
    if not short:
        mesh.loft([(1005,226*s,-10,57,62),(1047,225*s,-13,60,64)],9,w,
                  lambda p,a,k:'e4e6e7' if k==0 else 'fffefd','Shirt')
    bare=[(820,241,20,23,29),(902,238,8,31,34),(985,231,-1,39,43),(1036,224,-12,41,46)]
    if short:
        bare.extend([(1090,220,-16,38,41),(1167,217,-14,47,53),(1210,210,-12,48,56)])
    mesh.loft([(z,x*s,y,rx*size,ry*size) for z,x,y,rx,ry in bare],8,w,
              lambda p,a,k:shade(skin,.93+.07*sin(a)*s-.16*gauss(p.z,cap,24)),caps=False)
    if rider:return
    # Tapered finger block with a separate cuff and thumb.
    mesh.loft([(679,s*216,21,10,16),(701,s*226,24,14,34),(750,s*241,23,16,42),
               (800,s*240,24,21,43),(837,s*241,19,20,27)],7,h,
              lambda p,a,k:shade(skin,.88+.08*s*sin(a)+.04*k),'Weave',expo=.75)
    mesh.tube([(s*237,43,816),(s*231,67,784),(s*213,73,742)],[15,14,9],h,skin,5)
    if s<0:
        mesh.loft([(853,s*240,15,30,35),(876,s*240,12,32,36)],8,b,'342f31',caps=False)
        mesh.box((s*269,13,865),(9,29,32),b,'425764')

def trousers(mesh,woman,courier=False):
    # Half-section at the hip joins a complete leg below the crotch.
    n=10
    start=830 if woman else 806
    for s in SIDES:
        e=side(s)
        def weight(x,z):
            if z<565:return wmix('Calf'+e,'Thigh'+e,smooth(438,575,z))
            leg=wmix('Thigh'+e,'Hips',smooth(start,968,z))
            if z<start or abs(x)>=48:return leg
            seam=wmix(wmix('Thigh.L','Thigh.R',.5),'Hips',smooth(start-22,952,z))
            return wmix(seam,leg,smooth(0,48,abs(x)))
        width=1 if woman else 1.085
        spec=[(116 if woman else 83,100,-12,52,56),(147 if woman else 102,100,-14,54,59),
              (186,100,-14,49,53),(339,99,-12,59,67),(434,97,4,53,60),
              (485,95,13,58,62),(512,95,15,60,63),(551,94,10,58,65),
              (666,91,4,71,79),(759,90,-2,79,89),(start,88,-9,88,96)]
        if courier:
            spec[1]=(122,100,-14,58,64)
            spec[2]=(165,100,-14,63,69)
            spec=[(z,x,y,rx*(1.08 if z<690 else 1),ry) for z,x,y,rx,ry in spec]
        a0=-pi/2
        rows=[]
        for iz,(z,x,y,rx,ry) in enumerate(spec):
            row=[]
            for j in range(n):
                ang=a0+j*tau/n
                sx=sin(ang);cy=cos(ang)
                xx=x+rx*sgnpow(sx,.945)*(width if sx>0 else 1)
                yy=y+ry*sgnpow(cy,.87)*width
                v=.91+.07*sx+.045*cy+.056*sin(4*ang+iz*.41)-.094*gauss(z,485,12)
                row.append(mesh.pt((s*xx,yy,z),weight(xx,z),shade(SLACK,v)))
            rows.append(row)
        mesh.grid(rows,caps=(True,False),mat='Trousers',flip=s<0)
        hiprings=[rows[-1]+[rows[-1][0]]]
        for z,rx,ry,y in [(start+36,174,111,-15),(910,177,119,-12),
                           (961,172,111,-7),(996,160,104,-5)]:
            row=[]
            for j in range(n+1):
                a=pi*j/n
                xx=s*rx*sin(a)
                yy=y+ry*sgnpow(cos(a),.83)
                row.append(mesh.pt((xx,yy,z),weight(xx,z),shade(SLACK,.94-.14*gauss(z,977,29)+.04*sin(7*a))))
            hiprings.append(row)
        mesh.grid(hiprings,cyclic=False,mat='Trousers',flip=s<0)
    if courier:
        mesh.track('trousers')
        return
    mesh.loft([(965,0,-7,174,114),(996,0,-5,164,112)],16,'Hips','453233' if woman else '24232a',expo=.88,caps=False)
    mesh.box((0,109,980),(54,10,32),'Hips','c3a079' if woman else '899396')
    mesh.box((0,116,980),(36,5,17),'Hips',INK)
    mesh.track('trousers')

def shoe(mesh,s,woman,skin):
    e=side(s)
    def sk(p,a,k):
        return wmix('Foot'+e,'Sole'+e,smooth(68,150,p.y))
    if woman:
        mesh.loft([(41,s*100,9,35,51),(87,s*100,-7,34,43),
                   (143,s*100,-14,35,39)],8,lambda p,a,k:wmix('Foot'+e,'Calf'+e,smooth(83,142,p.z)),skin,caps=False)
        shape=[(0,50,41,125),(15,50,43,128),(39,50,42,124),(55,36,40,107),(79,-14,33,57)]
    else:
        shape=[(0,60,48,136),(19,60,50,138),(48,60,49,134),
               (71,51,47,115),(82,10,42,77),(112,-11,40,62)]
    mesh.loft([(z,100*s,y,rx,ry) for z,y,rx,ry in shape],10,sk,
              lambda p,a,k: ('1d2025' if k<2 else ('614042' if woman else BOOT)),
              expo=.77,caps=True)
    if woman:
        mesh.box((s*100,94,58),(51,12,7),'Foot'+e,'ca9c67')
    else:
        for y,z in ((65,86),(83,81)):
            mesh.tube([(s*100-26,y,z-3),(s*100,y,z+2),(s*100+26,y,z-3)],2.8,'Foot'+e,'524141',4,caps=False)

def pedestrian(mesh,woman,courier=False):
    if courier:
        skin='ba815e'
        face_and_hair(mesh,False,skin,True)
        courier_jacket(mesh,skin)
        for s in SIDES:arms(mesh,s,False,skin,True)
        mesh.track('arms & hands')
        trousers(mesh,False,True)
        for s in SIDES:trainer(mesh,s)
        mesh.track('trainers')
        return
    skin='dfa68b' if woman else 'ce9479'
    face_and_hair(mesh,woman,skin)
    clothes(mesh,woman,skin)
    for s in SIDES:arms(mesh,s,woman,skin)
    mesh.track('arms & hands')
    trousers(mesh,woman)
    for s in SIDES:shoe(mesh,s,woman,skin)
    mesh.track('shoes')


# A third outfit for the courier who assists the field technician.
CAP='164755'
TRIM='fba12d'
NAVY='1e3040'

def wings(mesh,origin,scale,bone,reverse=False):
    x,y,z=origin
    for dx,dy,w in [(-16,8,15),(3,0,13),(18,-8,12)]:
        pts=[(x+scale*(dx+px),y,z+scale*(dy+pz)) for px,pz in [(-w,-4),(-w+7,4),(w,4),(w-7,-4)]]
        mesh.quad(pts,bone,'fcf8dc',flip=reverse)

def courier_cap(mesh):
    # Dark, close-trimmed hair rises into a two-tone baseball cap.
    hair=[]
    for iz in range(4):
        row=[]
        for i in range(11):
            a=1.04+i*(tau-2.08)/10
            z=(1522+49*(1+cos(a)),1571+39*(1+cos(a)),1614+16*(1+cos(a)),1655)[iz]
            p=((74,85,85,85)[iz]*sin(a),(78,89,91,88)[iz]*cos(a)-7,z)
            row.append(mesh.pt(p,HEAD,shade(INK,.9+.15*sin(5*a))))
        hair.append(row)
    mesh.grid(hair,False)
    mesh.loft([(1623,0,-10,87,96),(1637,0,-9,89,97),(1679,0,-8,79,90),
                   (1709,1,-11,49,61),(1720,2,-9,17,25)],14,HEAD,
                  lambda p,a,k:shade(NAVY if k<1 else CAP,.85+.11*cos(a)+.038*sin(a*5)),caps=(False,True))
    # Brim bends downward at the edges; the visor has a bright sandwiched welt.
    rows=[]
    for k in range(4):
        row=[]
        for i in range(9):
            u=i/4-1
            y=(54,99,137,136)[k]-(20 if k==0 else 34)*u*u
            p=(u*(76+5*sin(k)),y,(1631,1635,1635,1630)[k]-12*u*u)
            row.append(mesh.pt(p,HEAD,(NAVY,CAP,TRIM,NAVY)[k]))
        rows.append(row)
    mesh.grid(rows,False,flip=True)
    mesh.ell((2,-9,1721),(11,11,5),HEAD,CAP,6,2)
    wings(mesh,(0,90,1660),.97,HEAD)
    # In-ear communicator.
    mesh.ell((-85,4,1566),(5,8,12),HEAD,CAP,5,3)
    mesh.box((-85,6,1552),(7,8,24),HEAD,'a3bab5')

def courier_jacket(mesh,skin):
    mesh.loft([(1390,0,-3,66,61),(1444,0,-1,57,53),(1525,0,7,51,57)],8,
              lambda p,a,k:series(p.z,[(1415,'Chest'),(1460,'Neck'),(1519,'Head')]),skin,caps=False)
    body=[(942,0,-6,174,119),(967,0,-6,181,126),(1034,0,-4,173,117),
          (1086,0,-4,169,116),(1187,0,-2,169,124),(1290,0,0,183,129),
          (1334,0,1,182,122),(1379,0,1,204,108),(1412,0,-3,164,98),(1439,0,-2,80,68)]
    mesh.loft(body,14,torso_weight,lambda p,a,k:shade(SHIRT,
            .93+.038*sin(4*a+k*.75)-.11*gauss(p.z,1034,23)),'Shirt',expo=.83,caps=(False,True))
    mesh.loft([(939,0,-6,176,122),(963,0,-6,185,129)],14,'Hips',NAVY,expo=.83,caps=False)
    mesh.loft([(1421,0,-5,103,87),(1445,0,-6,70,70),(1454,0,-7,71,69)],
              11,'Chest',lambda p,a,k:NAVY if k<2 else TRIM,caps=False)
    # Center zip follows the body profile. The overshirt is runtime tintable.
    mesh.tube([(0,y+ry+6,z) for z,x,y,rx,ry in body],(5,2),torso_weight,NAVY,4,caps=False)
    mesh.box((0,102,1409),(13,9,28),'Chest',TRIM)
    mesh.box((-91,118,1310),(74,10,45),'Chest',CAP,0,'Weave',axisrot(Z,13))
    wings(mesh,(-92,132,1310),.68,'Chest')
    mesh.track('jersey')
    # Cross-body strap and padded weatherproof satchel.
    strap=[(-178,36,1032),(-143,86,1076),(-105,115,1110),(-22,133,1211),(57,134,1307),
           (111,116,1381),(126,91,1413),(131,31,1433),(131,-19,1432),(125,-83,1418),(111,-112,1378),(85,-124,1314),(26,-143,1224)]
    mesh.tube(strap,(21,5),torso_weight,NAVY,4,guide=V((.78,0,-.62)),caps=False)
    mesh.box((42,136,1287),(55,14,27),'Chest','aac4c4',0,'Weave',axisrot(Y,38))
    strap2=[(-167,67,1052),(-183,29,1032),(-177,-44,1037),(-157,-121,1050)]
    mesh.tube(strap2,(20,5),torso_weight,NAVY,4,guide=Z,caps=False)
    anchor=V((-33,-167,1126))
    q=axisrot(Y,-11)
    for centre,size,col,roundness in [
        ((0,0,0),(304,133,210),NAVY,25),
        ((0,-65,3),(295,18,163),CAP,13),
        ((0,-74,44),(307,15,113),'1d5a6c',10),
        ((0,-86,8),(290,5,15),TRIM,0),
        ((-101,-84,0),(26,12,80),NAVY,0),
        ((101,-84,0),(26,12,80),NAVY,0),
        ((-101,-93,-8),(31,9,23),'a3b9b8',0),
        ((101,-93,-8),(31,9,23),'a3b9b8',0)]:
        mesh.box(anchor+q@V(centre),size,'Waist',col,roundness,'Weave',q,bevel=False)
    wings(mesh,anchor+q@V((0,-85,53)),1.32,'Waist',True)
    mesh.track('messenger bag')

def trainer(mesh,s):
    e=side(s)
    def wt(p,a,k):return wmix('Foot'+e,'Sole'+e,smooth(73,141,p.y))
    mesh.loft([(0,s*100,57,49,136),(22,s*100,57,53,137),(32,s*100,57,52,137),
               (54,s*100,53,49,133),(76,s*100,37,48,114),(112,s*100,-9,44,69)],
              9,wt,lambda p,a,k:['212835','eaf1e9','eaf1e9',NAVY,NAVY,CAP][k],expo=.78)
    for dx in (-1,1):
        mesh.quad([(s*100+dx*x,y,z) for x,y,z in [(48,58,47),(48,-12,75),(45,-30,72),(50,42,40)]],
                  'Foot'+e,TRIM)
    mesh.box((s*100,-76,76),(37,11,16),'Foot'+e,'dbeeed')

