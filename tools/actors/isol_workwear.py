"""Han Isol's city-response jacket, gloves and field pack.
All appliqués are projected onto the garment panels, not camera-facing cards.
"""
from actor_geometry import *
import actor_expression as expression
from actor_motion import side, SIDES

ORANGE='ef611e'; SUN='ff9c36'; RUST='bd3919'; SEAM='73291e'
DARK='1a2936'; MID='143644'; EDGE='255563'; BLACK='121d28'
SILVER='c6dbdb'; IVORY='eae8ce'; AQUA='61e3d6'; GOLD='ffbb56'
HIPS='Hips'; CHEST='Chest'
def torso_w(z):
    return series(z,[(958,HIPS),(1087,'Waist'),(1259,CHEST)])

def arm_w(z,s):
    e=side(s)
    return series(z,[(828,'Hand'+e),(876,'Forearm'+e),(1038,'Forearm'+e),
                     (1153,'Arm'+e),(1370,'Arm'+e),(1452,'Clavicle'+e)])

def soft_panel(mesh,vals,fn,w,col,n,mat=None,flip=False,closed=False,select=None):
    rows=[]
    for k,z in enumerate(vals):
        row=[]
        for j in range(n+1):
            u=j/n
            p=fn(u,z)
            row.append(mesh.pt(p,w(p) if callable(w) else w,col(u,z) if callable(col) else col))
        rows.append(row)
    mesh.grid(rows,cyclic=closed,mat=mat,flip=flip,select=select)
    return rows

def stripe(mesh,points,width,normal,w,col,mat='Weave'):
    """Flat piping with a well defined outward normal."""
    pts=list(map(V,points))
    normal=V(normal).normalized()
    rows=[]
    for i,p in enumerate(pts):
        tang=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        right=normal.cross(tang).normalized()
        ww=w(p) if callable(w) else w
        rows.append([mesh.pt(p+right*d*width*.5,ww,col) for d in (-1,1)])
    mesh.grid(rows,False,mat=mat)

def logo(mesh,origin,xaxis,yaxis,w,scale=1,col=IVORY,mat='Weave'):
    # The broken octagon and energised central bar are the team insignia.
    origin=V(origin);xaxis=V(xaxis).normalized();yaxis=V(yaxis).normalized()
    facing=xaxis.cross(yaxis)
    def route(points,thickness,color):
        stripe(mesh,[origin+(xaxis*x+yaxis*y)*scale for x,y in points],
               thickness*scale,facing,w,color,mat)
    route([(-9,20),(-21,14),(-21,-7),(-10,-19),(10,-19),(21,-7),(21,14),(9,20)],7,col)
    route([(0,25),(0,1)],7.8,col)

def neck(mesh):
    def nw(p,a,k): return series(p.z,[(1384,CHEST),(1460,'Neck'),(1527,'Head')])
    expression.neck(mesh,nw,'c88a70')
    # Charcoal, high-neck base layer and raised zip collar.
    mesh.loft([(1385,0,8,100,87),(1414,0,0,87,77),(1432,0,0,67,63),
               (1449,0,-1,55,55),(1456,0,-1,56,56),(1458,0,-1,54,54)],
              18,CHEST,lambda p,a,k:shade(MID,.75+.11*cos(a*7)),'Weave')
    rows=[]
    for f,col in [(0,RUST),(.18,ORANGE),(.83,SUN),(.92,DARK),(1,MID)]:
        row=[]
        for j in range(27):
            a=.34+j/26*(tau-.68)
            z=lerp(1406,1462-12*cos(a),f)-6*cos(2*a)
            p=V((lerp(111,83,f)*sin(a),lerp(92,73,f)*cos(a)-4,z))
            row.append(mesh.pt(p,CHEST,col))
        rows.append(row)
    mesh.grid(rows,False,mat='Weave')
    for s in SIDES:
        mesh.tube([(s*37,82,1394),(s*29,73,1414),(s*28,66,1442)],3.1,CHEST,DARK,5,'Tech')

