"""Isol's bare hands. Units are mm in the character's rest frame."""
from math import sin, radians
from mathutils import Quaternion
from actor_geometry import V, clamp, smooth, shade, tint, gauss, wmix, series, curve
from actor_motion import side, rot, H
from offshift import daypose


def trim(face):
    # The reconstructed fingers are fused together in the source.
    # Cut within the pink cuff. The rolled hem covers the open edge.
    for v in face.verts:
        x,_,z=v.co
        if abs(x)>367 and (abs(x)-157)*.546+(1339-z)*.838>490:
            return True
    return False


def finger_rig(table):
    # Reuse the two existing finger controls and move the distal pivot
    # under the proximal fold. Both wrists keep the original bind frame.
    for s in (-1,1):
        e=side(s)
        knuckle=V((241*s,23,758))
        middle=V((240*s,23,728))
        table['Digits'+e]=(knuckle,middle,'Hand'+e)
        table['Tips'+e]=(middle,V((231*s,23,691)),'Digits'+e)


def performance(table,action,t):
    f=daypose(table,action,t)
    for s in (-1,1):
        e=side(s)
        crossing=1-t if action=='Exit' else t
        grip=1 if action=='Drive' else 0
        if action in ('Enter','Exit'):
            grip=smooth(.28 if s==1 else .55,1,crossing)
        h=f.q['Hand'+e]
        if grip>0:
            # Match the rim normal from build_vehicles.py. The line of
            # knuckles tracks the inclined wheel rather than world up.
            bend=rot(70)@rot(0,-s*6)
            pivot=V((s*201,515,H+340))+rot(70)@V((0,26,-4))
            wrist=pivot-bend@V((0,6,-84))
            h=h.slerp(bend,grip)
            target=f.j['Hand'+e].lerp(wrist,grip)
            pole=f.j['Forearm'+e]-f.j['Arm'+e]
            pole=pole.normalized().lerp(V((s*.40,-.32,-1)),grip)
            f.ik('Arm'+e,'Forearm'+e,'Hand'+e,target,pole,h)
            for joint,a in [('Digits',44),('Tips',102)]:
                name=joint+e
                f.set(name,f.q[name].slerp(rot(70)@rot(0,a*s),grip))
        f.set('Thumb'+e,h@rot(-4*grip,s*(51*grip-2),3*s*grip))
    return f


