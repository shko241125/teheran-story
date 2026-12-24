"""Original portrait of Han Isol. The facial surface, painted albedo and eye patch
share one anatomical chart in millimetres. No image or model inputs are used.
"""
from actor_geometry import *
import numpy as np
import struct,zlib

SKIN='d89f84'
LIP='a65052'
HAIR='241e23'
HN='Head'

def _png(rgb):
    chunks=[]
    def chunk(k,b):
        chunks.append(struct.pack('>I',len(b))+k+b+struct.pack('>I',zlib.crc32(k+b)&0xffffffff))
    h,w,_=rgb.shape
    mono=np.array_equal(rgb[...,0],rgb[...,1]) and np.array_equal(rgb[...,1],rgb[...,2])
    stride=1 if mono else 3
    raw=(rgb[...,0] if mono else rgb).reshape(h,-1)[::-1]
    chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,0 if mono else 2,0,0,0))
    # Adaptive lossless PNG scanline filters. This is particularly effective on
    # softly shaded skin, where adjacent samples differ by very little.
    up=np.zeros_like(raw[0],dtype=np.int16)
    encoded=bytearray()
    for scanline in raw:
        row=scanline.astype(np.int16)
        left=np.zeros_like(row);left[stride:]=row[:-stride]
        corner=np.zeros_like(up);corner[stride:]=up[:-stride]
        p=left+up-corner
        a,b,c=np.abs(p-left),np.abs(p-up),np.abs(p-corner)
        paeth=np.where((a<=b)&(a<=c),left,np.where(b<=c,up,corner))
        choices=np.stack([row,row-left,row-up,row-((left+up)//2),row-paeth]).astype(np.int8)
        best=int(np.abs(choices.astype(np.int16)).sum(axis=1).argmin())
        encoded.append(best);encoded.extend(choices[best].tobytes())
        up=row
    chunk(b'IDAT',zlib.compress(bytes(encoded),9))
    chunk(b'IEND',b'')
    return b'\x89PNG\r\n\x1a\n'+b''.join(chunks)

def painted_skin(passerby=None,role=None):
    rng=np.random.default_rng(752)
    h,w=(1024,512) if passerby is None else (512,256)
    x,z=np.meshgrid((np.arange(w)+.5)/w*200-100,(np.arange(h)+.5)/h*300-60+1475)
    xx=np.abs(x)
    def ga(u,mu,sd):return np.exp(-.5*((u-mu)/sd)**2)
    def g(a,b,rx,ry):return ga(x,a,rx)*ga(z,b,ry)
    def sym(a,b,rx,ry):return ga(xx,a,rx)*ga(z,b,ry)
    c=np.zeros((h,w,3),float);c[:]=[218,161,134]
    def brush(weight,hue):
        c[:]=c*(1-weight[...,None])+np.array(hue)*weight[...,None]
    # Complexion. Soft ambient occlusion is separated from dynamic lighting.
    brush(sym(0,1583,45,62)*.75,[233,180,151])
    brush(sym(65,1552,12,37)*.48,[200,136,115])
    brush(sym(49,1568,14,12)*.43,[222,121,115])
    brush(sym(46,1579,10,5)*.18,[255,214,185])
    brush(sym(32,1593,16,12)*.51,[155,85,71])
    brush(sym(32,1587,17,5)*.27,[131,71,67])
    brush(sym(12,1582,5,20)*.24,[168,98,73])
    brush(g(0,1564,6,21)*.42,[247,196,162])
    brush(g(0,1558,9,7)*.28,[235,128,116])
    brush(g(0,1549,10,3)*.60,[136,78,62])
    brush(g(0,1540,3,5)*.15,[152,99,80])
    brush(sym(7,1544,2,4)*.16,[245,195,162])
    brush(sym(19,1528,4,3)*.28,[148,75,63])
    brush(g(0,1517,11,3)*.36,[157,91,74])
    brush(g(0,1508,15,6)*.28,[255,205,163])
    brush(g(0,1491,31,5)*.4,[169,102,81])
    brush(g(0,1646,75,12)*.48,[140,87,64])
    n=np.clip(1-(x/20)**2,0,1)**.75
    sep=1528+.9*np.cos(x*.26)+2*(xx/20)**3
    lip_mask=np.exp(-.5*((z-sep)/(2.9*n+.25))**2)*(xx<20)
    brush(lip_mask*.85,[171,69,71])
    brush(ga(z,sep-2.6,1.9)*n*.64,[216,114,111])
    brush(g(2,1524,7,.73)*.36,[250,187,162])
    # Delicate freckles and small faint beauty mark below the cheekbone.
    for k in range(54):
        u=(-1 if rng.random()>.5 else 1)*rng.uniform(17,54);v=rng.uniform(1550,1578)
        brush(g(u,v,rng.uniform(.25,.7),rng.uniform(.25,.7))*rng.uniform(.03,.15),[135,72,53])
    brush(g(40.3,1566,.68,.58)*.67,[100,60,55])
    t=xx-31
    brush(ga(t,0,12)*ga(z,1602.3-.008*(t-2)**2+.17*t,2.1)*.31,[97,66,58])
    # Each eye has a separate region below the neck in the UV chart.
    ex=x
    ez=z-1443
    r=np.sqrt(ex**2+(ez-.75)**2)
    ang=np.arctan2(ez-.75,ex)
    eye=np.zeros_like(c);eye[:]=[239,226,213]
    eye*=1-(np.clip(np.abs(ex)/15,0,1)**2*.19)[...,None]
    fibres=(np.sin(ang*45+r*.5)+np.cos(ang*27-r*.8)+np.sin(ang*71))*.22
    amber=ga(r,3.8,1.65)*(1+fibres*.6)
    iris=np.array([45,28,26])+amber[...,None]*np.array([53,31,11])
    iris[r>5.1]=[42,29,30]
    iris[r<2.75]=[20,15,20]
    eye[r<5.78]=iris[r<5.78]
    eye*=1-(ga(ez,4.6,2)*.44)[...,None]
    for xc,yc,rx,ry,alpha in [(-1.65,2.68,.78,.70,.96),(2.4,-1.23,.42,.39,.54)]:
        u=(ga(ex,xc,rx)*ga(ez,yc,ry)*alpha)[...,None]
        eye=eye*(1-u)+np.array([255,255,255])*u
    c[z<1467]=eye[z<1467]
    if passerby:
        # Smaller crowd models bake the eye, liner and brow into the face.
        # This keeps the typical head below 700 triangles including hair.
        male=passerby in ('man','courier')
        if male:
            brush(ga(z,1517,31)*.23,[126,92,78])
            brush(ga(z,1530,6)*ga(xx,0,21)*.36,[174,99,76])
            brush(ga(z,1559,45)*.25,[194,139,107])
        if passerby=='courier':
            brush(.31+ga(z,1611,34)*.15,[168,104,78])
            stubble=np.clip((1551-z+.09*xx)/17,0,1)*np.clip((xx-7-20*ga(z,1525,11))/17,0,1)
            stubble=np.maximum(stubble,.77*ga(z,1510,10))
            brush(stubble*(xx<64)*(z>1484)*rng.uniform(.075,.43,(h,w)),[74,46,41])
        ex=xx-31.7
        dz=1590.+.085*ex
        win=np.maximum(.0,1-(ex/15)**2)**.69
        d=np.sqrt(ex**2+(z-dz-.65)**2)
        m=np.clip(np.minimum(15-abs(ex),win*5.3-abs(z-dz-.36))+.46,0,1)
        brush(.9*m,[223,200,183])
        brush(m*np.clip(6.13-d,0,1),[62,39,31])
        brush(m*np.clip(4.-d,0,1),[21,19,24])
        brush(.7*m*ga(ex,-1.9,.81)*ga(z,dz+2.3,.86),[249,234,212])
        brush(np.clip((16-abs(ex))*.44,0,.92)*ga(z,dz+win*5.3,1.2),[44,31,29])
        brush(.90*ga(xx,8,3)*ga(z,1551,1.45),[85,43,34])
        brush(np.clip((18-abs(ex))*.34,0,.97)*ga(z,dz+17.6-.017*(ex-1)**2,3.3 if male else 2.5),[43,28,25])
        brush(np.clip((21-abs(x))*.43,0,.83)*ga(z,sep,1.),[94,41,41])
    else:
        c+=rng.normal(0,.24,(h,w,1))*((xx<67)&(z>1486)&(z<1648))[...,None]
    if role=='taeseong':
        # Sun around the upper cheeks, trimmed beard shadow and smile lines.
        brush(.25*ga(z,1572,54),[170,106,81])
        beard=np.clip((1550-z+.09*xx)/18,0,1)*np.clip((xx-8-17*ga(z,1528,11))/16,0,1)
        beard=np.maximum(beard,.67*ga(z,1503,13))
        brush(beard*(xx<68)*(z>1485)*rng.uniform(.068,.28,(h,w)),[53,44,44])
        brush(.58*ga(z,1530,5)*ga(x,0,20),[171,96,74])
        brush(.28*ga(z,1606-.012*(xx-31)**2,3)*ga(xx,32,15),[53,36,31])
        for i in range(3):
            brush(.25*ga(z,1588-(xx-47)*(.25*i),.56)*ga(xx,50,6),[94,50,38])
            brush(.21*ga(z,1614+6*i+.0021*x*x,.58)*ga(x,0,26),[130,73,52])
        brush(.29*ga(z,1539,12)*ga(xx,22-(z-1532)*.55,1.22),[103,64,45])
    if role=='minseo':
        brush(ga(z,1560,38)*.13,[251,195,160])
        brush(.84*g(-29,1556,.76,.65),[92,42,33])
        brush(.64*sym(31,1572,17,11),[211,126,126])
        brush(.37*lip_mask,[182,41,65])
        brush(.43*sym(35,1607,35,11),[175,111,101])
    raw=_png(c.clip(0,255).astype('uint8'))
    passerby=role or passerby
    img=bpy.data.images.new((passerby or "Isol")+" complexion",width=w,height=h,alpha=False)
    img.filepath_raw='//'+(passerby or 'isol')+'_complexion.png'
    img.pack(data=raw,data_len=len(raw));img.source='FILE'
    img.colorspace_settings.name='sRGB'
    return img

# Vertical coordinates and lateral width, forward skin, back of cranium.
SKULL=[
    (1486,6,54,38),(1489,14,63,21),(1496,25,71,1),
    (1505,37,73,-14),(1516,46,73,-26),(1525,51,76,-36),
    (1535,56,77,-46),(1548,63,75,-63),(1567,70,74,-77),
    (1583,72,72,-83),(1596,72,72,-87),(1611,72,74,-87),
    (1634,69,70,-84),(1654,62,61,-76),(1673,48,45,-61),
    (1689,29,22,-43),(1696,7,-1,-19)]
def sculpt(x,z):
    xx=abs(x)
    def g(a,b,rx,rz):return gauss(xx,a,rx)*gauss(z,b,rz)
    y=5.0*g(36,1570,19,14)+2.2*g(19,1570,15,16)
    y-=3.6*g(31,1590,15,7)+1.3*g(51,1592,9,13)
    y+=3.2*g(29,1604,16,7)+1.7*g(0,1600,12,9)
    # Dorsum, tip, nostrils and philtrum.
    y+=12.4*g(0,1572,7.6,18)+13.7*g(0,1558,7.5,6.1)
    y+=7.4*g(10,1555,4.5,4.8)-2.0*g(8,1551,3.3,2.4)
    y-=1.7*g(14,1550,1.9,5)
    y+=2.2*g(0,1550,2.5,3.4)
    y+=1.1*g(4,1541,2.1,5.3)-.82*g(0,1542,2.5,5.2)
    # Lips and chin. A small upturn makes the expression alert rather than vacant.
    y+=3.0*g(0,1531,17,11)+2.4*g(5,1533,6,2.8)
    y+=3.1*g(0,1525,11,3.0)-1.3*g(0,1518,10,3.1)
    y-=1.2*g(20,1529,3.5,3)
    y+=2.3*g(0,1506,15,6)
    return y

def face(x,z):
    rx,fr,bk=curve(SKULL,z)
    cs=sqrt(max(0,1-(x/rx)**2))
    return (fr+bk)*.5+(fr-bk)*.5*cs**.72+sculpt(x,z)*smooth(0,.57,cs)

def skin_uv(x,z):
    return (x/200+.5,(z-1475+60)/300)

def head(mesh,field=True):
    zs=[1486,1489,1493,1498,1504,1510,1517,1521,1524,1527,1529,1532,1535,1539,
        1544,1548,1550,1552,1555,1558,1561,1565,1570,1575,1580,1584,1588,1592,
        1596,1600,1605,1610,1618,1627,1637,1649,1661,1673,1686,1694]
    # More vertices near the nose and mouth where curvature changes fastest.
    ang=[0,2.8,5.5,8.2,11,14,17,20.5,24,28,32,36,41,47,55,64,75,90,108,132,156]
    angles=[radians(v) for v in (ang+[180]+[360-a for a in ang[:0:-1]])]
    rows=[]
    for z in zs:
        rx,fr,bk=curve(SKULL,z); row=[]
        for a in angles:
            x=rx*sin(a);cs=cos(a)
            y=face(x,z) if cs>0 else (fr+bk)*.5+(fr-bk)*.5*cs
            col=shade('ffffff',.89+.11*smooth(-.5,.3,cs))
            row.append(mesh.pt((x,y,z),HN,col,skin_uv(x,z)))
        rows.append(row)
    mesh.grid(rows,caps=True,mat='Portrait')
    for s in (-1,1):
        # Ear with rolled helix and raised tragus.
        mesh.ell((s*70,-.5,1569),(10,15,27),HN,'ca8b74',10,6,'Skin',rot=axisrot(X,-12))
        mesh.ell((s*77,2,1569),(3.5,10,17),HN,'a46358',8,4,'Skin')
        rim=[(s*x,y,z) for x,y,z in [(76,5,1550),(79,-6,1557),(79,-12,1572),
              (79,-11,1585),(78,-5,1591),(77,4,1591),(76,10,1587),(76,11,1578)]]
        mesh.tube(rim,2.9,HN,'dfa185',5,'Skin',guide=Y)
        mesh.ell((s*78,9,1567),(3.5,4.4,6.2),HN,SKIN,7,4,'Skin')
        if field:mesh.ell((s*78,6,1548),(2.7,2.6,3.2),HN,'d9b380',7,4,'Metal')
        # Small nostril under the tip, slightly inclined.
        mesh.ell((s*8.35,face(s*8.35,1551.4)+.2,1551.4),
                 (2.95,1.35,1.05),HN,'673c37',9,4,'Skin',rot=axisrot(Y,-s*10))
        eye(mesh,s)
    line=[]
    for j in range(17):
        x=(j-8)*2.39
        z=1528+.78*cos(x*.27)+1.85*(abs(x)/19)**3
        line.append((x,face(x,z)+.39,z))
    mesh.tube(line,[.28+.43*sin(i/16*pi) for i in range(17)],HN,'6c3738',5,'Skin',guide=Z)
    if not field:return
    # Earpiece with a recessed indicator and loop.
    mesh.ell((-81,3,1569),(6,9,12),HN,'222c33',9,5,'Tech')
    mesh.ell((-86,3,1569),(1.8,6,8),HN,'567176',8,4,'Metal')
    mesh.ell((-88,3,1571),(1,2,2),HN,'fdab46',6,3,'Tech')
    mesh.tube([(-81,3,1570),(-81,-7,1585),(-78,-15,1580),(-79,-13,1559),(-75,-10,1542),
               (-65,-15,1511),(-63,-20,1481),(-61,-16,1442),(-46,-19,1409)],2.0,
              lambda p,a,k:wmix('Neck','Head',smooth(1478,1535,p.z)),'24383a',6,'Tech',guide=Y)

def eye(mesh,s):
    rows=[];under=[];upper=[];rim=[];upper_line=[];under_line=[];fold=[]
    for i in range(19):
        t=i/9-1
        x=s*(30.8+14.1*t)
        weight=max(.005,1-t*t)**.76
        zero=1589.8+t*1.48-.86*t*t
        bottom=zero-3.65*weight
        top=zero+5.25*weight
        # t increases toward the temple. The iris is painted in a separate texture patch.
        row=[]
        for j in range(7):
            v=j/6;z=lerp(bottom,top,v)
            y=face(x,z)+.63+(2.2+1.54*sin(v*pi))*weight
            row.append(mesh.pt((x,y,z),HN,'ffffff',(.5+(x-s*30.8)/200,(z-1589.8+28)/300)))
        rows.append(row)
        by=face(x,bottom)+.79+2.5*weight
        under_line.append((x,by,bottom))
        under.append([mesh.pt((x,face(x,bottom-2.6)+.23,bottom-2.6),HN,'cb9079'),
                      mesh.pt((x,by,bottom-.15),HN,'e0a38a')])
        ty=face(x,top)+.96+2.65*weight
        upper_line.append((x,ty+.18,top))
        flex=wmix(HN,'Blink',weight)
        upper.append([mesh.pt((x,ty,top),flex,'b57660'),
                      mesh.pt((x,ty+.16,top+1.45*weight),flex,'c88b72'),
                      mesh.pt((x,face(x,top+4)+.55,top+4),HN,'d69a81'),
                      mesh.pt((x,face(x,top+6.1)+.18,top+6.1),HN,'d5997e')])
        fold.append((x,face(x,top+3.75)+.72,top+3.75))
    mesh.grid(rows,cyclic=False,flip=s>0,mat='Portrait')
    mesh.grid(under,cyclic=False,flip=s>0,mat='Skin')
    mesh.grid(upper,cyclic=False,flip=s>0,mat='Skin')
    blink=lambda p,a,j:wmix(HN,'Blink',max(.005,1-(j/9-1)**2)**.76)
    mesh.tube(upper_line,[.32+.62*sin(pi*j/19)+.19*j/18 for j in range(19)],blink,'331f22',5,'Skin',guide=Y)
    mesh.tube(under_line,[.22+.14*j/18 for j in range(19)],HN,'9a6255',4,'Skin',guide=Y)
    mesh.tube(fold[4:-2],.31,HN,'986153',4,'Skin',guide=Y)
    brow=[]
    for i in range(13):
        u=i/12
        x=s*(14+39*u)
        z=1603.3+5.2*sin(pi*u*.87)-3.35*u*u+.63*s
        w=(2.8-1.7*u)*smooth(-.14,.10,u)*(1-.74*smooth(.7,1,u))
        brow.append([mesh.pt((x,face(x,z+k*w)+1,z+k*w),HN,col)
                     for k,col in [(-1,'523934'),(.22,'372627'),(1,'60433a')]])
    mesh.grid(brow,False,flip=s>0,mat='Hair')

HAIR_FORM=[(1496,55,73,-54),(1534,66,77,-77),(1573,76,76,-92),
           (1600,79,79,-99),(1632,78,77,-100),(1659,71,68,-94),
           (1684,59,49,-79),(1705,39,24,-58),(1717,17,-2,-31),(1719,2,-14,-18)]
def hairline(a):
    # Swept part, short temple tufts over the ears and undercut at the nape.
    t=abs(((a+pi)%tau)-pi)
    return 1641+6*cos(a*2.1)+3.4*sin(4*a)-8*gauss(a,-.18,.20)-36*smooth(.36,1.33,t)-10*gauss(t,1.22,.16)-89*smooth(1.57,2.71,t)

def hair_point(a,z,offset=0):
    rx,fr,bk=curve(HAIR_FORM,z)
    k=(1-smooth(1702,1719,z))
    shift=-8*smooth(1640,1719,z)
    amt=offset+(1.8*sin(9*a+.012*z)+.85*cos(19*a-.04*z))*k
    cs=cos(a)
    return V((shift+(rx+amt)*sin(a),(fr+bk)*.5+((fr-bk)*.5+amt)*sgnpow(cs,.84 if cs>0 else 1),z+offset*(1-k)))


def painted_fibres():
    """A flow-aligned texture reused by both the swept crown and the ponytail."""
    n,m=1024,128
    u,v=np.meshgrid((np.arange(n)+.5)/n,(np.arange(m)+.5)/m)
    stream=(u+.0052*np.sin(tau*(3*u-.43*v))+.00164*np.sin(tau*(12*u+.58*v))
             +.00075*np.cos(tau*(23*u+.28*v+.05*np.sin(tau*v))))
    rng=np.random.default_rng(39)
    ridges=rng.random(1024)
    index=stream*len(ridges)
    k=index.astype(int);f=index-k
    random=ridges[k%len(ridges)]*(1-f)+ridges[(k+1)%len(ridges)]*f
    depth=.798+.067*np.sin(31*tau*stream)+.052*np.sin(79*tau*stream)+.034*np.sin(148*tau*stream)
    depth+=.257*(random-.5)+.021*np.cos(24*v+u)
    depth-=.084*(1-np.clip(v*8,0,1))+.07*np.clip((v-.86)*7,0,1)
    depth[:4,:5]=1
    pix=(np.repeat(np.clip(depth*255,0,255)[...,None],3,axis=-1)).astype('uint8')
    raw=_png(pix)
    img=bpy.data.images.new('Isol swept locks',width=n,height=m,alpha=False)
    img.filepath_raw='//isol_strands.png'
    img.pack(data=raw,data_len=len(raw));img.source='FILE'
    img.colorspace_settings.name='sRGB'
    return img

_C=V((0,-8,1608))
_RAD=V((81,92,110.2))
_TARGET=V((0,-.963,.27)).normalized()

def _outer(v):
    return _C+V((v.x*_RAD.x-6*smooth(.50,1,v.z),
                 v.y*_RAD.y-1.5*max(0,-v.y),v.z*_RAD.z))

@lru_cache(maxsize=8192)
def _start(a):
    edge=hair_point(a,hairline(a))
    v=V(((edge.x-_C.x)/_RAD.x,(edge.y-_C.y)/_RAD.y,(edge.z-_C.z)/_RAD.z)).normalized()
    theta=acos(clamp(v.dot(_TARGET),-1,1))
    toward=(_TARGET-v*v.dot(_TARGET)).normalized()
    return v,toward,theta,edge-_outer(v)

def swept(a,t,offset=0):
    """Geodesic from a point on the hairline to the band at the back of the head."""
    v,toward,angle,correction=_start(a)
    theta=max(.01,angle-.15)*clamp(t)
    d=v*cos(theta)+toward*sin(theta)
    base=_outer(d)+correction*(1-clamp(t))**2
    wave=(1.08*cos(14*a+1.02*t)+.51*sin(21*a-1.77*t)+.37*cos(35*a+.62*t))
    wave*=(.47+.53*sin(pi*t))*(1-smooth(.73,1,t))
    crown=gauss(d.x,-.23,.27)*gauss(d.y,.64,.43)*smooth(0,.35,t)
    part=-1.16*gauss(a,-.17,.043)*(1-smooth(.19,.49,t))
    p=base+d*(wave+part+offset+1.54*crown)
    return p

def hair(mesh):
    # The sweep is a single continuous cap. The lower ring folds under so that
    # the scalp does not float above the forehead or expose a gap above the ear.
    count=96
    rows=[]
    for j,t in enumerate([0,.004,.018,.05,.10,.161,.222,.291,.362,.437,
                          .51,.582,.652,.722,.792,.86,.93,1]):
        row=[]
        for k in range(count+1):
            a=tau*(k/count-.5)
            p=swept(a,t,(-10 if j==0 else -2.55 if j==1 else -.32 if j==2 else 0))
            tone=.96+.089*sin(8*a+.41*t)+.053*cos(17*a-1.3*t)
            tone*=.73 if j<2 else 1
            row.append(mesh.pt(p,HN,shade('382e32',tone),(k/count,t)))
        rows.append(row)
    mesh.grid(rows,False,mat='Hair')
    mesh.poly(rows[-1][:-1],'Hair',flip=True)
    # Narrow overlapping wisps in the part and temples, following irregular
    # local arcs instead of a radial comb. Fine structure comes from UV flow.
    for s in (-1,1):
        for j,a0 in enumerate((.04,.143,.237,.357,.478,.635,.86,1.04,1.27,1.57,2.04,2.48)):
            start=s*a0-.145
            strip=[]
            for i in range(11):
                u=i/10
                t=u*(.53+.27*cos(j*1.29)**2)+.008
                phase=sin(pi*u)**.62
                width=(.018+.019*(1+sin(3.7*j+s)))*phase+.0007
                a=start+s*(.017+.032*sin(8*j+s))*sin(pi*u)
                row=[]
                for r in (-1,0,1):
                    v=a+r*width
                    sub=.73+.18*cos(j*.62)+.1*s
                    delta=(.01+phase*(.34+.36*sin(j*2+s))) if r==0 else -.46
                    p=swept(v,t,delta)
                    row.append(mesh.pt(p,HN,shade('45363a' if r==0 else '2f2428',sub+.09),
                                       (.5+v/tau,t)))
                strip.append(row)
            mesh.grid(strip,False,mat='Hair')
        # Layered short strands in front of the ear with deliberately staggered tips.
        for j in range(3):
            px=2.7*j
            pts=[(s*(57+px),48-px,1636-4*j),(s*(66+px),37-px,1621-5*j),
                 (s*(71+px),25-px,1602-j*2),(s*(70+px),21-j*3,1581),
                 (s*(67+px),22-j*5,1566-5*j),(s*(66+px),27-j*5,1558-7*j)]
            mesh.tube(pts,[3.6,3.4,2.55,1.6,.98,.18],HN,
                      '2a2024' if j%2==0 else '37292b',5,'Hair')
        for j in range(2):
            pts=[(s*33,58,1656-4*j),(s*49,57,1644-3*j),(s*61,52,1624-5*j),
                 (s*(67+2*j),43,1608-5*j),(s*(68+j),38,1588-9*j),(s*64,42,1576-12*j)]
            mesh.tube(pts,[.88,1.5,1.4,.99,.55,.17],HN,'34242a',4,'Hair',caps=False)

    # A fine asymmetrical wisp follows the forehead, tapering into the temple.
    for i in range(2):
        pts=[(-9+3*i,68,1658),(-6+3*i,72,1645),(5+4*i,76,1639+i),
             (15+4*i,74,1637+3*i),(24+4*i,72,1636+3*i),(36+4*i,65,1638+i),
             (46+4*i,61,1636+i),(53+3*i,55,1626+i)]
        mesh.tube(pts,[.22,.76,.89,.72,.67,.45,.31,.12],HN,
                  '39292b' if i==0 else '271e24',4,'Hair',caps=False)
    # A padded orange band with a silver keeper.
    mesh.ell((0,-97,1635),(35,26,33),HN,'221d23',12,6,'Hair')
    mesh.tube([(0,-104,1635),(0,-117,1636),(0,-128,1636)],[(29,29),(30.5,30.5),(28,28)],HN,'e87337',12,'Weave')
    mesh.tube([(0,-114,1636),(0,-118,1636)],31,HN,'c6d1cd',12,'Metal')
    ponytail(mesh)

def ponytail(mesh):
    # Cross-sections follow the centreline and share the same painted fibres.
    guide=[(0,-116,1636,23,22),(-2,-143,1638,34,30),(-7,-165,1624,38,28),
           (-9,-176,1591,38,27),(-7,-174,1556,34,23),(-2,-165,1521,29,18),
           (5,-163,1490,21,14),(10,-171,1462,11,7),(11,-181,1454,1.,.9)]
    path=[(i,*v) for i,v in enumerate(guide)]
    def tw(p):
        top=wmix(HN,'Tail',smooth(-84,-121,p.y))
        return wmix(top,'TailTip',smooth(1573,1510,p.z))
    def sample(a,u,d=0):
        i=clamp(u)*8
        x,y,z,rx,ry=curve(path,i)
        tangent=V(curve(path,i+.03)[:3])-V(curve(path,i-.03)[:3])
        tx,ty,_=basis(tangent)
        a+=.33*sin(u*5.4)+.12*sin(u*3.2)*cos(2*a+u)
        r=(1+.066*sin(6*a+u)+.048*cos(9*a-1.28*u))
        return V((x,y,z))+tx*((rx*r+d)*sin(a))+ty*((ry*r+d)*cos(a))
    rows=[]
    for i in range(17):
        u=i/16
        row=[]
        for j in range(25):
            a=j*tau/24
            p=sample(a,u)
            base=shade('403236',.87+.084*cos(3*a)+.046*sin(7*a+6*u))
            row.append(mesh.pt(p,tw(p),base,(j/24,u)))
        rows.append(row)
    mesh.grid(rows,False,mat='Hair')
    for j in range(11):
        a=j*tau/11
        strip=[]
        for k in range(13):
            u=k/12
            arc=sin(pi*u)**.7
            center=a+.21*sin(pi*u*1.6+j*.78)
            width=.04+.18*arc
            row=[]
            for step in (-1,0,1):
                aa=center+step*width
                ofs=(2.25+1.8*cos(j*4))*(.41+.59*arc)+6.*smooth(.61,1,u)
                if step:ofs-=1.88*arc+.7
                p=sample(aa,u,ofs)
                p+=V((6*sin(a+.17*j),9*cos(4*a+.3),-14*sin(a*4.6)))*smooth(.53,1,u)
                row.append(mesh.pt(p,tw(p),shade('443237',.86+.19*cos(4*j)),((aa/tau)%1,u)))
            strip.append(row)
        mesh.grid(strip,False,mat='Hair')