# Height (mm), half-width, front and rear surfaces.
JACKET=[(997,136,96,-92),(1002,148,102,-100),(1014,150,106,-102),
    (1032,147,100,-102),(1034,147,100,-102),(1040,148,101,-101),(1051,153,107,-108),
    (1065,152,103,-107),(1076,148,99,-102),(1090,150,103,-107),
    (1111,142,97,-102),(1133,143,96,-102),(1155,147,98,-104),
    (1182,152,105,-105),(1213,161,120,-111),(1240,167,132,-113),
    (1265,168,137,-116),(1287,170,130,-115),(1307,169,121,-111),
    (1329,169,111,-105),(1353,176,106,-101),(1384,181,94,-95),
    (1399,178,84,-90),(1412,155,75,-85),(1423,126,62,-75),
    (1431,91,57,-63),(1437,60,45,-50)]

def jacket_folds(z,a):
    side=abs(sin(a));fr=max(0,cos(a));back=max(0,-cos(a))
    d=(z-1050+28*side+8*sin(5*a))
    q=(sin(3*a+.8)+.6*cos(8*a-.004*z)+.7*cos(6*a))*(1+gauss(z,1100,45))
    q+=3.5*sin(.127*d+.2)*gauss(z,1082,47)
    q+=2.5*sin(.146*(d-28*side)+2.3)*gauss(z,1111,56)*side
    q+=2.0*cos(9*a+.016*z)*gauss(z,1238,78)
    q+=2.4*sin(11*a+.032*z)*gauss(z,1345,46)
    q-=6.8*gauss(sin(a),0,.138)*gauss(z,1262,46)*fr
    q+=4.5*(gauss(sin(a),.36,.21)+gauss(sin(a),-.36,.21))*gauss(z,1267,39)*fr
    q+=2*cos(a*3+.7)*gauss(z,1240,75)*back
    return q*smooth(998,1040,z)*smooth(1437,1395,z)

def jacket_pos(a,z,d=0):
    rx,fr,bk=curve(JACKET,z)
    q=jacket_folds(z,a)+d
    return V(((rx+q)*sgnpow(sin(a),.97),(fr+bk)*.5+((fr-bk)*.5+q)*sgnpow(cos(a),.84),z))

