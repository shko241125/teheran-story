"""Original portrait of Han Isol. The facial surface, painted albedo and eye patch
share one anatomical chart in millimetres. Only scalar measurements inform
the original surfaces. No third-party images or meshes are loaded at build time.
"""
from actor_geometry import *
import actor_expression as expression
import numpy as np
from math import asin, sqrt
import struct,zlib

SKIN='d89f84'
LIP='a65052'
HAIR='241e23'
HN='Head'
# Millimetres in chart space per millimetre of cornea. This reuses the
# previously empty strip beneath the jaw without another runtime image.
EYE_SCALE=3.68
EYE_CENTER=1441.
# Converge each eye a third of a millimetre at conversation distance.
PUPIL_X=29.96
PUPIL_Z=1589.88

def portrait_materials(prefix,role=None):
    image=painted_skin(role=role)
    cornea=material(prefix+'_Cornea',.325,color_tex=image)
    # Tear film reflects less light than the generic glTF dielectric.
    # Limit broad sky reflections so the pupil remains legible in sunlight.
    cornea.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value=1.34
    cornea.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.28
    return {'Portrait':material(prefix+'_Portrait',.59,color_tex=image),'Cornea':cornea}

def mouth_seam(x,cosine=cos):
    # Slightly asymmetric commissures, with two dips beneath the philtrum.
    return 1528+.49*cosine(.29*x)+1.04*(abs(x)/21)**3+.018*x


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
    if not passerby and role is None:h,w=1536,1024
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
    brush(g(0,1549,10,3)*.42,[136,78,62])
    brush(g(0,1540,3,5)*.15,[152,99,80])
    brush(sym(7,1544,2,4)*.16,[245,195,162])
    brush(sym(19,1528,4,3)*.28,[148,75,63])
    brush(g(0,1517,11,3)*.36,[157,91,74])
    brush(g(0,1508,15,6)*.28,[255,205,163])
    brush(g(0,1491,31,5)*.37,[169,102,81])
    brush(ga(z,1490+.015*x*x,6)*ga(xx,32,11)*.26,[161,94,83])
    brush(g(0,1646,75,12)*.48,[140,87,64])
    if passerby:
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
    else:
        # Soft orbital shading and cheek turn. The skin continues behind
        # the lid meshes, giving the same colour when the player blinks.
        t=xx-31
        brush(ga(t,0,18)*ga(z,1589+.092*t,7.4)*.22,[110,57,66])
        brush(ga(t,0,11.7)*ga(z,1580+.002*t*t,1.5)*.18,[255,206,164])
        brush(ga(t,1,11.1)*ga(z,1578.8+.014*t*t,.67)*.14,[143,79,65])
        brush(ga(t,3,17)*ga(z,1596+.126*t,3.7)*.26,[123,65,59])
        # Warm tear trough, infraorbital crease and the soft epicanthic fold.
        brush(ga(t,1,10.8)*ga(z,1583.64+.015*t*t+.094*t,.65)*.26,[135,73,67])
        brush(ga(t,-2,10.6)*ga(z,1584.31+.015*t*t+.094*t,.47)*.29,[255,210,185])
        brush(ga(t,-13,2.4)*ga(z,1588+.35*(t+13),1.31)*.37,[133,62,57])
        brush(ga(t,-15,1.7)*ga(z,1589-.42*(t+15),2.17)*.29,[238,182,148])
        brush(ga(t,16,2.9)*ga(z,1590+.17*(t-14),.37)*.26,[101,45,49])
        brush(sym(37,1564,11,11)*.19,[233,128,117])
        brush(sym(48,1575,12,4)*.26,[255,203,161])
        brush(sym(51,1550,12,12)*.22,[183,105,91])
        brush(sym(19,1580,6.2,12)*.19,[200,121,98])
        brush(sym(6,1589,4,7)*.18,[248,189,153])
        # Narrow alar fold, recessed nostril and transition to the cheeks.
        brush(ga(xx,15.6-.14*(z-1553),.92)*ga(z,1553,3.2)*.31,[123,69,53])
        brush(sym(11.9,1556.1,2.75,2)*.26,[255,202,168])
        brush(sym(8.6,1551.7,3.8,1.9)*.39,[126,59,48])
        brush(ga(xx,8.4,2.52)*ga(z,1551.55+.135*(xx-8.4),.91)*.97,[40,18,21])
        brush(ga(xx,16.9-.47*(z-1549),1.92)*ga(z,1546,7.4)*.14,[119,63,52])
        brush(g(.7,1558,4.3,2.1)*.32,[255,210,179])
        brush(g(0,1540.6,1.9,4)*.21,[138,73,64])
        # Delicate freckles and a small beauty mark below the cheekbone.
        brush(g(40.3,1566,.68,.58)*.67,[100,60,55])
        freckles=np.zeros_like(x)
        for k in range(129):
            u=rng.choice([-1,1])*rng.uniform(5,57)
            v=rng.uniform(1553,1578)-.005*(abs(u)-28)**2
            window=(abs(x-u)<3)&(abs(z-v)<3)
            freckles[window]+=ga(x[window],u,rng.uniform(.16,.65))*ga(z[window],v,rng.uniform(.18,.58))*rng.uniform(.04,.24)
        brush(freckles*.55,[134,63,46])
        # The vermilion follows the sculpt, including the peaks of the
        # cupid's bow and small vertical furrows on the lower lip.
        sep=mouth_seam(x,np.cos)
        dz=z-sep
        fall=np.clip(1-(x/21.1)**2,0,1)**.87
        upper=(4.84+1.38*ga(xx,5.4,3.43)-.83*ga(xx,0,2.58))*fall
        lower=(6.1+.82*np.cos(.24*x))*fall
        edge=np.minimum(upper-dz,lower+dz)
        lip_mask=np.clip((edge+1.44)/2.36,0,1)*np.clip((22.2-xx)/2.7,0,1)
        brush(ga(dz,upper+.66,.59)*fall*.53,[255,207,166])
        brush(lip_mask*.79,[171,71,75])
        brush(lip_mask*ga(dz,1.8,1.75)*.33,[119,41,55])
        brush(lip_mask*ga(dz,-3.64,2.36)*.94,[218,106,108])
        grain=np.cos(x*4.3+dz*.09*x+np.sin(x*6))**6
        brush(grain*lip_mask*.17,[114,44,39])
        brush((1-grain)*ga(dz,-3.89,.56)*ga(x,-1.9,7.65)*.57,[253,176,163])
        brush(ga(dz,-.17,.54+.07*np.cos(x))*np.clip(22-xx,0,1)*.86,[91,39,41])
        brush(sym(20.1,1529.7,1.48,1.16)*.48,[108,46,43])
        # Soft irregular density under individual brow hairs.
        u=(xx-13)/39
        brow=1603.6+5.4*np.sin(np.pi*u*.9)-3.4*u*u+.57*np.sign(x)
        spread=2.64-1.82*np.clip(u,0,1)
        density=np.clip((.98-u)*6.3,0,1)*np.clip((u+.04)*7.5,0,1)
        brush(ga(z,brow,spread+1.5)*density*.41,[100,58,45])
        brush(ga(z,brow,spread)*density*.78,[55,35,35])
        # Larger-scale mottling and a fine pore field, limited to visible skin.
        noise=np.zeros_like(z)
        for step,amp in ((15,1.78),(5,1.19),(2,1.04)):
            yi,xi=np.indices(z.shape)/step
            ix=xi.astype(int);iy=yi.astype(int)
            field=rng.normal(0,amp,(h//step+2,w//step+2))
            fx=xi-ix;fy=yi-iy
            noise+=(1-fy)*((1-fx)*field[iy,ix]+fx*field[iy,ix+1])+fy*((1-fx)*field[iy+1,ix]+fx*field[iy+1,ix+1])
        mask=np.clip((67-xx)/8,0,1)*np.clip((z-1486)/12,0,1)*np.clip((1648-z)/13,0,1)
        c+=(noise*mask)[...,None]*[.84,1.,1.18]
        if role is None:
            # Uneven warmth and cool shadow planes on Isol's face. Preserve
            # lip and eye edges when accumulating detail across the cheeks.
            plane=ga(xx,46,15)*ga(z,1552+.38*(xx-42),8.7)
            under=ga(z,1490+.016*xx**2,6.7)*ga(xx,36,17)
            brush(plane*.075+under*.14,[126,74,61])
            brush(ga(xx,40,18)*ga(z,1556,18)*.26,[224,161,135])
            brush(ga(xx,41,12)*ga(z,1572+.19*(xx-40),3.6)*.16,[255,210,166])
            brush(ga(xx,58,8)*ga(z,1591,23)*.44,[132,77,62])
            brush(ga(xx,12,4.5)*ga(z,1575,13)*.21,[121,74,54])
            brush(ga(xx,1,4)*ga(z,1578,11)*.39,[254,211,172])
            brush(ga(t,3,13)*ga(z,1594+.18*t,4)*.21,[78,48,47])
            brush(ga(t,-.8,12)*ga(z,1580+.015*t*t,2.4)*.16,[129,72,63])
            brush(ga(t,4,14)*ga(z,1601+.14*t,2.8)*.24,[119,65,51])
            brush(ga(z,brow,spread+.50)*density*.4,[39,28,31])
            brush(g(0,1517,11,2.71)*.25,[139,76,62])
            brush(g(-34.4,1555,.74,.68)*.69,[84,49,46])
            # Small healed mark at the outside of her right brow.
            trace=ga(x,46.1-.41*(z-1600),.43)*ga(z,1600,4.1)
            brush(trace*.63,[251,189,156])
            brush(np.roll(trace,3,axis=1)*.25,[129,62,50])
            brush(freckles*.27,[109,63,48])
            c*=np.array([.977,.953,.924])
            import complexion
            complexion.finish(c,x,z,rng,sep)
        # One shared cornea tile, with the shading of the canthi and eyelid
        # shadows carried separately on the mesh. No mirrored catchlight.
        tile=(z[:,0]<1467)
        ex=x[tile]/EYE_SCALE
        ez=(z[tile]-EYE_CENTER)/EYE_SCALE
        if role is None:
            c[tile]=complexion.eye_colour(ex,ez)
        else:
            r=np.hypot(ex,ez-.49)
            ang=np.arctan2(ez-.49,ex)
            eye=np.empty((*r.shape,3));eye[:]=[236,229,221]
            eye*=1-(np.clip(np.abs(ex)/15,0,1)**1.4*.11)[...,None]
            fibres=(np.sin(ang*89+r*.98)+np.cos(ang*47-r*1.21)+np.sin(ang*133)+np.sin(ang*21-.92*r))*.14
            amber=ga(r,4.3,1.2)*(1+fibres*.8)*(1.12-.39*np.sin(ang))
            iris=np.array([43,25,25])+amber[...,None]*np.array(([61,32,12] if role!='minseo' else [53,38,18]))
            ring=ga(r,3.42+.22*np.sin(ang*18),.18)
            iris+=ring[...,None]*[17,9,3]
            for alpha,colour in [(np.clip((r-5.16)*1.87,0,1),[33,23,26]),
                                 (np.clip((3.22-r)*3.9,0,1),[18,13,21])]:
                iris+=(colour-iris)*alpha[...,None]
            # Lower reflection stays faint against the dark limbal ring.
            water=ga(r,5.04,.33)*ga(ez,-3.35,1.23)*ga(ex,0,3.4)
            iris+=water[...,None]*[21,21,23]
            eye+=(iris-eye)*np.clip((6.38-r)*1.92,0,1)[...,None]
            eye*=1-(ga(ez,4.57,1.75)*.32)[...,None]
            for xc,yc,rx,ry,alpha in [(-1.78,2.27,.59,.64,1.56),(-.55,2.47,.25,.47,.74),(2.62,-1.85,.43,.33,.63)]:
                weight=np.minimum(1,ga(ex,xc,rx)*ga(ez,yc,ry)*alpha)[...,None]
                eye+=(np.array([255,252,252])-eye)*weight
            c[tile]=eye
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
        c+=rng.normal(0,.84,(h,w,1))*((xx<67)&(z>1486)&(z<1648))[...,None]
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
    (1486,5,55,36),(1487.5,11.4,61,28),(1490.5,18.3,67,17),
    (1496,26.8,71.5,2),(1504,35.9,73,-12),(1515,44.6,73.6,-26),
    (1525,51.1,75.9,-36),(1535,56.9,76.9,-46),
    (1548,63.8,75,-63),(1567,70,74,-77),
    (1583,72,72,-83),(1596,72,72,-87),(1611,72,74,-87),
    (1634,69,70,-84),(1654,62,61,-76),(1673,48,45,-61),
    (1689,29,22,-43),(1696,7,-1,-19)]
# Independent contour for Isol. Front/side sections stay in the artist's
# coordinate system. See measure_face.py for the jaw and canthus calculation.
# Flatten the underside of the mental prominence, then round continuously
# into the measured mandibular section. Keep the lip and orbital anchors.
ISOL_SKULL=[
    (1486,4.2,54,39),(1487.5,13.8,61,30),(1490.5,21.6,67.3,18),
    (1496,30.8,71.6,4),(1504,39.8,73.2,-10),(1515,48.1,74.1,-24),
    (1525,53.5,75.9,-36),(1535,58.7,76.9,-46),(1548,64.9,75.9,-63),
    (1567,70.1,74,-77)]+[row for row in SKULL if row[0]>=1583]


def isol_head(mesh,on_shift):
    global SKULL
    previous=SKULL
    try:
        SKULL=ISOL_SKULL
        head(mesh,field=on_shift,expressive=True)
        mesh.track('portrait')
        hair(mesh,on_shift)
        mesh.track('hair')
    finally:
        SKULL=previous


def sculpt(x,z):
    xx=abs(x)
    def g(a,b,rx,rz):return gauss(xx,a,rx)*gauss(z,b,rz)
    y=5.0*g(36,1570,19,14)+2.2*g(19,1570,15,16)
    y-=5.4*g(31,1590,15,7)+1.68*g(51,1592,9,13)
    y+=1.25*g(33,1581,13,2.8)-.66*g(24,1578,9,2.4)
    y-=1.76*g(47,1546,12,16)
    y-=.81*g(17.5-.47*(z-1549),1546,2,8)
    y+=3.2*g(29,1604,16,7)+1.7*g(0,1600,12,9)
    # Dorsum, tip, nostrils and philtrum.
    y+=12.15*g(0,1572,7.15,18)+12.58*g(0,1558,7.92,6.4)
    y+=9.5*g(11,1554,4.1,4.48)-3.67*g(8.35,1551.45,2.73,1.56)
    y-=2.23*g(15.7,1553,1.84,5)
    y+=3.8*g(0,1550,2.65,3.53)
    y+=1.4*g(4,1541,2.1,5.3)-.91*g(0,1542,2.5,5.2)
    # The upper lip has a central tubercle and the lower lip two cushions.
    dz=z-mouth_seam(x)
    y+=3.26*g(0,1531,17,11)+2.57*gauss(xx,5.46,6.25)*gauss(dz,2.83,2.58)
    y+=.97*gauss(xx,0,4.4)*gauss(dz,1.73,1.61)
    y+=3.53*gauss(xx,4.3,8.7)*gauss(dz,-3.11,2.62)
    y-=1.04*gauss(xx,0,14.5)*gauss(dz,0,.98)
    y-=1.53*g(0,1518.8,10.5,2.29)+1.91*g(21,1529.5,4.18,3.12)
    y+=2.32*g(0,1506,15,7)
    # The lateral cushions merge into the mandibular angle under the ear.
    y+=1.4*g(36,1528,13,14)+1.1*g(25,1511,8,10)
    if SKULL is ISOL_SKULL:
        # Distribute the malar pad over the full cheek. Let it soften the
        # nasolabial transition and the ridge just below the lower lid.
        y+=2.24*g(44,1551,15,19)-.52*g(35,1575,17,8)
        y+=1.82*g(24,1512,15,14)+.72*g(30,1604,16,8)
        y-=.92*g(0,1506,16,7)
        y+=.87*g(0,1519,10,3.2)
        y+=1.25*g(0,1578,5.6,13)-1.11*g(0,1557,6,5)
        y+=.42*g(10,1525,7,2.6)
        y-=1.74*g(0,1556,9,9)+.82*g(12,1555,4.44,4.7)
        y+=.8*g(20,1592,15,8)-.47*g(41,1600,16,9)
        y+=.32*gauss(x,-34,9)*gauss(z,1575,9)
        # Spread the orbital floor over the cheek without a sharp ledge.
        y+=1.56*g(31,1587,15,7.2)-.78*g(32,1581,12,2.96)
        y-=1.16*g(36,1569,17,10)
        # A wider alar base, rounded rim, softly recessed nasolabial fold.
        y+=3.05*g(14.54,1554.2,3.67,4.22)+1.72*g(15.71,1553,2.03,4.97)
        y-=1.42*g(17.75,1553.1,1.17,4.08)+1.52*g(9.69,1551.3,1.94,.87)
        y+=.98*g(10,1549.56,2.9,.76)-1.52*g(0,1557,5.85,6.4)
        y+=.58*g(1.1,1548.9,2.74,2.31)+.82*g(6.12,1541,1.91,4.1)
        # Fuller lower lip tapers at the commissures. Break symmetry in
        # the philtrum, cushions and cheeks before applying expression bones.
        y+=1.60*g(6.86,1522.25,7.16,2.8)+1.19*g(6,1532.54,6.82,2.46)
        y-=.72*g(0,1518.6,12,1.87)
        y+=.39*gauss(x,-4.2,3.9)*gauss(dz,-3.8,2.9)
        y+=.56*gauss(x,30,13)*gauss(z,1552,19)
        # Malar volume above the buccal hollow and a softer chin plane.
        y+=1.12*g(39,1569,14,12)-1.49*g(46,1538,11,16)-.65*g(0,1508,13,9)
        y+=.68*g(8,1531,7,4)-.74*g(0,1557,8,6)
        y+=.9*g(22,1538,6.5,8.6)-.61*g(18.7-.4*(z-1549),1543,2,7.5)
    return y

def face(x,z):
    rx,fr,bk=curve(SKULL,z)
    cs=sqrt(max(0,1-(x/rx)**2))
    return (fr+bk)*.5+(fr-bk)*.5*cs**.72+sculpt(x,z)*smooth(0,.57,cs)

def skin_uv(x,z):
    return (x/200+.5,(z-1475+60)/300)

# One uninterrupted envelope from the clavicles to the ear. Each station
# specifies half-width, side plane, rear and front (before soft tissue), then
# depth and taper of the chin. The underside is sampled at sub-2 mm intervals.
THROAT=[
    (1377,83,-6,-70,58,0,2),(1416,66,-6,-64,52,0,2),
    (1435,53,-6,-54,42,0,2),(1446,49,-6,-52,40,0,2),
    (1454,46,-6,-50.7,38.7,0,2),(1460,44,-6,-49,37,0,2),
    (1466,42.8,-6,-48,36,0,2),(1472,41.8,-6,-47.6,35.6,0,2),
    (1477,41.4,-6.2,-47.7,36.2,1,3),(1480,41.3,-6.3,-47.9,37.8,2,4),
    (1482,41.35,-6.4,-48,40.1,4,5),(1484,41.45,-6.4,-48.2,44.7,8.3,6),
    (1486,41.8,-6.4,-48.4,54,17,6.7),(1487.5,42,-6.2,-48.55,61,23,6.3),
    (1490.5,42.6,-5.6,-48.7,67.3,26,5.5),(1496,43.8,-3.1,-48.9,71.6,22,4.2),
    (1504,46,1.6,-49.2,73.2,15,3.4),(1515,49.8,8.6,-49.9,74.1,6.7,2.8),
    (1525,53.8,12.8,-51.8,75.9,3.8,3.2),(1535,58.7,13.8,-55.5,76.9,.6,2),
    (1548,64.9,6.45,-63,75.9,0,2)]

def throat(a,z,zz):
    rx,mid,rear,fr,chin,taper=curve(THROAT,z)
    sn,cs=sin(a),cos(a)
    x=rx*sn
    if cs>0:
        y=mid+(fr-mid-chin)*cs**lerp(1,.72,smooth(1504,1534,z))+chin*cs**taper
        y+=sculpt(x,zz)*smooth(0,.57,cs)*smooth(1486,1499,z)
        # Preserve the oral cavity's anchor positions all along the seam.
        # Match only the inner lip. Fading above a broad band prevents a
        # horizontal crease running from the chin to the mandibular angle.
        y=lerp(y,face(x,zz),smooth(1498,1522,z)*smooth(39,22,abs(x)))
    else:
        y=mid+(mid-rear)*cs
    angle=abs((a+pi)%tau-pi)
    path=.23+1.42*smooth(1418,1557,z)
    scm=gauss(angle,path,.164)*smooth(1539,1496,z)
    root=gauss(angle,path+.31,.234)*smooth(1514,1458,z)
    groove=gauss(angle,path-.24,.145)*smooth(1520,1489,z)
    notch=gauss(angle,0,.27)*gauss(z,1444,12.4)
    relief=2.21*scm+1.38*root-.93*groove+1.34*gauss(angle,0,.157)*gauss(z,1471,7.9)-2.63*notch
    x+=relief*sn
    y+=relief*cs
    # Keep the chin rigid with the jaw, blend torsion into the side muscle,
    # and let the lower ring follow the chest under both costumes.
    anchor=series(z,[(1384,'Chest'),(1460,'Neck'),(1527,'Head')])
    weight=smooth(1474,1489,z)*smooth(.14,.86,cs)
    weights=wmix(anchor,expression.skin(x,z),weight)
    under=gauss(z,1481+26*abs(sn)**2,12)*smooth(-.47,.35,cs)
    tone=1-.115*under-.13*notch-.066*groove+.031*scm-.11*smooth(1462,1438,z)
    return x,y,weights,tone



def head(mesh,field=True,round_lid=False,expressive=False):
    zs=[1486,1487.5,1489,1491,1494,1497,1501,1505,1509,1512,1515,1518,1520,1522,1524,1526,1527,1528,1529,1530,1532,1534,1536,1539,
        1543,1546,1548,1550,1551.5,1553,1555,1558,1561,1565,1570,1575,1578,1581,1584,1587,1590,1593,
        1596,1600,1605,1610,1618,1627,1638,1655,1675,1694]
    if SKULL is ISOL_SKULL:
        zs=sorted([r[0] for r in THROAT if r[0]<1486]+zs+[1492.5,1499,1507,1517,1519,1521,1523,1525,1531,1533,1535,1541,
                      1547,1549,1550.85,1552.35,1554,1556.4,1559.5,1567.5,1572.5,1576.5,1579.5,
                      1582.5,1585.5,1588.5,1591.5,1594.5,1598,1602.5,1607.5,1614,1622,1632])
    # Refine the chin, lower lip and alar folds around high-curvature areas.
    # Rings are denser over the lips and nostrils. Keep the cranium and
    # temple light, stitching the unequal rings without T-junctions.
    rings=[]
    for z in zs:
        if 1520<=z<=1561:
            ang=[0,1.5,3,4.5,6,7.5,9,10.5,12,13.5,15,16.5,18,19.5,21,22.5,24,28,34,41,50,60,74,90,113,145] if z<=1536 else [
                 0,1.9,3.8,5.7,7.6,9.5,11.4,13.3,15.2,17.2,19.3,21.5,24,28,34,41,50,60,74,90,113,145]
        elif 1493<=z<=1610:
            ang=[0,3.1,6.2,9.3,12.4,16,20,24,28,32,37,42,48,56,65,77,90,113,145]
        else:
            ang=[0,7,14,21,28,36,45,55,66,78,90,112,144]
        if SKULL is ISOL_SKULL and 1491<=z<=1610:
            # The front lobe is densely sampled around the lips. At its
            # lateral edge blend to evenly spaced angles on the jaw.
            ang=[a for a in ang if a<34]+[34,39,44,49,54.5,60,66,72,78,84,91,105,128,154]
            if 1546<=z<=1556.4:
                ang=sorted(ang+[(a+b)*.5 for a,b in zip(ang,ang[1:]) if a<18])
            if 1565<=z<=1605:
                ang=sorted(ang+[(a+b)*.5 for a,b in zip(ang,ang[1:]) if a<42])
            assert all(a<b for a,b in zip(ang,ang[1:]))
        if SKULL is ISOL_SKULL and z<1491:
            ang=list(range(0,90,7))+[92,108,128,152]
        degrees=ang+[180]+[360-a for a in ang[:0:-1]]
        angles=[radians(v) for v in degrees]
        rx,fr,bk=curve(SKULL,z); row=[]
        for a in angles:
            x=rx*sin(a);cs=cos(a)
            # Redirect the sampling rows along the mouth opening. Matching
            # edge loops preserve a clean crease even at three-quarter view.
            zz=z
            if cs>0 and 1519<z<1537 and abs(x)<25:
                zz+=(mouth_seam(x)-1528)*smooth(25,20,abs(x))*smooth(9,2,abs(z-1528))
            y=face(x,zz) if cs>0 else (fr+bk)*.5+(fr-bk)*.5*cs
            col=shade('ffffff',.89+.11*smooth(-.5,.3,cs))
            bone=expression.skin(x,z) if expressive and cs>0 else HN
            if SKULL is ISOL_SKULL and z<1548:
                x,y,bone,tone=throat(a,z,zz)
                col=shade(col,tone)
            if SKULL is ISOL_SKULL and z<1573:
                # Preserve oral anchors while rounding the mandibular angle.
                x*=1-.047*gauss(z,1526,17)*smooth(23,52,abs(x))*smooth(1573,1551,z)
            # The posterior of the head must not project the mouth onto
            # the nape. Move to the neutral strip as the ear turns away.
            v=zz
            if SKULL is ISOL_SKULL and cs<0:
                v=lerp(zz,1483+.036*(zz-1486),smooth(0,-.52,cs))
                col=shade(col,1-.13*smooth(0,-.58,cs))
            if SKULL is ISOL_SKULL:
                # Stay above the iris tile below the mandible.
                v=lerp(1482.,v,smooth(1480,1495,z))
            row.append(mesh.pt((x,y,zz),bone,col,skin_uv(x,v)))
        upper=expression.split_mouth(mesh,row,face,mouth_seam,SKULL is ISOL_SKULL) if expressive and z==1528 else row
        rings.append((degrees+[360],row+[row[0]],upper+[upper[0]]))
    mesh.poly(rings[0][1][:-1],'Portrait',False,False)
    mesh.poly(rings[-1][1][:-1],'Portrait',True,False)
    for (a,_,low),(b,high,_) in zip(rings,rings[1:]):
        i=j=0
        while i<len(low)-1 or j<len(high)-1:
            ia=a[i+1] if i+1<len(a) else 361
            jb=b[j+1] if j+1<len(b) else 361
            loop=[low[i],high[j]]
            if jb<=ia:
                j+=1;loop.append(high[j])
            if ia<=jb:
                i+=1;loop.append(low[i])
            mesh.poly(loop,'Portrait')
    for s in (-1,1):
        if SKULL is ISOL_SKULL:
            isol_ear(mesh,s,field)
        else:
            # Ear with rolled helix and raised tragus.
            mesh.ell((s*70,-.5,1569),(10,15,27),HN,'ca8b74',10,6,'Skin',rot=axisrot(X,-12))
            mesh.ell((s*77,2,1569),(3.5,10,17),HN,'a46358',8,4,'Skin')
            rim=[(s*x,y,z) for x,y,z in [(76,5,1550),(79,-6,1557),(79,-12,1572),
                  (79,-11,1585),(78,-5,1591),(77,4,1591),(76,10,1587),(76,11,1578)]]
            mesh.tube(rim,2.9,HN,'dfa185',5,'Skin',guide=Y)
            mesh.ell((s*78,9,1567),(3.5,4.4,6.2),HN,SKIN,7,4,'Skin')
            if field:mesh.ell((s*78,6,1548),(2.7,2.6,3.2),HN,'d9b380',7,4,'Metal')
        eye(mesh,s,round_lid,expressive)
    if not field:return
    # Earpiece with a recessed indicator and loop.
    # A short, asymmetric bone-conduction boom wired to the field set.
    # Anchor to Head so it clears the mouth during radio dialogue.
    mesh.tube([(-84,8,1566),(-82,19,1558),(-77,32,1548),(-70,47,1538),
               (-61,63,1531),(-48,76,1527),(-37,83,1526)],
              [3.45,2.48,1.56,1.44,1.44,1.56,1.89],HN,'26333a',6,'Tech',guide=Z)
    mesh.tube([(-45,78,1527),(-42,81,1526.6),(-39,82,1526.4)],2.44,HN,'f09742',6,'Metal',guide=Z)
    mesh.tube([(-40,82,1526),(-38,83,1526),(-31,87,1526),(-28,88,1526)],
              [3.7,5.1,5.3,3.6],HN,'1b2832',8,'Tech',guide=Z)
    mesh.tube([(-34,85.4,1526),(-33,86,1526)],5.57,HN,'414e58',8,'Tech',guide=Z)
    mesh.tube([(-82,3,1569),(-87,3,1569),(-88,3,1569)],[(11.4,9.6),(10.3,9.2),(9.5,8.8)],
              HN,'223642',10,'Tech',guide=Z,expo=.72)
    mesh.tube([(-88,3,1569),(-89,3,1569)],7.3,HN,'cf7942',10,'Metal',guide=Z)
    mesh.tube([(-89,3,1569),(-89.8,3,1569)],5.8,HN,'122332',10,'Tech',guide=Z)
    mesh.box((-90,3,1569),(1.3,7,1.85),HN,'52e7cf',0,'Tech')
    mesh.tube([(-81,3,1570),(-81,-7,1585),(-78,-15,1580),(-79,-13,1559),(-75,-10,1542),
               (-65,-15,1511),(-63,-20,1481),(-61,-16,1442),(-46,-19,1409)],2.0,
              lambda p,a,k:wmix('Neck','Head',smooth(1478,1535,p.z)),'24383a',6,'Tech',guide=Y)

def eye(mesh,s,round_lid,expressive):
    # The eye opens to a maximum of just under 9 mm at the centre to
    # match the Blink joint's full travel. The ends are anchored canthi.
    steps=21
    def rim(i):
        return wmix(HN,'FaceLids',smooth(1,.32,abs(2*i/steps-1))) if expressive else HN
    rows=[];under=[];upper=[];upper_line=[];under_line=[];flexes=[]
    for i in range(steps+1):
        t=2*i/steps-1
        x=s*(30.9+(14.05 if SKULL is ISOL_SKULL else 14.32 if round_lid else 14.82)*t)
        if SKULL is ISOL_SKULL:x+=s*.45
        weight=max(.008,1-t*t)**((.58 if round_lid else .68)+.11*t)
        zero=1589.61+t*(.78 if round_lid else 1.46)-.37*t*t-.38*gauss(t,-.86,.16)
        if SKULL is ISOL_SKULL:zero+=.28*t+.14*s+.13*t*t
        bottom=zero-(3.82+.37*t)*weight+.16*gauss(t,-.64,.27)
        if SKULL is ISOL_SKULL:
            # Swept outer canthus, softer inner third, slightly asymmetric aperture.
            bottom+=.39*gauss(t,.24,.47)+.35*gauss(t,-.82,.19)
        top=bottom+8.88*weight
        if SKULL is ISOL_SKULL:
            top-=weight*(.28+.18*s+.24*t+.24*gauss(t,-.84,.19))
        # Shadow under the upper lid and warmth at the inner corner are
        # view-independent. The iris UV remains in world-facing orientation.
        row=[]
        for j in range(7):
            v=j/6;z=lerp(bottom,top,v)
            prominence=(3.48+1.57*sin(v*pi))*weight
            if SKULL is ISOL_SKULL:prominence=(2.26+1.08*sin(v*pi))*weight
            y=face(x,z)+.32+prominence
            shade_eye=1-.32*gauss(v,.99,.18)-.079*gauss(v,.02,.16)
            if SKULL is ISOL_SKULL:shade_eye=1-.395*gauss(v,.968,.21)-.117*gauss(v,.035,.21)
            col=tint('ffffff','b15952',.82*gauss(t,-1,.175)+.58*gauss(t,1,.12))
            col=tint(col,'af5756',gauss(v,.08,.21)*gauss(t,-.86,.125)*.82)
            uv=skin_uv((x-s*PUPIL_X)*EYE_SCALE,EYE_CENTER+(z-PUPIL_Z)*EYE_SCALE)
            bone=HN
            if expressive:
                # Pin corners and the upper rim. A small translation moves
                # the iris and falls off through the white of the eye.
                gaze=smooth(13.5,5.85,abs(x-s*PUPIL_X))*smooth(-.052,.182,v)*smooth(1.052,.818,v)
                bone=wmix(wmix(HN,rim(i),smooth(.55,0,v)),'FaceGaze',gaze)
            row.append(mesh.pt((x,y,z),bone,shade(col,shade_eye),uv))
        rows.append(row)
        # The rounded lower lid merges into the malar surface. A pale
        # waterline separates its rim from the lash roots.
        by=face(x,bottom)+.54+(2.57 if SKULL is ISOL_SKULL else 3.79)*weight
        def skin(z,y,c,bone=HN):
            if expressive and z<bottom+.20:
                bone=wmix(HN,rim(i),smooth(bottom-4.42,bottom-.55,z))
            if SKULL is ISOL_SKULL:
                # Fade end caps into the epicanthus and outer canthus.
                end=smooth(.72,1,abs(t))*smooth(1.1,4.3,min(abs(z-top),abs(z-bottom)))
                y=lerp(y,face(x,z)-.42,end)
                c=tint(c,'ffffff',end)
            k=mesh.pt((x,y,z),bone,c,skin_uv(x,z))
            if SKULL is ISOL_SKULL:
                # Feather the normals into the base skin at the edges. Keep
                # the physical roll of the inner lid and its moving margin.
                margin=min(abs(z-top),abs(z-bottom))
                blend=max(smooth(1.7,4.21,margin),smooth(.66,1,abs(t)))
                dx=face(x+1.55,z)-face(x-1.55,z)
                dz=face(x,z+1.55)-face(x,z-1.55)
                mesh.normal_targets[k]=(V((-dx,3.1,-dz)).normalized(),blend)
            return k
        under_line.append((x,by+.18,bottom-.35))
        # Flexible lid rolls over the globe. The rooted crease travels
        # only a little, preserving the fold as the lash margin descends.
        ty=face(x,top)+.66+(2.69 if SKULL is ISOL_SKULL else 3.92)*weight
        if SKULL is ISOL_SKULL:
            # The lower rim feathers into the cheek instead of ending with
            # an exposed edge. Sample the actual cheek in the outer corners.
            under.append([skin(bottom-6.73,face(x,bottom-6.73)-.29,'ffffff'),
                       skin(bottom-5.1,face(x,bottom-5.1)+.04,'ffffff'),
                       skin(bottom-3.39,face(x,bottom-3.39)+.07+.35*weight,'fffafa'),
                       skin(bottom-1.92,lerp(face(x,bottom-1.92),by,.56),'fff4ed'),
                       skin(bottom-1.03,by+.04,'f2dbce'),
                       skin(bottom-.51,by+.17,'fae2d5'),
                       skin(bottom-.25,by+.12,'fffdf9'),
                       skin(bottom+.17,by-.31,'f5dbd5')])
        else:
            under.append([skin(bottom-4.42,face(x,bottom-4.42)-.23,'ffffff'),
                          skin(bottom-3.2,face(x,bottom-3.2)+.15+.46*weight,'fffafa'),
                          skin(bottom-1.77,lerp(face(x,bottom-1.77),by,.73),'fff6f5'),
                          skin(bottom-.82,by+.18,'ddc0ba'),
                          skin(bottom-.27,by+.13,'fff9f9'),
                          skin(bottom+.18,by-.33,'f4d8d6')])
        upper_line.append((x,ty+.29,top-.18))
        flex=wmix(HN,'Blink',weight);flexes.append(flex)
        if SKULL is ISOL_SKULL:
            # Keep the blink travel, but fold the lid skin back into the
            # orbit before the eyebrow. Avoid a cylindrical roll over the eye.
            upper.append([skin(top-.18,ty-.06,'a16b61',flex),
                       skin(top+.48,ty+.27,'e9cdc1',flex),
                       skin(top+1.08,ty+.17,'fff9f1',wmix(HN,'Blink',weight*.88)),
                       skin(top+1.98,ty-.55*weight,'fef1e8',wmix(HN,'Blink',weight*.62)),
                       skin(top+2.68,face(x,top+2.68)+.18+1.13*weight,'d2aaa0',wmix(HN,'Blink',weight*.28)),
                       skin(top+3.13,face(x,top+3.13)+.15+1.08*weight,'e0c4bb',wmix(HN,'Blink',weight*.18)),
                       skin(top+3.86,face(x,top+3.86)+.22+.98*weight,'fff6ed',wmix(HN,'Blink',weight*.09)),
                       skin(top+5.59,face(x,top+5.59)+.21*weight,'ffffff'),
                       skin(top+8.1,face(x,top+8.1)-.28,'ffffff')])
        else:
            upper.append([skin(top-.19,ty-.08,'8a5951',flex),
                          skin(top+.71,ty+.36,'e7cac2',flex),
                          skin(top+1.36,ty+.21,'fffcf9',wmix(HN,'Blink',weight*.87)),
                          skin(top+2.25,ty-.25*weight,'fff3ef',wmix(HN,'Blink',weight*.57)),
                          skin(top+3.16,face(x,top+3.16)+.18+1.89*weight,'d6b7b1',wmix(HN,'Blink',weight*.22)),
                          skin(top+3.71,face(x,top+3.71)+.16+1.29*weight,'e0bdb2',wmix(HN,'Blink',weight*.14)),
                          skin(top+4.46,face(x,top+4.46)+.30+1.19*weight,'fff6ed',wmix(HN,'Blink',weight*.05)),
                          skin(top+6.37,face(x,top+6.37)+.29*weight,'ffffff'),
                          skin(top+7.2,face(x,top+7.2)-.34,'ffffff')])
    mesh.grid(rows,cyclic=False,flip=s>0,mat='Cornea')
    mesh.grid(under,cyclic=False,flip=s>0,mat='Portrait')
    mesh.grid(upper,cyclic=False,flip=s>0,mat='Portrait')
    mesh.tube(upper_line,[.1+(.28 if SKULL is ISOL_SKULL else .54)*sin(pi*i/steps)**.66+.16*i/steps for i in range(steps+1)],
              lambda p,a,j:flexes[j],'382327',5,'Skin',guide=Y)
    def wetline(p,a,j):
        # The upward-facing rim takes reflected light. The lower half of
        # this same loop marks the lash roots, so it follows a squint.
        mix=smooth(-.08,.145,p.z-under_line[j][2])*smooth(0,5,j)*smooth(21,17,j)
        if SKULL is ISOL_SKULL:return tint('8c524b','ca9480',mix)
        return tint('a76158','f8ceb9',mix)
    mesh.tube(under_line,[.097+(.135 if SKULL is ISOL_SKULL else .221)*sin(pi*i/steps)+.056*i/steps for i in range(steps+1)],
              lambda p,a,j:rim(j),wetline,5,'Skin',guide=Y)
    rng=np.random.default_rng(257+s)
    # Tapered, slightly clustered lash fans curve forwards then upwards.
    # Each moves with its root, avoiding stretching during the blink.
    for i in range(3,steps):
        u=i/steps
        x,y,z=upper_line[i]
        for j in range(3 if SKULL is ISOL_SKULL else 2):
            length=(2.62+3.47*u)*rng.uniform(.73,1.05)
            dx=s*(1.08*u-.24+.16*j)*length
            if SKULL is ISOL_SKULL:
                length*=rng.uniform(.83,1.32);dx+=rng.uniform(-.67,.66)
            points=[(x,y,z),(x+.3*dx,y+.51*length,z-.13),
                    (x+dx,y+.76*length,z+(.17+.15*j)*length)]
            fibre(mesh,points,flexes[i],'352226',X,.18 if SKULL is ISOL_SKULL else .25,.147,False)
        if i>=12 or (SKULL is ISOL_SKULL and i>=6):
            x,y,z=under_line[i]
            mesh.tube([(x,y,z),(x+s*u*1.6,y+1.57,z-(rng.uniform(.86,1.87) if SKULL is ISOL_SKULL else 1.12))],[.13,.025],rim(i),'754943',3,'Skin',caps=False,guide=Z)
    # Brow fibres grow upwards near the nose and sweep toward the temple.
    # The corresponding density field is part of the diffuse face texture.
    hairs=118 if SKULL is ISOL_SKULL else 66
    for i in range(hairs):
        u=(i+rng.uniform(-.3,.3))/hairs
        spread=(2.64-1.82*u)*smooth(1.04,.79,u)
        start=rng.uniform(-1.15,.62)*spread
        delta=rng.uniform(1.21,2.01)*spread*max(.12,.89-1.16*u)
        sweep=(1.71+4.3*smooth(0,.54,u))*rng.uniform(.79,1.16)
        if SKULL is ISOL_SKULL:
            start+=rng.uniform(-.53,.51);delta+=rng.uniform(-.64,.71)
        row=[]
        for phase in (0,.44,1):
            x=13+39*u+sweep*phase
            t=(x-13)/39
            z=1603.6+5.4*sin(pi*t*.9)-3.4*t*t+.57*s
            z+=start+phase*delta+.4*sin(phase*pi)
            row.append((s*x,face(x,z)+.28+.36*sin(pi*phase),z))
        if SKULL is ISOL_SKULL and s==1 and 45.2<row[1][0]<46.9:continue
        bone=expression.brow(row[1][0],row[1][2]) if expressive else HN
        fibre(mesh,row,bone,shade('624735' if SKULL is ISOL_SKULL else '46302c',rng.uniform(.8,1.31)),Z,.14 if SKULL is ISOL_SKULL else .165,.17 if SKULL is ISOL_SKULL else .236,s<0)

def fibre(mesh,path,bone,colour,axis,width,end_width,flip):
    # Five vertices per curved fibre. Keep the width of a cluster at the
    # root while tapering to a single point at the silhouette.
    a,b,c=(V(point) for point in path)
    verts=[mesh.pt(point,bone,colour) for point in
           (a-axis*width,a+axis*width,b+axis*end_width,b-axis*end_width,c)]
    mesh.poly(verts[:4],'Skin',flip)
    mesh.poly((verts[3],verts[2],verts[4]),'Skin',flip)

HAIR_FORM=[(1496,55,73,-54),(1534,66,77,-77),(1573,76,76,-92),
           (1600,79,79,-99),(1632,78,77,-100),(1659,71,68,-94),
           (1684,59,49,-79),(1705,39,24,-58),(1717,17,-2,-31),(1719,2,-14,-18)]
def hairline(a):
    # Swept part, short temple tufts over the ears and undercut at the nape.
    t=abs(((a+pi)%tau)-pi)
    widow=-5.85*gauss(a,-.18,.2)
    edge=.59*sin(17*a)+.43*sin(29*a+.45)+.26*sin(37*a)
    # Keep the edge above the ear nearly level. An abrupt rise in this
    # region would cause adjacent swept sections to cross before the tie.
    base=1641+6*cos(a*2.1)+3.4*sin(4*a)+widow+edge-36*smooth(.36,1.33,t)
    temple=1607.7-9.1*(t-1.16)+.37*edge
    blend=smooth(.93,1.18,t)*(1-smooth(1.65,2.19,t))
    return lerp(base,temple,blend)-73*smooth(1.68,2.78,t)

def hair_point(a,z,offset=0):
    rx,fr,bk=curve(HAIR_FORM,z)
    k=(1-smooth(1702,1719,z))
    shift=-8*smooth(1640,1719,z)
    amt=offset+(.88*sin(9*a+.012*z)+.42*cos(19*a-.04*z))*k
    cs=cos(a)
    y=(fr+bk)*.5+((fr-bk)*.5+amt)*sgnpow(cs,.84 if cs>0 else 1)
    # Draw the nape inwards at the occipital base and clear both helices.
    y+=11.8*smooth(-.29,-1,cs)*smooth(1583,1531,z)
    amt-=2.86*gauss(abs(a),1.58,.23)*smooth(1626,1600,z)
    return V((shift+(rx+amt)*sin(a),y,z+offset*(1-k)))


def painted_fibres(isol=False):
    """A flow-aligned texture reused by both the swept crown and the drape."""
    n,m=(2048,192) if isol else (1024,128)
    u,v=np.meshgrid((np.arange(n)+.5)/n,(np.arange(m)+.5)/m)
    stream=(u+.0052*np.sin(tau*(3*u-.43*v))+.00164*np.sin(tau*(12*u+.58*v))
             +.00075*np.cos(tau*(23*u+.28*v+.05*np.sin(tau*v))))
    rng=np.random.default_rng(39)
    ridges=rng.random(n)
    index=stream*len(ridges)
    k=index.astype(int);f=index-k
    random=ridges[k%len(ridges)]*(1-f)+ridges[(k+1)%len(ridges)]*f
    depth=.798+.115*np.sin(31*tau*stream)+.067*np.sin(79*tau*stream)+.034*np.sin(148*tau*stream)
    depth+=.257*(random-.5)+.021*np.cos(24*v+u)
    depth-=.084*(1-np.clip(v*8,0,1))+.07*np.clip((v-.86)*7,0,1)
    if isol:
        # Curved fine fibres in broad bundles. Each filament varies across
        # the crown so a specular highlight crosses many distinct strands.
        drift=stream+.013*np.sin(tau*(2*u+.26*v))+.00095*np.sin(tau*(9*u-.58*v))
        clump=.094*np.cos(tau*(13*drift+.14*v))+.102*np.cos(tau*29*drift)
        fibre=np.cos(tau*173*drift)*np.sin(tau*57*drift)
        sheen=np.exp(-.5*((v-.39-.05*np.cos(u*27))/.13)**2)
        # Resolving different pitches prevents a repeated comb pattern.
        lane=drift+.0023*np.sin(43*u+5*v)+.00071*np.sin(127*u-7*v)
        silk=np.sin(tau*433*lane)+.59*np.cos(tau*754*lane+9*v)
        depth=np.clip(.66*depth+.15+.83*clump+.34*(random-.5)
                      +.093*fibre+.078*silk+.086*sheen*(1+.45*fibre),.26,1)
    depth[:4,:5]=1
    pix=(np.repeat(np.clip(depth*255,0,255)[...,None],3,axis=-1)).astype('uint8')
    raw=_png(pix)
    img=bpy.data.images.new('Isol swept locks',width=n,height=m,alpha=False)
    img.filepath_raw='//isol_strands.png'
    img.pack(data=raw,data_len=len(raw));img.source='FILE'
    img.colorspace_settings.name='sRGB'
    return img

_C=V((0,-8,1608))
_RAD=V((82,93,101.4))
_TARGET=V((0,-.963,.27)).normalized()

def _outer(v):
    return _C+V((v.x*_RAD.x-3.1*smooth(.50,1,v.z),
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
    wave=(.46*cos(14*a+1.02*t)+.22*sin(21*a-1.77*t)+.13*cos(35*a+.62*t))
    wave*=(.47+.53*sin(pi*t))*(1-smooth(.73,1,t))
    crown=gauss(d.x,-.23,.27)*gauss(d.y,.64,.43)*smooth(0,.35,t)
    part=-1.18*gauss(a,-.17,.064)*(1-smooth(.19,.49,t))
    p=base+d*(wave+part+offset+1.12*crown)
    return p

def isol_ear(mesh,side,stud):
    """Polar sections around the concha, authored in ear-local mm.
    The rim rolls over into a closed back that seats inside the skull.
    Shape reference and dimensions are documented in the art notes.
    """
    # Start high on the helix, travel along the anterior edge, through
    # the lobule, then curl behind the head. Avoid a polar UV seam.
    outline=[(-2,31),(5,29.6),(10.3,25.1),(12.3,18.1),(12,11.4),
             (10.7,5.4),(12.9,-1.8),(12.5,-10.6),(10.5,-17.7),
             (9,-24.6),(5,-29.1),(-.3,-29.2),(-4.2,-25.3),
             (-9.1,-18.4),(-13.7,-8.7),(-15.6,1.2),(-15.7,11.4),
             (-14.6,18.9),(-11.8,25.2),(-7.8,29.3)]
    profile=[(j-1,*pt) for j,pt in enumerate([outline[-1],*outline,*outline[:2]])]
    rim=[curve(profile,len(outline)*j/32) for j in range(32)]
    def point(x,y,z):
        return (side*x,y,1568.5+z+.32*side)
    def plane(y,z):
        return 76.4-.27*y-1.08*gauss(z,-22,7)
    rows=[]
    # Increasing radii first cut the scapha, then raise the helical rim.
    # The lower part of the pinna fades to the softer, rounded lobule.
    sections=[(.09,0),(.23,0),(.36,0),(.46,.2),(.55,.31),(.64,.15),
              (.71,-.71),(.78,-.88),(.83,1.95),(.88,3.71),(.935,3.52),
              (.978,2.46),(1,.84),(.978,-1.01),(.89,-3.38),(.56,-9.3)]
    for k,(radius,rise) in enumerate(sections):
        row=[]
        for lateral,vertical in rim:
            y=lerp(2.4,lateral,radius);z=lerp(-3.8,vertical,radius)
            cartilage=smooth(-25,-9,z)
            front=smooth(6,12,y)*gauss(z,0,10)
            bowl=gauss(y,3.7,5.8)*gauss(z,-5.2,6.9)
            meatus=gauss(y,5.9,2.7)*gauss(z,-6.7,3.65)
            lobe=gauss(z,-22.5,5.9)*gauss(y,3,6.1)
            outer=cartilage*(1-.7*front)
            relief=rise if k>=13 else rise*outer
            x=plane(y,z)+relief
            if k<=12:
                x+=2.92*lobe+2.45*front-1.84*bowl-.61*meatus
                x+=.82*gauss(z,10,8)*gauss(y,-6,6)
            col=tint('cd8c76','eead91',smooth(-.6,3.8,relief)*.84+.11*lobe)
            col=tint(col,'763b37',.38*gauss(radius,.747,.06)*outer+.53*bowl)
            col=tint(col,'361d22',.96*meatus)
            if k>=13:col=shade(col,1-.29*smooth(12,15,k))
            row.append(mesh.pt(point(x,y,z),HN,col))
        rows.append(row)
    mesh.grid(rows,mat='Skin',caps=True,flip=side>0)

    # Forked antihelix and its two crura flank a triangular fossa.
    # Cross-sections along the two branches and the inner helical root
    # taper below the skin, avoiding flat tube ends on the visible side.
    def fold(control,radii,tone):
        path=spline([(plane(y,z)+d,y,z) for y,z,d in control])
        profile=[(i,r) for i,r in enumerate(radii)]
        mesh.tube([point(*p) for p in path],
                  [curve(profile,j/2)[0] for j in range(len(path))],HN,
                  lambda p,a,k:shade(tone,.88+.12*side*sin(a)),6,'Skin',guide=X)
    fold([(4,-16,-1),(-.5,-13,.98),(-4.7,-9,.88),(-6.7,-2,1.1),
          (-6.6,5,1.7),(-6.7,12,1.38),(-5,18,.68),(-3.4,22,-.7)],
         [.67,2.18,2.9,2.7,2.63,2.36,1.77,.31],'e7a48b')
    fold([(-7.1,4.8,.6),(-3,8.8,.72),(1,11,.3),(5.4,11.9,-1.1)],
         [1.68,2.17,1.93,.48],'df9882')
    fold([(10.6,11.7,1.6),(8.6,5.7,1.55),(5.3,2.9,.43),(-1.2,1.7,-1.4)],
         [1.72,2.0,1.89,.41],'e2a089')
    fold([(10.4,1.4,-.03),(9.4,-3,1.64),(9.4,-8,1.72),(10.1,-13,-1)],
         [.81,2.84,2.56,.53],'eda88a')
    if stud:
        mesh.ell(point(77,4.5,-22.7),(2.42,2.55,2.8),HN,'d9b380',10,5,'Metal')


def hair(mesh,on_shift):
    first=len(mesh.verts)
    # The sweep is a single continuous cap. The lower ring folds under so that
    # the scalp does not float above the forehead or expose a gap above the ear.
    count=72
    rows=[]
    for j,t in enumerate([0,.005,.017,.049,.095,.146,.202,.258,.314,.37,
                          .426,.482,.538,.594,.65,.708,.77,.84,.92,1]):
        row=[]
        for k in range(count):
            a=tau*(k/count-.5)
            p=swept(a,t,(-10 if j==0 else -2.55 if j==1 else -.32 if j==2 else 0))
            tone=.96+.089*sin(8*a+.41*t)+.053*cos(17*a-1.3*t)
            tone*=1+.087*cos(21*a-1.8*t)+.064*sin(9*a+1.1*t)
            root=gauss(a,-.17,.068)*(1-smooth(.01,.27,t))
            col=tint('382629','6c493c',root*.61)
            if j<=1:col=tint(col,'9b6450',(.45 if j==0 else .04)+.083*sin(6*k))
            # Fold the atlas along the centreline so both halves share
            # normals at the nape. Keep a gentle drift across the part.
            row.append(mesh.pt(p,HN,shade(col,tone),(.5+a/tau if a<0 else .5-a/tau+.061*sin(a),t)))
        rows.append(row)
    mesh.grid(rows,mat='Hair')
    mesh.poly(rows[-1],'Hair',flip=True)
    # Shallow grooves are shaded in the fibre atlas. Spend the geometric
    # budget on the silhouette at the temples and on the loose fringe.
    for side in (-1,1):
        for j in range(3):
            px=1.74*j
            pts=[(side*(57+px),48-px,1636-4*j),(side*(66+px),37-px,1621-5*j),
                 (side*(71+px),25-px,1602-j*2),(side*(70+px),21-j*3,1581),
                 (side*(67+px),22-j*5,1564-3*j),(side*(66+px),27-j*5,1554-6*j)]
            radius=[(i,r) for i,r in enumerate((2.8,2.3,1.52,.89,.45,.035))]
            mesh.tube(spline(pts),[curve(radius,i/2)[0] for i in range(11)],HN,
                      '2a2024' if j%2==0 else '37292b',4,'Hair',caps=False)

    # Fine, staggered roots break up the edge of the cap. The last
    # sample tucks below the crown, the first below the hairline.
    rng=np.random.default_rng(542)
    for j in range(92):
        a=lerp(-1.31,1.34,(j+rng.uniform(-.44,.44))/91)
        side=1 if a>-.16 else -1
        shift=side*rng.uniform(.014,.121)
        rows=[]
        fall=1.2+4.3*cos(2.25*j)**2
        for t,d,h,width in [(0,-6.55,-fall,.001),(.004,-2.7,-fall*.92,.0019),
                             (.018,.28,-fall*.53,.0031),(.047,.43,0,.0028),
                             (.106,.22,0,.003),(.162,-.56,0,.0004)]:
            row=[]
            centre=a+shift*sin(pi*t/.23)
            for edge in (-1,1):
                u=centre+edge*width
                p=swept(u,t,d)+Z*h
                col=tint('362629','8a5649',.58*smooth(.04,.001,t))
                col=shade(col,.93+.22*sin(7*j+edge))
                row.append(mesh.pt(p,HN,col,(.5+u/tau,t)))
            rows.append(row)
        mesh.grid(rows,False,mat='Hair')
    # Staggered baby hairs at the nape and loose strands over the dome.
    for j in range(34):
        start=tau*(j/34-.5)+.062*sin(j*5.4)
        peak=1.53+2.62*cos(1.43*j)**4
        rows=[]
        for k in range(10):
            u=k/9;arc=sin(pi*u)
            a=start+.049*sin(5*j)*arc
            t=.021+(.77+.18*sin(4*j))*u
            d=-.93+peak*arc**.49
            width=.00042+.00185*arc
            rows.append([mesh.pt(swept(a+edge*width,t,d),HN,'412a28',
                                 (.18+.015*j+edge*.0009,t)) for edge in (-1,1)])
        mesh.grid(rows,False,mat='Hair')
    # A broken fan of fine combed roots softens the hairline at the part.
    # Small raised ribbons use the existing fibre texture in flow direction.
    for j in range(6):
        rows=[]
        for i in range(12):
            u=i/11; arc=sin(pi*u)
            x=-12+8.4*j+(15+1.75*j)*u+3.2*arc
            phi=asin(clamp(x/76,-.96,.96))
            z=hairline(phi)+(u-.41)*14.5-(2.23+.47*j)*arc
            y=face(x,z)+.35+5.24*arc
            width=.041+.213*arc
            rows.append([mesh.pt((x+k*width,y,z-.41*k*width),HN,
                         shade('3b272a',.96+.14*cos(j*4)),(.21+.031*j+.003*k,u)) for k in (-1,1)])
        mesh.grid(rows,False,mat='Hair')
    # Loft each lock along a C1 centreline. The local frame follows the
    # bend, so the lock stays broad at the root and flat against the face.
    locks=[
        [(-8,46,1668),(-19,61,1652),(-34,68,1639),(-50,66,1625),
         (-60,62,1608),(-61,63,1590),(-56,67,1575),(-55,66,1568)],
        [(-26,39,1647),(-44,60,1638),(-56,60,1626),(-65,54,1614),
         (-68,46,1596),(-65,50,1579),(-63,50,1564),(-66,44,1553)],
        [(-5,50,1669),(11,63,1654),(29,68,1644),(47,66,1636),
         (58,61,1623),(64,55,1609),(64,53,1596),(61,55,1588)]]
    profile=[(0,4,2),(1,6.1,2.2),(2,7,2.45),(3,5.2,2.4),
             (4,3.7,1.4),(5,2.3,.82),(6,1,.45),(7,.12,.09)]
    for i,guide in enumerate(locks):
        path=spline(guide,3)
        rows=[];edges=[[] for _ in range(8)]
        for k,p in enumerate(path):
            t=k/(len(path)-1)
            direction=(path[min(k+1,len(path)-1)]-path[max(0,k-1)]).normalized()
            out=V((p.x*.007,1,.04))
            width=direction.cross(out).normalized()
            normal=width.cross(direction)
            a,b=curve(profile,t*7)
            # An open, shallow fan spreads into fine separate tips. Each
            # ribbon samples a narrow slice along the fibre texture flow.
            a*=(.63,.4,.58)[i]*(1-.41*smooth(.55,.98,t))
            b*=.37
            p-=normal*(3.9*(1-smooth(.19,.49,t)))
            row=[]
            for j in range(5):
                u=j*.5-1
                q=p+width*(a*u)+normal*(b*(1-u*u))
                col=shade('422c2d',.87+.13*sin(4*j+1.2*t))
                row.append(mesh.pt(q,HN,col,(.23+i*.14+.021*u,t)))
            rows.append(row)
            for j,strip in enumerate(edges):
                side=(-1.05,-.59,.79,1.2,-.77,.5,-.94,.92)[j]
                u=side*(a+.67*sin(8*t+1.5*j)+(1.18+.72*j)*sin(t*pi*.83))
                q=p+width*u+normal*(b*.82+.61*cos(9*t+j))
                half=.051+(.123+.064*cos(3*j))*sin(pi*t)**.79
                col=tint('543531' if j%3==1 else '382527','9a6551',smooth(.76,1,t)*.45)
                strip.append([mesh.pt(q+width*(step*half),HN,col,(.38+.04*j+step*.002,t))
                              for step in (-1,1)])
        mesh.grid(rows,False,mat='Hair',flip=True)
        for strip in edges:mesh.grid(strip,False,mat='Hair',flip=True)
    loose_hair(mesh,on_shift)
    # Ash-brown base with beige highlights, cooler roots and fine sunlit ends.
    for i in range(first,len(mesh.verts)):
        p=mesh.verts[i]
        c=mesh.vertex_colors[i]
        depth=clamp(.84*c[0]/.22+.08,.53,1.26)
        base=tint('806852','af9176',smooth(1640,1430,p.z))
        mesh.vertex_colors[i]=shade(base,depth)


def loose_hair(mesh,on_shift):
    """Overlapping tapered locks, in millimetres. The root falls under the
    crown. Each outer lock has its own continuous longitudinal coordinates."""
    # A cross section is a shallow arc that opens out over the shoulders.
    # The working coat includes a backpack, the day jacket does not.
    layers=[(0,1695,36,48,36),(1,1652,74,94,81),(2,1618,82,105,92),
            (3,1580,84,112,95),(4,1542,86,113,88),(5,1500,87,117,82),
            (6,1460,91,128,66),(7,1428,98,154,49),(8,1400,103,191,33),
            (9,1360,107,217,33),(10,1311,113,237,32),(11,1260,116,247,27),
            (12,1184,118,247,23)]
    def point(u,t,d):
        z,r,b,arc=curve(layers,t)
        a=u*(1.46-.22*smooth(3.3,1,t)*smooth(.32,1,abs(u)))
        a+=.021*sin(7*u+.58*t)+.027*cos(4*u-.43*t)
        if not on_shift:
            b-=curve([(0,0),(4,0),(5,6),(6,17),(7,42),(8,81),(9,95),(10,104),(11,112),(12,122)],t)[0]
            arc*=1-.42*smooth(5,9,t)
        # Root lines cross the scalp at different heights. The upper arc
        # follows the skull before gravity takes over below the occiput.
        z+=smooth(3,0,t)*(8.4*cos(u*3.7)+3.8*sin(11*u))
        ripple=(1.08*cos(31*u+.62*t)+.48*sin(68*u-.5*t))
        d*=.64+.36*smooth(2,5,t)
        q=arc+ripple+d
        return V(((r+ripple+d)*sin(a)+2.8*sin(.72*t),-b+arc-q*cos(a),z))
    def wt(p):
        # Keep the attachment fixed. Most of the length is held away from
        # the shoulders by the torso, with a light authored follow-through.
        w=wmix('Head','Tail',.31*smooth(1630,1500,p.z))
        return wmix(w,'Chest',smooth(1550,1408,p.z)*.94)
    def vertex(u,t,d,col):
        p=point(u,t,d)
        return mesh.pt(p,wt(p),col,(.5+.4*u,t/12))
    # Inner sheet closes gaps even at maximum separation.
    rows=[]
    for i in range(12):
        row=[]
        for j in range(23):
            u=2*j/22-1
            t=i/11*(10.06-1.56*u*u+.29*cos(8*j))
            row.append(vertex(u,t,-2,shade('322426',.88+.14*cos(7*u))))
        rows.append(row)
    mesh.grid(rows,False,mat='Hair')
    # Each three-vertex section is cambered, and narrows independently.
    rng=np.random.default_rng(8095)
    for j in range(25):
        u=(j+.5)/12.5-1
        end=11.29-1.42*u*u+rng.uniform(-.71,.69)
        rows=[]
        for i in range(13):
            f=i/12;t=f*end
            v=u+.025*sin(5*f+j*4)*smooth(0,.47,f)+.046*cos(j*3.6)*smooth(.61,1,f)
            w=(.075+.005*sin(j*9))*(1-.991*smooth(.64,1,f))
            d=1.6+1.67*cos(j*4.5)+2.2*sin(f*pi)
            col=shade('392b2a',.99+.096*cos(j*1.76)+.045*f)
            rows.append([vertex(v+w*k,t,d-3.28*k*k,shade(col,1-.13*k*k)) for k in (-1,0,1)])
        mesh.grid(rows,False,mat='Hair')
    # Sweep a fan over the junction between the combed crown and the
    # vertical drape. The upper ends sit just inside the scalp, the free
    # ends turn behind the ear and cross the long locks at a shallow angle.
    sweep=[(0,35,16,1627,1687),(.18,10,-12,1614,1681),
           (.38,-9,-39,1606,1666),(.57,-21,-52,1598,1640),
           (.75,-29,-59,1574,1601),(1,-34,-61,1520,1542)]
    for s in (-1,1):
        for j in range(5):
            rows=[]
            for i in range(12):
                f=i/11
                row=[]
                for k in (-1,0,1):
                    layer=(j+.5+.74*k*(1-.95*smooth(.67,1,f)))/5
                    a,b,c,d=curve(sweep,f)
                    y=lerp(a,b,layer)+1.3*sin(f*6+j)*sin(f*pi)
                    z=lerp(c,d,layer)-8*sin(j*3.8)*smooth(.68,1,f)
                    # Match both the direction and the texture phase on
                    # the cap before bending toward the nape. Interpolate
                    # on the ellipsoid so chords cannot cut into the skull.
                    phi=s*(1.303-.89*layer)
                    u=.5+phi/tau if phi<0 else .5-phi/tau+.061*sin(phi)
                    root=swept(phi,f*.79,lerp(-2.7,1.95,smooth(0,.18,f))-.52*k*k)
                    blend=smooth(.148,.608,f)
                    y,z=lerp(root.y,y,blend),lerp(root.z,z,blend)
                    skull=82*sqrt(max(.02,1-((z-1608)/101)**2-((y+8)/93)**2))
                    fall=88*sqrt(max(.02,1-((y+21)/102)**2))
                    x=lerp(skull,fall,smooth(1664,1588,z)*blend)
                    x+=3.42-1.09*k*k-9*smooth(.72,1,f)
                    p=V((lerp(root.x,s*x,smooth(.15,.34,f)),y,z))
                    row.append(mesh.pt(p,wt(p),shade('392b2a',.99+.066*sin(7*layer)),
                                       (u,f*.79)))
                rows.append(row)
            mesh.grid(rows,False,mat='Hair')
    # Temple strands tuck around the ear and trace the neck.
    for s in (-1,1):
        for j in range(4):
            rows=[]
            for i in range(12):
                f=i/11
                x=lerp(65,87,smooth(0,.4,f))-10*smooth(.51,1,f)+j*1.21
                y=lerp(53,18,smooth(0,.52,f))-5*sin(8*f+j*.42)-j*2.36
                z=1636-(134+j*9+(22 if s<0 else 0))*f
                w=(1.72 if j==1 else .46)*(.018+1-smooth(.23,1,f))
                p=V((s*x,y,z))
                rows.append([mesh.pt(p+V((w*k,-s*w*k,0)),HN,'3e2924',
                                    (.1+.043*j+.006*k,f)) for k in (1,-1)])
            mesh.grid(rows,False,mat='Hair')
    # Lone fibres with a free edge, independent of the fuller locks.
    for j in range(29):
        rows=[]
        u=(j+.5)/14.5-1
        end=11.39-1.54*u*u+rng.uniform(-.66,.47)
        for i in range(11):
            f=i/10
            v=u+.038*sin(6*f+2.49*j)
            w=.0011+.002*sin(f*pi)
            rows.append([vertex(v+w*k,end*f,5.3+4.71*sin(f*pi)*cos(j*5),'42302c') for k in (-1,1)])
        mesh.grid(rows,False,mat='Hair')
