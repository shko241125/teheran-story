"""Isol's original surface pigment. Face-space distances are in mm.
Only the low-frequency component is baked. Reflection and relief use
the live view direction and projected texel footprint in the renderer.
"""
import numpy as np

def ga(x,mu,sigma):
    return np.exp(-.5*((x-mu)/sigma)**2)

def cloud(h,w,pitch,rng):
    # Bicubic easing at cell boundaries avoids visible linear bands.
    q=np.arange(w)/pitch
    p=np.arange(h)[:,None]/pitch
    i=q.astype(int);j=p.astype(int)
    a=q-i;b=p-j
    a=a*a*(3-2*a);b=b*b*(3-2*b)
    g=rng.normal(0,1,(int(p[-1,0])+2,int(q[-1])+2))
    return (1-b)*((1-a)*g[j,i]+a*g[j,i+1])+b*((1-a)*g[j+1,i]+a*g[j+1,i+1])

def finish(c,x,z,rng,sep):
    h,w=x.shape
    xx=np.abs(x)
    def layer(alpha,hue):
        c[:]+=(np.array(hue)-c)*np.clip(alpha,0,1)[...,None]
    # Eumelanin, superficial capillaries, cool areas above the upper lip.
    mask=np.clip((73-xx)/12,0,1)*np.clip((z-1485)/12,0,1)*np.clip((1658-z)/14,0,1)
    cheek=ga(xx,40,19)*ga(z,1563,17)
    flush=cloud(h,w,21,rng)
    group=cloud(h,w,6,rng)
    pits=cloud(h,w,1.8,rng)
    warm=cloud(h,w,46,rng)
    # A softer pigment gradient, tinted under the skin rather than a hard
    # circle of blush. Leave a cleaner bridge and central forehead.
    layer(ga(z,1618,23)*ga(xx,14,24)*.16,[236,192,168])
    layer(ga(xx,6,10)*ga(z,1569,14)*.12,[227,174,151])
    layer(cheek*.30,[222,137,136])
    layer(ga(xx,39,16)*ga(z,1573+.23*(xx-36),6)*.22,[239,156,149])
    # Tapered upper lash shadow and soft rose transition over the socket.
    wing=1591.22+.44*(xx-45)
    layer(ga(xx,44,5.3)*ga(z,wing,1.21)*.5,[98,56,54])
    layer(ga(xx,46,2.93)*ga(z,wing,.48)*.44,[51,31,33])
    layer(ga(xx,38,12)*ga(z,1597,3.2)*.21,[151,79,74])
    layer(ga(xx,10,7)*ga(z,1540,4)*.28,[180,125,110])
    layer(ga(xx,33,14)*ga(z,1581+.012*(xx-34)**2,2.8)*.33,[151,92,88])
    # Smooth occlusion under the upper lid and a diffuse red inner canthus.
    crease=1596.9+.132*(xx-31)-.022*(xx-31)**2
    layer(ga(xx,32,13)*ga(z,crease,.48)*.27,[94,55,48])
    layer(ga(xx,20,3)*ga(z,1586,2.4)*.23,[181,80,74])
    layer(ga(xx,32,18)*ga(z,1601,5.9)*.27,[201,138,110])
    # Contact shadow where the fringe meets the forehead. Feather it
    # into irregular short roots, preserving the asymmetry of the part.
    edge=1647.5-.0054*x*x-5*ga(x,-12,12)+2.7*np.sin(x*.058)
    band=np.clip((z-edge+9+group*.9+flush*1.3)/11,0,1)
    layer(band**1.8*.52,[91,52,44])
    # Keep the sinus under each ala sharply recessed within a broad soft fold.
    n=xx-9.6
    floor=1551.15+.20*n-.027*n*n
    layer(ga(n,0,3.8)*ga(z,floor,.92)*.59,[63,28,26])
    layer(ga(n,0,2.56)*ga(z,floor,.49)*.72,[36,17,16])
    layer(ga(n,-.4,3.1)*ga(z,floor-1.29,.31)*.51,[234,155,130])
    layer(ga(xx,17.55-.096*(z-1554),.72)*ga(z,1553,2.4)*.32,[128,65,54])
    # A few broken oblique lines, not concentric black outlines.
    for i in range(3):
        crease=1581.3-1.25*i+.013*(xx-32)**2+.051*(xx-30)+flush*.21
        alpha=ga(xx,37-3*i,8)*ga(z,crease,.13+.1*i)
        layer(alpha*.19,[122,67,61])
    line=18.4-(z-1549)*.44-.004*(z-1549)**2+warm*.5
    layer(ga(z,1541,7.8)*ga(xx,line,.83)*.07,[132,63,57])
    layer(ga(z,1541,7.8)*ga(xx,line+1.41,1.19)*.13,[246,193,165])
    layer(ga(z,1508,7)*ga(xx,0,17)*.15,[214,150,134])
    # Broken ridge lines between the wet and dry zones of the vermilion.
    d=z-sep
    taper=np.clip(1-(xx/22.45)**2,0,1)**.84
    u=(6.03+1.09*ga(xx,5.93,2.84)-.75*ga(xx,0,2.9))*taper
    l=(8.43+.68*np.cos(x*.23))*taper
    width=np.minimum(u-d,l+d)+group*.13
    lip=np.clip((width+1.4)/2.45,0,1)*np.clip((23-xx)/2,0,1)
    hue=np.clip(.51-d*.18,0,1)
    rgb=[176,75,88]+hue[...,None]*[44,38,34]
    layer(.85*lip,rgb)
    layer(lip*ga(d,0,3.63)*.19,[167,44,64])
    layer(ga(d,u+.74,.49)*taper*.34,[250,184,157])
    veins=x+.39*np.sin(x*1.9)+.088*group+.028*x*d+.26*np.sin(.47*d+x)
    ridges=(.5+.5*np.cos(veins*4.16))**5
    layer(lip*ridges*.21,[104,39,43])
    layer(lip*(1-ridges)*ga(d,-4.7,1.24)*.24,[240,145,138])
    layer(ga(d,-.13,.49+.33*ga(xx,7,3))*np.clip(23-xx,0,1)*.95,[96,37,49])
    layer(ga(xx,21.6,1.26)*ga(d,0,1.47)*.73,[101,45,41])
    # Uncorrelated changes on three scales avoid a repetitive freckle grid.
    c+=mask[...,None]*((1.61*group+1.8*pits)[...,None]*[1.,1.,.99]
       +((flush+warm*.45)*(.56+.68*cheek))[...,None]*[.73,-3.3,-2.77])
    c-=np.maximum(0,-pits-1.1)[...,None]*mask[...,None]*[5.4,5.84,5.8]
    c[:]=c*[.978,.985,1.007]+[1.,3.,4.]