def body(mesh):
    neck(mesh)
    def wt(p):return torso_w(p.z)
    n=30;rows=[]
    for z,*_ in JACKET:
        row=[]
        for j in range(n):
            a=tau*j/n
            p=jacket_pos(a,z)
            col=MID if z<1307 else ORANGE
            if z<1040:col=DARK if z<1034 else SEAM
            if z>1395: col=RUST
            shadef=.92+.066*cos(a)+.019*cos(a*11)+.016*cos(a*6+.011*z)
            shadef+=clamp(jacket_folds(z,a)/38,-.14,.11)
            shadef-=.14*gauss(z,1042,11)+.12*gauss(z,1360,13)
            row.append(mesh.pt(p,wt(p),shade(col,shadef)))
        rows.append(row)
    mesh.grid(rows,caps=True)
    # Shoulder yoke, chest retroreflector and lower lip.
    def yoke_f(a):return 1359-16*abs(sin(a))+8*cos(a*2+.2)
    for oz,col in [([-4,2],SEAM),([1,8],IVORY),([8,16,34,52,65],DARK)]:
        soft_panel(mesh,oz,lambda u,z:jacket_pos(tau*u,yoke_f(tau*u)+z,3.1),wt,
                   col,n)
    for bands,col in [([-.5,3.8],SEAM),([3.8,19],SILVER),([19,22],SUN)]:
        soft_panel(mesh,bands,lambda u,z:jacket_pos(tau*u,1294+z+11*cos(2*tau*u),3.3),wt,
                   col,n)
    for s in SIDES:
        # Underarm reinforcement panels with a sloping double seam.
        def pa(z):return 1.075+.19*gauss(z,1177,74)+.07*gauss(z,1297,72)
        def pa2(z):return 1.89+.23*gauss(z,1100,100)
        levels=[1040,1050,1064,1077,1090,1111,1133,1155,1180,1210,1240,1273,1290,1310,1339]
        soft_panel(mesh,levels,lambda u,z:jacket_pos(s*lerp(pa(z),pa2(z),u),z,3.5),wt,
                   lambda u,z:shade(DARK,.76+.3*cos(u*6+.017*z)),6,flip=s<0)
        for add,c in [(-.047,RUST),(-.02,SUN)]:
            soft_panel(mesh,levels,lambda u,z:jacket_pos(s*(pa(z)+add+u*.022),z,4),wt,
                       c,1,flip=s<0)
        # Lower hand pockets and concealed zipper.
        path=[jacket_pos(s*(.51+.5*u),1084+118*u,5.7) for u in [0,.16,.3,.5,.66,.83,1]]
        stripe(mesh,path,15,(s*.56,.82,0),wt,RUST)
        stripe(mesh,[p+V((s*.65,1.4,0)) for p in path],6,(s*.5,.86,0),wt,BLACK)
        p=path[4]+V((s*3,3.5,0))
        mesh.box(p,(9,6,17),wt(p),SILVER,2.1,'Metal',rot=axisrot(Y,s*24))
        mesh.tube([p,p+V((-s*4,6,-10)),p+V((-s*6,7,-27))],2.5,wt(p),GOLD,5)
    # Front placket with piping on both sides.
    zs=[level[0] for level in JACKET[1:-2]]
    def zipp(x,z,d):
        p=jacket_pos(0,z,d)
        return V((x,p.y,z))
    for u0,u1,col,w in [(-17,17,RUST,4.8),(-11.5,11.5,SUN,6.25),(-5.5,5.5,BLACK,8.1),(-1.5,1.5,'997965',9.5)]:
        soft_panel(mesh,zs,lambda u,z:zipp(lerp(u0,u1,u),z,w),wt,col,1)
    mesh.box(zipp(0,1384,13),(13,10,20),CHEST,'c0d1d3',2.2,'Metal')
    mesh.tube([zipp(0,1386,18),zipp(1,1370,22),zipp(9,1353,17)],
              [2.4,3.3,4.1],CHEST,BLACK,6,'Weave')
    mesh.box(zipp(9,1351,17),(9,8,13),CHEST,GOLD,2,'Tech',rot=axisrot(Y,-19))
    # The closed slider and individually cut teeth remain readable in closeups.
    for i,z in enumerate(range(1044,1378,9)):
        x=(-1 if i%2 else 1)*1.5
        mesh.box(zipp(x,z,9.25),(5.3,1.95,3.9),wt(zipp(x,z,0)),EDGE,0,'Tech')
    # Right chest badge with callsign ticks and a compact power symbol.
    p=jacket_pos(.401,1267,4.4)
    az=axisrot(Z,-19)
    def box(delta,size,col,r=1,mat='Weave'):
        mesh.box(p+az@V(delta),size,CHEST,col,r,mat,az)
    box((0,0,0),(78,10,50),SEAM,4)
    box((0,6,0),(74,6,44),DARK,2.7)
    for z,x,wd,col in [(8,13,28,IVORY),(1,11,21,AQUA),(-7,13,27,EDGE)]:
        box((x,9,z),(wd,2.2,3.9),col,0)
    logo(mesh,p+az@V((-18,10,0)),az@(-X),Z,CHEST,.52,IVORY)
    # Narrow marker at the small of the back. Visible in the seated model.
    soft_panel(mesh,[1010,1018],lambda u,z:jacket_pos(2.75+u*.78,z,2.1),wt,'96b0b6',8)

