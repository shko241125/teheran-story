"""Fit the game's existing animation topology to the four original Isol plates.
Run inside Blender. Plates are packed in a disabled guide collection only in
the authoring file. No network, external model generation or runtime PNGs.
"""
import argparse
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from math import pi, sin, cos, tau
from actor_geometry import Mesh, V, smooth, shade, tint, wmix, gauss, curve, material
import actor_motion as motion
import actor_portrait as portrait
import actor_expression as expression
import complexion
import offshift
import make_actors
from han_portrait import front, mouth_seam
from isol_workwear import textile_texture, textile_uv
from han_form import torso

def plate(root,name):
    leaf='01_body' if name in ('front','back') else '02_face'
    path=root/leaf/(name+'.png')
    if not path.is_file():path=root/('Isol-'+name+'.png')
    img=bpy.data.images.load(str(path))
    w,h=img.size
    if (w,h)!=((1024,1536) if leaf=='01_body' else (1254,1254)):
        raise ValueError('Use the original, uncropped Isol PNGs')
    a=np.empty((h,w,4),np.float32)
    img.pixels.foreach_get(a.ravel())
    img.pack()
    img.filepath_raw='//references/'+path.name
    linear=a[::-1,:,:3]
    return img,255*np.where(linear<.0031308,12.92*linear,1.055*linear**(1/2.4)-.055)

def pigment(photo):
    # Register centres and edges independently. Keep a moving eye, eyelids,
    # and a real split mouth. Do not copy the stationary iris onto the skin.
    base=complexion.chart(mouth_seam,portrait.EYE_SCALE,portrait.EYE_CENTER)
    h,w=base.shape[:2]
    x,z=np.meshgrid((np.arange(w)+.5)*200/w-100,(np.arange(h)+.5)*300/h+1415)
    region=(abs(x)<67)&(z>1495)&(z<1653)
    x=x[region]; z=z[region]
    ax=abs(x)
    def fade(u):
        t=np.clip(u,0,1)
        return t*t*(3-2*t)
    # Near-frontal camera faces +Y, so subject right is image left.
    px=642-x*np.interp(z,[1495,1528,1552,1590,1648],[3.67,3.86,3.84,3.685,3.9])
    py=np.interp(z,[1495,1508,1519,1528,1535,1551,1559,1589.9,1605,1646],
                   [912,854,804,759,726,667,636,496,425,201])
    py+=(mouth_seam(x,np.cos)-1528)*4.1*fade((26-ax)/6)*fade((13-abs(z-1528))/5)
    i=px.astype(int);j=py.astype(int)
    a=(px-i)[:,None];b=(py-j)[:,None]
    sample=(1-b)*((1-a)*photo[j,i]+a*photo[j,i+1])+b*((1-a)*photo[j+1,i]+a*photo[j+1,i+1])
    # Attenuate the soft studio illumination. Preserve local skin variation
    # and true asymmetric pigment. The game's shader supplies highlights.
    sample=(sample-[224,183,161])*.92+[227,172,150]
    sample+=complexion.ga(z,1528,5.4)[:,None]*complexion.ga(ax,0,15)[:,None]*[4,-15,-9]
    width=np.interp(z,[1495,1505,1519,1530,1550,1588,1610,1630,1647],
                     [6,25,40,51,59,64,62,51,25])
    weight=fade((width-ax)/10)*fade((z-1497)/9)*fade((1644-z)/13)
    rim=1590+.115*(ax-31)
    mask=((ax-31)/17.7)**2+((z-rim)/7.55)**2
    weight*=fade((mask-.86)/.83)
    weight*=1-.42*complexion.ga(ax,30,19)*complexion.ga(z,1605,4)
    weight*=1-.39*complexion.ga(ax,9,6)*complexion.ga(z,1551,2)
    base[region]+=(sample-base[region])*(.87*weight[:,None])
    return portrait.chart_image(base)