def eye_colour(ex,ez):
    # A shared iris chart with a scalloped collarette, radial stroma fibres
    # and peripheral pigment. Neither the view nor a hard lamp is baked in.
    a=np.arctan2(ez-.46,ex)
    r=np.hypot(ex,ez-.46)
    spokes=a+.013*np.sin(a*19+r*.78)+.007*np.sin(a*33-r)
    fleck=np.sin(spokes*83+r*1.14)+np.sin(spokes*139)+np.cos(spokes*47-r*1.48)
    ring=3.22+.23*np.sin(16*a)+.1*np.cos(37*a)+.049*fleck
    melanin=.5+.15*fleck+.08*np.cos(a*33)+.052*np.sin(a*12+r)
    iris=np.full((*r.shape,3),[40.,26.,25.])
    iris+=(ga(r,4.11,1.15)*(.7-.35*np.sin(a))*melanin)[...,None]*[69,41,20]
    iris+=ga(r,ring,.125)[...,None]*[18,11,6]
    iris+=(np.array([31,23,24])-iris)*np.clip((r-4.82)*1.71,0,1)[...,None]
    iris+=(np.array([15,11,16])-iris)*np.clip((2.49-r)*4,0,1)[...,None]
    eye=np.full(iris.shape,[215.,202.,192.])
    edge=np.clip((abs(ex)-4)/9,0,1)
    eye-=edge[...,None]**1.2*[25,46,41]
    # Conjunctival vessels thin and disappear before the limbus.
    for i in range(6):
        z0=(i-2.7)*1.225+.44*np.sin(i+ex*.74)+.17*np.sin(ex*2.23+i*.3)
        eye-=(ga(ez,z0,.061)*edge**1.17)[...,None]*[6,42,37]
    eye+=(iris-eye)*np.clip((5.97-r)*2.01,0,1)[...,None]
    eye*=1-(ga(ez,4.67,1.82)*.36)[...,None]
    eye+=(ga(r,5.05,.21)*ga(ez,-3.95,1.38))[...,None]*[22,20,18]
    return eye