def sleeve_pos(s,z,a,d=0):
    x,y,rx,ry=curve(SLEEVE,z)
    k=(z-1100)
    wrinkles=(sin(z*.11+1.5*cos(a)+.4*s)*gauss(z,1086,67)*4.55+
          3.15*cos(z*.13+1.9*sin(a*2)+.9*s)*gauss(z,948,82)+
          1.89*cos(a*5-.011*z)*gauss(z,1196,188)-
          4.2*gauss(z,1094,13)*max(0,cos(a)))
    # Tail off the elbow folds into a dome over the deltoid. Both sleeves
    # and the cuff bands sample this same cross-section.
    v=wrinkles*(1-smooth(1350,1420,z))+d
    return V((s*x+(rx+v)*sin(a),y+(ry+v)*cos(a),z))

SLEEVE=[(844,241,17,37,37),(851,241,17,39,39),(879,238,14,41,41),
        (883,238,14,46,48),(885,238,14,47,49),(891,237,12,51,52),(906,235,8,49,51),
        (921,234,7,52,52),(938,233,6,49,51),(956,232,3,54,55),
        (985,230,-3,56,57),(1010,229,-6,57,57),(1041,226,-10,57,60),
        (1062,223,-14,55,57),(1077,222,-18,58,58),(1090,220,-18,57,59),
        (1107,218,-17,54,56),(1127,216,-17,57,58),(1144,213,-15,55,59),
        (1171,212,-12,56,61),(1205,210,-10,57,63),(1249,206,-8,56,64),
        (1296,202,-5,57,66),(1344,196,-1,59,64),(1375,187,1,62,64),
        (1389,183,1,61,62),(1393,182,0,60,61),(1404,178,0,57,57),
        (1413,173,-1,51,51),(1421,168,-2,43,42),(1427,163,-2,32,33),
        (1431,158,-3,19,21),(1433,154,-3,7,8)]

def sleeve(mesh,s):
    e=side(s)
    n=16;rows=[]
    def w(p):return arm_w(p.z,s)
    for z,*_ in SLEEVE:
        row=[]
        for j in range(n):
            a=tau*j/n
            v=sleeve_pos(s,z,a)
            c=ORANGE if z>=1159 else MID if z>=884 else DARK
            if z>=1393:c=MID
            c=shade(c,.92+(.10*s*sin(a)+.047*cos(a)+.06*sin(z*.10+cos(a*3)))*(1-smooth(1390,1433,z)))
            row.append(mesh.pt(v,w(v),c))
        rows.append(row)
    mesh.grid(rows,caps=True)
    for z0,z1,col,d in [(847,855,EDGE,2.2),(871,879,BLACK,2),
                         (1134,1140,RUST,2.6),(1140,1158,SILVER,2.3),
                         (1159,1165,SUN,2.1),(1258,1264,RUST,2.2),
                         (1264,1281,SILVER,2.2),(1282,1288,SUN,2.2),
                         (1380,1386,SEAM,2),(1386,1392,IVORY,2)]:
        soft_panel(mesh,[z0,z1],lambda u,z:sleeve_pos(s,z,tau*u,d),w,col,n)
    # Downstream shoulder seams and elbow protection.
    for ang in (2.19,3.95):
        soft_panel(mesh,[895,915,951,982,1011,1045,1080,1114,1147,1173,1204,1248,1285,1340,1385],
                   lambda u,z:sleeve_pos(s,z,ang+.055*u,2.8),w,SEAM,1)
    soft_panel(mesh,[992,1014,1040,1061,1079,1090,1107,1126,1136],
        lambda u,z:sleeve_pos(s,z,pi+(2*u-1)*(.43+.66*gauss(z,1067,43)),3.9),
        w,lambda u,z:shade(MID,.76+.17*cos(4*u)+.09*sin(z*.16)),8)
    for idx,z in enumerate((1016,1047,1075,1102)):
        def dart(t):
            return sleeve_pos(s,z-4*cos(t*2.4)+1.6*sin(t*4+idx),pi+t*.53,5.1)
        stripe(mesh,[dart(j/4) for j in range(-4,5)],2.1,-Y,w,EDGE)
    # Curved sleeve patch faces laterally, the right one carries the team mark.
    center=sleeve_pos(s,1331,s*pi*.5,4)
    q=axisrot(Y,s*90)
    mesh.box(center,(74,67,11),w(center),SEAM,9,'Weave',rot=q,s=2)
    mesh.box(center+V((s*6,0,0)),(67,59,6),w(center),DARK,7,'Weave',rot=q,s=2)
    if s>0:
        logo(mesh,center+V((11,0,0)),Y,Z,w(center),.94,AQUA)
    else:
        for i,z in enumerate([14,-3,-20]):
            stripe(mesh,[(center.x-11,center.y-19,1332+z-6),
                         (center.x-11,center.y,1332+z+4),(center.x-11,center.y+19,1332+z-6)],
                         7,-X,w(center),IVORY if i<2 else SUN)
    if s==-1:
        # Rugged wrist link with luminous local battery display.
        soft_panel(mesh,[892,905,925],lambda u,z:sleeve_pos(s,z,tau*u,2.9),w,BLACK,n)
        corner=sleeve_pos(-1,910,-pi*.5,8)
        mesh.box(corner,(16,51,54),'Forearm.L',MID,5,'Tech',s=2)
        mesh.box(corner-X*9,(4,39,41),'Forearm.L','101e24',1,'Tech')
        for k in range(3):
            mesh.box(corner-X*12+V((0,-8+7*k,0)),(2,4,20-4*k),'Forearm.L',AQUA,0)