def fit_head(m,side):
    # Sample only the clean profile from the glabella to the chin. Smooth
    # over five rows and attenuate deviations away from the centre plane.
    skin=side[:,:,0]-side[:,:,2]>15
    def edge(row):
        values=[np.where(line)[0][-1] for line in skin[row-2:row+3]]
        return float(np.median(values))
    bridge=edge(470)
    stations=[(1500,855),(1508,827),(1517,785),(1524,745),(1532,706),
              (1545,668),(1551,646),(1559,606),(1572,556),(1589,478),(1604,416)]
    depth=[(z,min(5,max(-5,74+(edge(y)-bridge)/4.2-front(0,z)))) for z,y in stations]
    print('Profile correction in mm',[(k,round(v,2)) for k,v in depth])
    for p in m.verts:
        x,y,z=p
        # Broader mandibular angle and submental transition. The socket
        # and eyelid volumes move together. Preserve the mouth opening.
        p.x*=1+.083*gauss(z,1524,18)*smooth(12,42,abs(x))+.119*gauss(z,1472,23)
        p.y+=.48*curve(depth,z)[0]*gauss(x,0,24-10*smooth(1538,1555,z))*smooth(37,61,y)*smooth(1494,1506,z)*smooth(1610,1599,z)
        p.z-=2.4*gauss(z,1502,12)*smooth(13,64,y)
        p.y+=1.5*gauss(abs(x),41,14)*gauss(z,1565,16)*smooth(0,40,y)

def ponytail(m,first):
    # From the back and profile image the band sits below the ear line.
    for i in range(first,len(m.verts)):
        tone=m.vertex_colors[i][0]
        m.vertex_colors[i]=shade('805e4b',.73+1.62*tone)
    m.ell((0,-85,1568),(23,23,24),'Head','624538',24,12,'Hair')
    for k in range(3):
        m.tube([(0,-96-3*k,1566-2*k),(0,-99-3*k,1564-2*k)],
               [(19.5,19),(19.5,19)],'Head','493028' if k!=1 else '301f1a',28,'Weave',False)
    # Complete core, then independent curved strips and finer flyaways.
    profile=[(0,1576,92,16),(1,1555,111,17),(2,1516,124,27),(3,1464,132,32),
             (4,1400,136,34),(5,1333,140,31),(6,1280,140,25),(7,1230,134,12),(8,1209,130,2)]
    def strand(a,t,d,col,u):
        z,y,r=curve(profile,t)
        x=3.5*sin(t*.67)
        r+=d*smooth(.24,2,t)
        p=V((x+r*sin(a),-y-r*.82*cos(a),z))
        wt=wmix('Head','Tail',.35*smooth(1565,1480,z))
        wt=wmix(wt,'Chest',.91*smooth(1510,1390,z))
        return m.pt(p,wt,col,(u,t/8))
    # Outward-facing quads, running from the band to the tapered tips.
    core=[[strand(k*tau/22,i*.4,-1.2,'553a30',k/22) for k in range(22)] for i in range(21)]
    m.grid(core,True,True,mat='Hair')
    rng=np.random.default_rng(1335)
    for k in range(75):
        fly=k>=40
        a=k*tau/(35 if fly else 40)
        end=rng.uniform(6.51,7.98)
        tone=rng.uniform(.79,1.19)
        rows=[]
        for i in range(20):
            f=i/19;t=end*f
            c=a+.17*sin(3.4*f+k*.52)+.29*f*f
            width=(.007 if fly else .126)*(1-.97*smooth(.72,1,f))
            height=(7 if fly else 2.7)*sin(pi*f)**.8+.91*sin(k*2.88)
            col=shade(tint('644536','94735a',f),tone)
            rows.append([strand(c+e*width,t,height-1.52*e*e,col,.12+k*.01+e*width*.16)
                         for e in ((-1,1) if fly else (-1,0,1))])
        m.grid(rows,False,mat='Hair')

def fit_body(m,first,pair):
    # Average widths from the two plates. Ignore the separated arms,
    # filter the background and fit to the fixed height of the game rig.
    def half(img,y):
        r,g,b=img[y,345:675].T
        mask=((r-g>12)|(r<160))
        ids=np.where(mask)[0]
        if y<670:
            cuts=np.split(ids,np.where(np.diff(ids)>6)[0]+1)
            ids=max(cuts,key=len)
        return (ids[-1]-ids[0]+1)*.5*1708/(1475-42)
    measures=[(970,712),(1030,630),(1080,594),(1110,555),(1150,525),(1200,486),(1240,445)]
    ratios=[(z,np.clip(np.mean([half(img,row) for img in pair])/torso(z)[0],.91,1.13)) for z,row in measures]
    print('Jacket section ratios',[(z,round(float(v),3)) for z,v in ratios])
    for i in range(first,len(m.verts)):
        p=m.verts[i]
        ax=abs(p.x)
        blend=smooth(879,980,p.z)*smooth(1364,1264,p.z)*smooth(187,155,ax)
        p.x*=1+blend*(curve(ratios,p.z)[0]-1)*.78
        p.y*=1-.036*gauss(p.z,1160,104)*blend
        col=m.vertex_colors[i]
        if col[0]-col[1]>.11 and col[2]>col[1] and p.z>790:
            m.vertex_colors[i]=tint(col,'edd1d3',.34)