def hands(mesh,table):
    start=len(mesh.verts)
    fingers=[]
    for s in (-1,1):
        e=side(s)
        hand,digits,tips,thumb,forearm=[name+e for name in ('Hand','Digits','Tips','Thumb','Forearm')]
        def palm_w(z):
            return series(z,[(816,hand),(869,forearm)])
        # Rounded seam and knitted edge of the thumb-side cuff.
        cuff=[(831,240,17,18,25,'9d7372'),(832,240,17,23,32,'c18f94'),
              (835,240,17,25,34,'edcbd0'),(838,240,17,25.5,34.5,'eac5cd'),
              (839,240,17,25,34,'d9a7b2'),(842,240,17,25.3,34.6,'ecc9cd'),
              (853,240,17,28.2,39.1,'e6c3cb'),(860,240,17,28.5,39.9,'e2bdc4'),
              (865,240,17,27.8,39,'deb7c0'),(871,240,17,24,35,'d3aab4')]
        mesh.loft([(z,s*x,y,rx,ry) for z,x,y,rx,ry,c in cuff],24,
                  lambda p,a,k:palm_w(p.z),lambda p,a,k:cuff[k][-1],'Detail')
        skin='dfb2a0'
        profile=[(751,240,22,4,26),(753,241,21,8,32),(759,242,21,10.5,38),
                 (766,243,22,12.6,39.2),(774,244,21,13.8,39.6),(787,243,20,15,38),
                 (801,240,20,16.2,35),(812,239,18,17,32),(824,240,17,17.6,29),
                 (836,240,17,18.3,28),(851,240,17,18.5,28)]
        def palm(p,a,k):
            # The outer knuckles follow the curvature of the rim.
            p.x-=s*smooth(812,750,p.z)*(p.y+3)**2/370
            p.z+=smooth(780,749,p.z)*smooth(15,-17,p.y)*5
            if s*sin(a)>0:
                knots=sum(gauss(p.y,yy,5) for yy in (49,30,11,-7))
                tendons=sum(gauss(p.y,18+(yy-18)*(1-.36*smooth(769,822,p.z)),3.6) for yy in (49,30,11,-7))
                p.x+=s*(knots*gauss(p.z,766,17)*2.45+tendons*gauss(p.z,794,19)*.85)
            return p
        def flesh(p,a,k):
            joints=sum(gauss(p.y,yy,6.4) for yy in (49,30,11,-7))
            c=tint(skin,'bc635d',gauss(p.z,766,12)*(.14+.28*joints))
            return shade(c,1.02+.046*s*sin(a)-.23*smooth(819,835,p.z)-.11*smooth(763,750,p.z))
        mesh.loft([(z,s*x,y,rx,ry,.79) for z,x,y,rx,ry in profile],36,
                  lambda p,a,k:palm_w(p.z),flesh,'Detail',deform=palm)

        def finger_w(z):
            return series(z,[(719,tips),(739,digits),(744,digits),(767,hand)])

        for i,(y,length,radius) in enumerate([(49,69,9.1),(30,73,9.5),(11,67,8.9),(-7,56,8.05)]):
            first=len(mesh.verts)
            # Smooth fingertip pads with distinct proximal and distal creases.
            path=[(0,.86),(.08,1.04),(.19,1),(.34,.91),(.392,.91),(.415,.97),
                  (.445,.93),(.465,.95),(.56,.83),(.64,.8),(.68,.86),(.71,.81),
                  (.78,.79),(.858,.77),(.901,.75),(.954,.65),(.985,.43),(1,.15)]
            pts=[]
            for u,r in path:
                z=770-(length+2)*u+(4 if i==3 else 0)
                x=curve([(0,241.5),(.18,242.05),(.41,245.7),(.50,244.7),(.6,242.6),
                         (.72,240.4),(.83,239.6),(1,234.8)],u)[0]
                x-=(y+3)**2/375*(1-smooth(.21,.82,u))
                pts.append(V((s*x,y+(21-y)*.076*u,z)))
            def pigment(p,a,k):
                u=path[k][0]
                c=tint(skin,'dd9086',.53*gauss(u,.91,.2)+.23*gauss(u,.44,.1))
                return shade(c,.95+.093*s*sin(a)-(.13 if k in (6,11) else 0)-.23*smooth(.21,0,u))
            mesh.tube(pts,[(radius*r*.91,radius*r) for u,r in path],
                      lambda p,a,k:finger_w(pts[k].z),pigment,12,'Detail',expo=.91)
            tip=pts[-1]
            mesh.ell((tip.x+7.72*s,tip.y,tip.z+8.8),(1.48,4.96,6.53),finger_w(tip.z+8.8),'eab8b0',
                     10,5,'Detail',rot=rot(0,s*15))
            fingers.append((s,i,range(first,len(mesh.verts)),length))
        first=len(mesh.verts)
        path=[(237,31,815,11),(232,36,809,14.3),(227,45,799,14.2),
              (224,52,790,11),(222,57,784,10.8),(221,59,779,10.1),
              (220,60,775,10.3),(219,61,770,9.4),(219,61,764,8.8),
              (219,61,759,7.3),(219,61,757,5.5),(219,61,756,2.3)]
        def thumb_w(p,a,k):return wmix(hand,thumb,smooth(812,783,path[k][2]))
        mesh.tube([(x*s,y,z) for x,y,z,r in path],[r for x,y,z,r in path],thumb_w,
                  lambda p,a,k:shade(tint(skin,'c67869',.11+.31*gauss(p.z,772,10)),
                                    1+.08*sin(a)-.052*(k in (5,6))),16,'Detail')
        mesh.ell((220.6*s,69.14,765),(5.86,1.78,7.04),thumb,
                 lambda p,a,k:tint('d7948d','f9dbce',.26+.41*smooth(763,759,p.z)),
                 14,7,'Detail',rot=rot(3,0,-s*15),expo=.84)
        fingers.append((s,4,range(first,len(mesh.verts)),59))
    contact(mesh,start,table)
    mesh.track('bare hands and fitted cuffs')
    return fingers