def glove(mesh,s):
    e=side(s);h='Hand'+e;digits='Digits'+e;tips='Tips'+e
    def hw(z):return series(z,[(693,tips),(719,digits),(743,digits),(762,h)])
    mesh.loft([(746,s*239,23,15,34),(753,s*241,24,20,40),(772,s*242,24,22,42),
               (798,s*242,21,23,40),(822,s*241,18,23,31),(846,s*241,17,27,29),
               (854,s*241,17,31,31)],12,
        lambda p,a,k:hw(p.z),lambda p,a,k:shade(BLACK,.91+.15*sin(a)*s+.10*k/6),'Weave',expo=.8)
    # Thumb comes off the inside of the palm.
    mesh.tube([(s*234,40,809),(s*224,51,797),(s*207,60,784),(s*197,61,772),
               (s*193,59,760),(s*192,57,754)],[(15,15),(16,15),(13,11),(12,11),(10,9),(5,5)],h,
               lambda p,a,k:MID if k<3 else BLACK,8,'Weave',guide=Y)
    for j,(yy,length,r) in enumerate([(55,70,10.6),(34,76,10.7),(13.5,69,9.8),(-6.5,54,9.4)]):
        pts=[];radii=[]
        for u,f in [(0,.93),(.16,1),(.41,.86),(.47,.98),(.68,.83),(.74,.89),(.93,.77),(1,.4)]:
            pts.append((s*(241-29*(1+.09*j)*u**1.7),yy+.06*(25-yy)*u,757-length*u))
            radii.append((r*f,r*.98*f))
        mesh.tube(pts,radii,lambda p,a,k:hw(p.z),
                 lambda p,a,k:shade(EDGE if k in (3,5) else DARK,.87+.14*s*sin(a)),6,'Weave')
        mesh.ell((s*258,yy,766),(6,8.6,10),h,MID,5,3,'Tech')
    mesh.loft([(831,s*241,17,30,35),(835,s*241,17,33,35),(845,s*241,17,33,35),
               (848,s*241,17,31,34)],10,h,'253e4b','Tech')
    mesh.box((s*263,23,791),(8,57,31),h,'344a52',3,'Tech')
    for dz,col in [(4,ORANGE),(-4,SILVER)]:
        stripe(mesh,[(s*268,-1,794+dz),(s*268,17,788+dz),(s*268,39,792+dz)],4,
               (s,0,0),h,col)