def guides(images):
    # Orthographic plates for the next artist. The face and body images
    # use different lenses and scales. These are never exported to glTF.
    collection=bpy.data.collections.new('Reference plates')
    bpy.context.scene.collection.children.link(collection)
    for name,image in images.items():
        face=name in ('portrait','profile-check')
        side=name=='profile-check'
        yaw=pi/2 if side else (0 if name=='back' else pi)
        span=.298 if face else 1.708*1536/1433
        height=(1.59+(478 if side else 496)/1254*span-span*.5) if face else 1.708*707/1433
        guide=bpy.data.objects.new(name,None)
        collection.objects.link(guide)
        guide.empty_display_type='IMAGE'
        guide.data=image
        guide.empty_display_size=span
        guide.rotation_euler=(pi/2,0,yaw)
        guide.location=(-.22,0,height) if side else (0,.28 if name=='back' else -.28,height)
        guide.color[3]=.52
        guide.use_empty_image_alpha=True
        guide.empty_image_depth='BACK'
        guide.show_empty_image_perspective=False
        guide.show_empty_image_only_axis_aligned=True
        guide.empty_image_side='FRONT'
        guide.hide_select=True
    collection.hide_render=True
    collection.hide_viewport=True


def author_view():
    # Start on a full figure looking along -Y. The saved plates remain
    # available from aligned orthographic views, outside the glTF export.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':continue
            space=area.spaces.active
            rv=space.region_3d
            rv.view_location=(0,0,.856)
            rv.view_distance=2.91
            rv.view_rotation=V((0,-1,0)).to_track_quat('-Z','Y')
            rv.view_perspective='ORTHO'
            space.overlay.show_bones=False
            space.overlay.show_floor=False
            space.overlay.show_cursor=False
            space.overlay.show_outline_selected=False
            if screen.name.startswith('Layout'):space.shading.type='MATERIAL'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plates',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    out=args.output.resolve()
    out.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    imgs={};pixels={}
    for key in ('front','back','portrait','profile-check'):
        imgs[key],pixels[key]=plate(args.plates,key)
    table=motion.rest_skeleton(True,True)
    offshift.thumb_rig(table,True)
    rig=motion.build_rig('isol-fit',expression.rig(table))
    mats={'Weave':material('Isol_Weave',.81,color_tex=textile_texture(),repeat=True),
          'Tech':material('Isol_Tech',.42),'Skin':material('Isol_Skin',.63),
          'Metal':material('Isol_Alloy',.3,.62),
          'Hair':material('Isol_Hair',.55,color_tex=portrait.painted_fibres(isol=True)),
          **portrait.portrait_materials('Isol',image=pigment(pixels['portrait']))}
    subject=Mesh('Isol')
    portrait.isol_head(subject,False,tie=ponytail)
    fit_head(subject,pixels['profile-check'])
    split=len(subject.verts)
    offshift.dress_day(subject,jersey=True)
    fit_body(subject,split,(pixels['front'],pixels['back']))
    textile_uv([subject])
    actor=subject.realise(rig,mats)
    for title,ids in [('Fitting.Head',range(split)),('Fitting.Body',range(split,len(subject.verts)))]:
        group=actor.vertex_groups.new(name=title)
        group.add(list(ids),1,'REPLACE')
    motion.animate(rig,table,motion.TIMINGS,offshift.daypose)
    make_actors.export('isol-fit',out)
    guides(imgs)
    author_view()
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.view_layer.objects.active=actor
    actor.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'isol-fit.blend'),compress=True)

if __name__=='__main__':main()