def chart(seam,eye_scale,eye_center):
    """Fresh dry rose albedo for the new head. Texture axes are the
    physical X/Z tissue chart, with an isolated lower strip for corneas."""
    rng=np.random.default_rng(31607)
    w,h=1024,1536
    x,z=np.meshgrid((np.arange(w)+.5)*200/w-100,(np.arange(h)+.5)*300/h+1415)
    xx=np.abs(x)
    c=np.full((h,w,3),[227.,174.,153.])
    def paint(mask,color):
        c[:]+=(np.array(color)-c)*np.clip(mask,0,1)[...,None]
    def plane(a,b,rx,rz):
        return ga(xx,a,rx)*ga(z,b,rz)
    # The corners turn away gradually. Preserve reflected light under the eyes.
    paint(plane(0,1572,38,63)*.68,[240,193,171])
    paint(plane(63,1562,14,42)*.44,[187,122,103])
    paint(plane(0,1491,29,6)*.42,[168,110,92])
    paint(plane(30,1504,11,12)*.2,[181,124,106])
    paint(plane(17,1533,10,11)*.12,[170,114,102])
    paint(plane(6,1509,14,5.1)*.28,[248,201,178])
    paint(plane(39,1566,14,14)*.33,[239,143,148])
    paint(plane(4,1573,5.4,23)*.31,[253,205,178])
    paint(plane(10,1574,4,14)*.23,[155,97,89])
    paint(plane(6,1552,9,3)*.36,[172,99,83])
    paint(plane(0,1559,6,4)*.17,[240,149,134])
    paint(plane(32,1594,17,9)*.44,[169,96,96])
    paint(plane(40,1597,9,4)*.3,[186,109,109])
    paint(plane(51,1590,12,13)*.2,[131,86,83])
    paint(plane(12,1645,50,8)*.51,[135,80,60])
    paint(plane(48,1620,13,24)*.21,[159,107,89])
    paint(plane(32,1581,11,2.6)*.28,[255,213,190])
    # Low, gently rising brows. Individual fibres are separate geometry.
    u=(xx-13)/39
    line=1604.7+3.7*u-5.55*u**4+.32*np.sign(x)
    fade=np.clip((1.04-u)*5,0,1)*np.clip((u+.05)*6,0,1)
    spread=2.44-1.29*np.clip(u,0,1)
    paint(ga(z,line,spread*1.36)*fade*.58,[83,49,43])
    paint(ga(z,line,spread*.72)*fade*.57,[58,38,32])
    # Cool shadow behind the separate lashes and a single off-centre freckle.
    paint(ga(x,-40,.59)*ga(z,1561,.57)*.69,[102,52,44])
    finish(c,x,z,rng,seam(x,np.cos))
    paint(ga(xx,33,11)*ga(z,1581.8+.008*(xx-33)**2,1.25)*.28,[255,213,191])
    paint(ga(z,seam(x,np.cos),2.95)*ga(xx,0,14)*.31,[196,63,89])
    tile=z[:,0]<1467
    c[tile]=eye_colour(x[tile]/eye_scale,(z[tile]-eye_center)/eye_scale)
    return c