PACK='19565d'; PACK_LIGHT='2a7375'; PACK_SEAM='15313f'

def shoulder_straps(pack,s):
    # Webbing follows the jacket across both shoulder seams, then returns below the arm.
    levels=[(1101,1.6),(1115,1.31),(1133,1.06),(1155,.88),(1182,.80),(1213,.73),
            (1240,.69),(1265,.69),(1287,.69),(1307,.69),(1329,.69),(1353,.69),
            (1384,.675),(1399,.68),(1412,.82),(1423,.974)]
    points=[jacket_pos(s*a,z,14) for z,a in levels]
    points+=[V((s*107,20,1431)),V((s*109,-4,1435)),V((s*106,-34,1429)),
             V((s*100,-64,1412)),V((s*94,-97,1380)),V((s*91,-120,1336))]
    ww=lambda p,a,k:torso_w(p.z)
    shape=[(16,6) if i<6 else (23,9) for i in range(len(points))]
    pack.tube(points,shape,ww,lambda p,a,k:BLACK if k<4 else MID,8,'Weave',guide=X,expo=.53)
    # Top layer of harness, with woven edge and webbing guides.
    rows=[];trim=[]
    for k,(z,a) in enumerate(levels[3:]):
        row=[]
        for x in (-1,-.79,.79,1):
            w=(.13 if z<1360 else .155)*x
            p=jacket_pos(s*a+w,z,23)
            row.append(pack.pt(p,torso_w(p.z),BLACK if abs(x)>.8 else PACK_SEAM))
        rows.append(row)
    pack.grid(rows,False)
    for z,sz,col in [(1225,28,BLACK),(1256,9,EDGE),(1267,6,EDGE),(1284,7,'8fadb1'),(1294,7,'8fadb1')]:
        ctr=jacket_pos(s*.69,z,26)
        rot=axisrot(Z,-s*27)
        pack.box(ctr,(43,6,sz),torso_w(z),col,0,'Tech',rot=rot)
    if s==1:
        q=axisrot(Z,-26)
        ctr=jacket_pos(.69,1232,31)
        pack.box(ctr,(33,11,44),CHEST,BLACK,4,'Tech',q)
        pack.box(ctr+q@(Y*6),(21,4,29),CHEST,'607c7e',1.6,'Metal',q)
        for y in (-1,1):
            pack.box(ctr+q@V((0,9,6*y)),(16,3,6),CHEST,DARK,.7,'Weave',q)
    else:
        # Compact push-to-talk radio with knobs, grille, display and antenna.
        q=axisrot(Z,23)
        ctr=jacket_pos(-.74,1301,37)
        def u(x,y,z):return ctr+q@V((x,y,z))
        pack.box(ctr,(53,31,90),CHEST,BLACK,7,'Tech',q,2)
        pack.box(u(0,15,0),(49,7,67),CHEST,'2a3e48',3,'Weave',q)
        for j in range(5):
            pack.box(u(0,19,-19+j*5),(34,2,2.5),CHEST,BLACK,0,'Weave',q)
        pack.box(u(0,20,19),(34,2,13),CHEST,'0d2c32',0,'Tech',q)
        for j in range(3):
            pack.box(u(-12+j*5,21,19),(2.5,1,3+j*2),CHEST,AQUA,0,'Weave',q)
        pack.box(u(14,0,48),(10,13,10),CHEST,ORANGE,2,'Weave',q)
        pack.tube([u(-16,0,39),u(-16,0,53),u(-16,0,59),u(-15,0,124),u(-15,0,128)],
                  [6,6,4.2,3.1,2.5],CHEST,BLACK,7,'Tech')
        # Cable loops over the shoulder into the collar.
        pack.tube([u(15,0,39),u(20,4,54),u(23,4,69),u(22,-3,91),u(29,-27,107),
                   u(33,-67,130),u(29,-102,142),u(32,-141,141)],2.35,CHEST,'161e28',6,'Tech')