def contact(mesh, start, table):
    # Invert the actual blended deformation at each contact. Flatten the
    # finger pad only where it reaches the 35 mm leather rim. At runtime
    # both arms move with the wheel, so no per-frame collision work is due.
    f=performance(table,'Drive',0)
    centre=V((0,515,H+340))
    to_wheel=rot(-70)
    for i in range(start,len(mesh.verts)):
        p,w=mesh.verts[i],mesh.weights[i]
        if p.z>824:continue
        if isinstance(w,str):w={w:1}
        driven=V()
        m=f.q[next(iter(w))].to_matrix()*0.
        for joint,weight in w.items():
            q=f.q[joint]
            driven+=weight*(q@(p-table[joint][0])+f.j[joint])
            m+=q.to_matrix()*weight
        local=to_wheel@(driven-centre)
        radial=V((local.x,local.y,0)).normalized()
        delta=local-radial*176
        # Close the thumb pad around the inside edge. Ease the displacement
        # into the metacarpal, keeping the joint and nail on the same arc.
        if any(name.startswith('Thumb') for name in w):
            grip=2.42*smooth(810,782,p.z)*smooth(34,21,delta.length)
            shift=delta.normalized()*grip
            p-=m.inverted()@(to_wheel.inverted()@shift)
            delta-=shift
        if delta.length<19:
            lift=(17.35-delta.length)
            if lift<1.65:lift=(lift+1.65)**2/(4*1.65)
            p+=m.inverted()@(to_wheel.inverted()@(delta.normalized()*lift))


def pressure(actor, mesh, table, fingers):
    """Bake finger-joint corrections in wheel space, then unskin to rest.

    Two shapes per hand let the thumb take the lead as torque changes.
    The palm stays fixed on the leather. All lengths below are in mm.
    """
    frame=performance(table,'Drive',0)
    centre=V((0,515,H+340))
    to_wheel=rot(-70)
    actor.shape_key_add(name='Basis',from_mix=False)
    for s in (-1,1):
        suffix=side(s)[1:]
        keys=[actor.shape_key_add(name=name+suffix,from_mix=False) for name in ('Curl','Roll')]
        for sign,digit,ids,length in fingers:
            if sign!=s:continue
            thumb=digit==4
            for i in ids:
                p,w=mesh.verts[i],mesh.weights[i]
                if isinstance(w,str):w={w:1}
                transform=to_wheel.to_matrix()*0.
                driven=V()
                for joint,weight in w.items():
                    q=frame.q[joint]
                    driven+=(q@(p-table[joint][0])+frame.j[joint])*weight
                    transform+=(to_wheel@q).to_matrix()*weight
                local=to_wheel@(driven-centre)
                u=clamp(((815 if thumb else 770)-p.z)/length)
                radius=V((local.x,local.y,0)).normalized()
                offset=local-radius*176
                # Proximal, middle and distal folds, staggered by phalanx.
                base=smooth(.05,.39,u)
                mid=smooth(.36,.69,u)
                end=smooth(.65,.94,u)
                curl=(base*2.1+mid*5.6+end*3.2)*(1.12,.96,.83,.65,.60)[digit]
                swivel=(base*.61+mid*.39)
                for k,key in enumerate(keys):
                    if thumb:
                        bend=(-2.1 if not k else 5.6)*swivel
                        slide=(-1.6 if not k else 3.45)*swivel
                    else:
                        bend=curl if not k else -.38*curl
                        slide=(.5-digit*.31 if not k else 1.84-digit*.46)*swivel
                    # Rotate around the local leather cross-section. Allow
                    # a little tangential travel without peeling the pads off.
                    axis=V((-radius.y,radius.x,0))
                    roll=Quaternion(axis,radians(bend))
                    dst=radius*176+(roll@offset)
                    dst=rot(0,0,s*slide*.3255)@dst
                    if k==0:
                        radial=V((dst.x,dst.y,0)).normalized()
                        gap=dst-radial*176
                        press=min(max(0,gap.length-17.52),.96*mid)*smooth(32,19,gap.length)
                        dst-=gap.normalized()*press
                    key.data[i].co=(p+transform.inverted()@(dst-local))*.001