def field_pack(pack):
    for s in SIDES:shoulder_straps(pack,s)
    def bagbox(c,d,col,r=5,mat='Weave',rot=None,k=1,bevel=True):
        pack.box(c,d,CHEST,col,r,mat,rot,k,bevel)
    # Shallow contoured back pad and protective shell.
    bagbox((0,-117,1224),(248,54,337),BLACK,22,k=2)
    spec=[(1032,0,-150,87,38),(1040,0,-153,108,53),(1056,0,-156,120,61),
          (1093,0,-158,123,65),(1163,0,-158,121,65),(1243,0,-156,119,64),
          (1312,0,-152,119,60),(1358,0,-147,112,56),(1382,0,-141,93,50),
          (1396,0,-136,68,36),(1399,0,-136,44,30)]
    pack.loft(spec,20,CHEST,lambda p,a,k:shade(PACK,.95+.12*cos(a*5)+.1*sin(k*1.6)),expo=.49)
    # Contrasting seam around the zip track, with two sets of zipper pulls.
    for y,r,col in [(-164,4.4,BLACK),(-156,2.5,'4f7a7b')]:
        pts=[(-120,y,1064),(-124,y,1123),(-124,y,1226),(-121,y,1305),(-115,y,1353),
             (-103,y,1376),(-76,y,1393),(-56,y,1399),(3,y,1402),
             (56,y,1399),(76,y,1393),(103,y,1376),(115,y,1353),(121,y,1305),
             (124,y,1226),(124,y,1123),(120,y,1064)]
        pack.tube(pts,r,CHEST,col,6,'Tech',guide=Y)
    bagbox((0,-214,1228),(208,44,239),PACK_SEAM,19,k=3)
    bagbox((0,-235,1230),(195,28,223),PACK,12,k=2)
    bagbox((0,-244,1306),(195,23,68),PACK_LIGHT,10)
    bagbox((0,-255,1332),(159,6,4),SILVER,2)
    # Power logo on a hexagonal charcoal patch.
    outline=[(0,66),(-57,38),(-57,-26),(0,-59),(57,-26),(57,38)]
    for y,sz,color in [(-249,1.06,'417274'),(-252,1,DARK)]:
        perimeter=[(x*sz,y,1227+z*sz) for x,z in outline]
        pack.slab(perimeter,(0,-4,0),CHEST,color)
    logo(pack,(0,-257,1232),X,Z,CHEST,1.62,AQUA)
    for a in (-1,1):
        for j in range(3):
            bagbox((a*(76-3*j),-250,1246-j*12),(14,3,5),SILVER,0,rot=axisrot(Y,a*24))
    # Lower accessory pocket with bellows, amber zipper and strap webbing.
    bagbox((0,-220,1110),(207,68,98),BLACK,19,k=2)
    bagbox((0,-245,1114),(196,32,84),PACK_LIGHT,14,k=2)
    bagbox((0,-255,1137),(191,22,31),PACK,8)
    bagbox((0,-266,1127),(170,5,5),GOLD,1)
    bagbox((-39,-263,1099),(70,3,20),DARK,0)
    for i in range(7):
        bagbox((-67+i*8,-266,1099),(3.5 if i%2 else 5,2,10),SILVER,0)
    pack.tube([(63,-266,1125),(62,-272,1116),(51,-273,1096)],3.2,CHEST,BLACK,5)
    bagbox((50,-274,1094),(10,8,17),ORANGE,3,rot=axisrot(Y,22))
    # Compression bands, external pockets and a copper snap hook on the upper left.
    for s in SIDES:
        bagbox((s*118,-177,1145),(46,88,125),PACK_SEAM,16,k=2)
        bagbox((s*124,-180,1161),(43,92,70),PACK,15)
        for z in (1105,1195,1303):
            x=143 if z<1220 else 118
            bagbox((s*(x-3),-169,z),(13,100,22),DARK,4)
            bagbox((s*x,-206,z),(10,29,29),BLACK,4,'Tech')
            bagbox((s*(x+3),-210,z),(8,12,18),EDGE,2,'Tech')
        bagbox((s*93,-245,1217),(20,15,123),DARK,4)
        bagbox((s*93,-253,1217),(16,5,82),ORANGE,1)
        bagbox((s*93,-253,1200),(16,6,12),SILVER,1)
        bagbox((s*93,-254,1272),(24,12,27),BLACK,4,'Tech')
        bagbox((s*93,-261,1272),(12,5,15),EDGE,1,'Metal')
        bagbox((s*99,-172,1375),(16,16,12),SILVER,3,'Metal')
        pack.tube([(s*99,-176,1374),(s*110,-188,1368),(s*113,-205,1335)],
                  3.1,CHEST,DARK,5)
        bagbox((s*114,-205,1332),(10,7,21),GOLD,3)
    pack.tube([(-62,-128,1381),(-54,-128,1409),(-33,-128,1420),(32,-128,1420),
               (54,-128,1409),(62,-128,1381)],(8,12),CHEST,DARK,6,guide=Y)
    # Load-bearing hook.
    pack.tube([(-82,-256,1342),(-92,-261,1323),(-91,-261,1310),(-84,-262,1304),
               (-76,-262,1304),(-68,-262,1309),(-63,-261,1334),
               (-65,-259,1340),(-73,-258,1343),(-82,-256,1342)],
            3.8,CHEST,'c98c56',6,'Metal')
    pack.tube([(-68,-262,1309),(-63,-261,1334)],4.4,CHEST,'e0e7e0',6,'Metal')
    pack.track('harness, radio, power pack')

def dress_han(mesh,pack):
    body(mesh);mesh.track('jacket')
    for s in SIDES:sleeve(mesh,s)
    mesh.track('sleeves')
    for s in SIDES:glove(mesh,s)
    mesh.track('gloves')
    field_pack(pack)
    from isol_uniform import gear
    gear(mesh)


def textile_texture():
    """A 128 mm repeat of technical ripstop. No external texture dependency."""
    import numpy as np
    from actor_portrait import _png
    n=256
    x,y=np.meshgrid(np.arange(n),np.arange(n))
    warp=(np.cos(x*pi)+np.sin(y*pi*.5)*.5)
    weft=(np.cos(y*pi)+np.sin(x*pi*.5)*.5)
    twill=np.where((x//2+y//2)%2,warp,weft)
    value=247+3.1*twill-6.2*((x%16==0)|(y%16==0))+4.*((x%16==1)|(y%16==1))
    value+=np.random.default_rng(24).normal(0,1.6,(n,n))
    encoded=np.repeat(np.clip(value,0,255)[...,None],3,axis=2).astype(np.uint8)
    png=_png(encoded)
    img=bpy.data.images.new('Ripstop weave',width=n,height=n,alpha=False)
    img.filepath_raw='//woven_ripstop.png'
    img.pack(data=png,data_len=len(png));img.source='FILE'
    img.colorspace_settings.name='sRGB'
    return img

def textile_uv(collection):
    # A common oblique projection keeps the weave on seams and folds continuous
    # across body panels. Stored on the bind mesh so the textile follows skinning.
    for mesh in collection:
        woven=set()
        for f,m in zip(mesh.faces,mesh.face_mats):
            if m=='Weave':woven.update(f)
        for i in woven:
            x,y,z=mesh.verts[i]
            mesh.uv[i]=((x+.69*y)/128,(z-.34*y)/128)
            mesh.vertex_colors[i]=shade(mesh.vertex_colors[i],1.034)

