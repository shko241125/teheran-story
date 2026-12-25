"""In-place motion for the repair team. All cycles are authored here, no mocap.
Two-bone IK uses terrain-space shoe contact and hand targets from the car rig.
"""
from actor_geometry import *
from math import radians as rd

HZ=30
H=932
SIDES=(-1,1)
TIMINGS={'Idle':120,'Walk':30,'Run':20,'Enter':36,'Exit':36,'Drive':60,'Repair':60,'Ride':120,'Settle':30}

def side(s):
    return '.R' if s>0 else '.L'

def rot(x=0,y=0,z=0):
    return Q(Z,rd(z))@Q(Y,rd(y))@Q(X,rd(x))

def rest_skeleton(hero=True,pony=True):
    table={}
    def bone(name,head,tail,parent=None):
        table[name]=(V(head),V(tail),parent)
    bone('Hips',(0,0,H),(0,0,1010))
    bone('Waist',(0,0,1010),(0,0,1176),'Hips')
    bone('Chest',(0,0,1176),(0,0,1415),'Waist')
    bone('Neck',(0,0,1415),(0,8,1508),'Chest')
    bone('Head',(0,8,1508),(0,4,1689),'Neck')
    if pony:
        bone('Tail',(0,-83,1634),(0,-139,1535),'Head')
        if hero:bone('TailTip',(0,-139,1535),(0,-142,1444),'Tail')
    if hero:
        bone('Blink',(0,69,1591),(0,89,1591),'Head')
    for s in SIDES:
        e=side(s)
        bone('Thigh'+e,(s*88,0,H),(s*95,13,506),'Hips')
        bone('Calf'+e,(s*95,13,506),(s*100,-14,91),'Thigh'+e)
        bone('Foot'+e,(s*100,-14,91),(s*100,106,35),'Calf'+e)
        bone('Sole'+e,(s*100,106,35),(s*100,182,31),'Foot'+e)
        bone('Clavicle'+e,(s*27,0,1392),(s*185,0,1393),'Chest')
        bone('Arm'+e,(s*185,0,1393),(s*220,-18,1093),'Clavicle'+e)
        bone('Forearm'+e,(s*220,-18,1093),(s*241,17,842),'Arm'+e)
        bone('Hand'+e,(s*241,17,842),(s*241,23,749),'Forearm'+e)
        if hero:
            bone('Digits'+e,(s*241,23,749),(s*225,24,690),'Hand'+e)
            bone('Tips'+e,(s*225,24,690),(s*203,26,676),'Digits'+e)
    return table

def build_rig(name,table):
    data=bpy.data.armatures.new(name+'_skeleton')
    arm=bpy.data.objects.new(name+'_Rig',data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(head,tail,parent) in table.items():
        b=data.edit_bones.new(key);b.head=head*.001;b.tail=tail*.001
        if parent:
            b.parent=data.edit_bones[parent]
            b.use_connect=(b.parent.tail-b.head).length<.00001
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.show_in_front=True
    arm.data.display_type='STICK'
    for pb in arm.pose.bones:pb.rotation_mode='QUATERNION'
    return arm

def trajectory(phase,run=False):
    """Return ankle progression, lift, foot pitch, toe pitch in mm and degrees."""
    speed=3200 if run else 1440
    lift=.245 if run else .59
    toe=.124 if run else .398
    flat=.038 if run else .09
    initial=7 if run else 15
    plant=278 if run else 268
    pitch=-55 if run else -59
    def contact(t):
        q=plant-t*speed
        if t<flat:
            a=initial*(1-t/flat)**1.55
            r=rd(a)
            return (q+65*cos(r)-91*sin(r),91*cos(r)+65*sin(r),a,a)
        if t<toe:
            return q+65,91,0,0
        a=pitch*((t-toe)/(lift-toe))**1.38
        r=rd(a)
        return (q+185-120*cos(r)-56*sin(r),35+56*cos(r)-120*sin(r)-1.45*sin(2*r),a,0)
    if phase<=lift:return contact(phase)
    vals=[(lift,*contact(lift))]
    if run:
        vals.extend([(.275,-415,222,-68,-14),(.337,-483,369,-89,-54),
                     (.432,-436,552,-113,-108),(.53,-312,580,-110,-110),
                     (.655,-92,477,-82,-82),(.758,116,365,-49,-49),
                     (.855,302,236,-20,-20),(.939,422,151,3,3),
                     (.979,379,113,11,11)])
    else:
        vals.extend([(.619,-409,194,-61,-10),(.644,-389,222,-60,-24),(.705,-285,235,-45,-45),
                     (.786,-68,171,-21,-21),(.86,139,137,0,0),
                     (.927,302,126,13,13),(.965,339,121,18,18)])
    vals.append((1,*contact(0)))
    along,height,pitch,roll=curve(vals,phase)
    # While the ankle leaves the ground, the front of the sole rolls about
    # the metatarsal joint. Include the boot tip in the clearance envelope.
    if roll<0 and phase<(.43 if run else .80):
        p=rd(pitch);r=rd(roll)
        envelope=56*cos(p)-120*sin(p)+35*cos(r)-84*sin(r)
        clearance=11*smooth(lift,lift+.016,phase)
        height=max(height,envelope+clearance)
    return along,height,pitch,roll

class FK:
    def __init__(self,table,root):
        self.table=table; self.q={};self.j={'Hips':V(root)}
    def set(self,name,q):
        if name not in self.table:return
        head,tail,parent=self.table[name]
        if parent:self.j[name]=self.j[parent]+self.q[parent]@(head-self.table[parent][0])
        self.q[name]=q.normalized()
    def anchor(self,name):
        p,_,parent=self.table[name]
        return self.j[parent]+self.q[parent]@(p-self.table[parent][0])
    def ik(self,a,b,c,goal,pole,orientation):
        start=self.anchor(a)
        av=self.table[b][0]-self.table[a][0];bv=self.table[c][0]-self.table[b][0]
        l1,l2=av.length,bv.length
        target=V(goal)-start
        d=clamp(target.length,abs(l1-l2)+1.3,l1+l2-.45)
        axis=target.normalized()
        x=(d*d+l1*l1-l2*l2)/(2*d)
        y=sqrt(max(0,l1*l1-x*x))
        hint=V(pole)
        bend=(hint-axis*axis.dot(hint)).normalized()
        q=axis*x+bend*y
        self.set(a,av.rotation_difference(q))
        self.set(b,bv.rotation_difference(d*axis-q))
        self.set(c,orientation)

def settle(table,t):
    """A reversible sit into the first low seat, sampled from rest.
    The rig remains planted on the aisle floor. At the last sample it
    coincides with the separately instanced passenger in coach space."""
    start=pose(table,'Idle',0);end=pose(table,'Ride',0)
    shift=V((0,-373,-430))
    u=smooth(.032,.972,t)
    weight=sin(pi*u)**2
    def mix(name):
        return start.q[name].slerp(end.q[name],u)
    def move(name):
        return start.j[name].lerp(end.j[name]+shift,u)
    centre=move('Hips')
    centre.y-=32*weight
    centre.z+=21*weight
    f=FK(table,centre)
    for name,deg in [('Hips',14),('Waist',24),('Chest',32),('Neck',27),('Head',20),
                     ('Tail',10),('TailTip',5),('Blink',20)]:
        if name in table:f.set(name,rot(-deg*weight)@mix(name))
    f.blink=smooth(.35,.393,t)*(1-smooth(.393,.456,t))
    for s in SIDES:
        e=side(s)
        foot=mix('Foot'+e)
        f.ik('Thigh'+e,'Calf'+e,'Foot'+e,move('Foot'+e),
             (s*(.032+.011*u),1,.095*u),foot)
        f.set('Sole'+e,foot)
        f.set('Clavicle'+e,f.q['Chest'])
        wrist=move('Hand'+e)
        wrist.y+=175*weight
        wrist.z+=103*weight
        wrist.x+=s*41*weight
        hand=mix('Hand'+e)
        f.ik('Arm'+e,'Forearm'+e,'Hand'+e,wrist,(s*.54,-.6,-1),hand)
        ease=smooth(0,.205,t)
        for name in ('Arm','Forearm','Hand'):
            f.set(name+e,start.q[name+e].slerp(f.q[name+e],ease))
        for name in ('Digits','Tips'):
            if name+e in table:f.set(name+e,mix(name+e))
    return f

def pose(table,action,t):
    if action=='Settle':return settle(table,t)
    ang=t*tau;wave=sin(ang);cycle=cos(ang)
    running=action=='Run'; walk=action=='Walk'
    moving=walk or running
    kit='Digits.R' in table
    boarding=action in ('Enter','Exit')
    crossing=1-t if action=='Exit' else t
    drive=action=='Drive'
    ride=action=='Ride'
    held=action=='Repair'
    mount=smooth(.18,.95,crossing) if boarding else float(drive)
    crouch=sin(pi*crossing)**2 if boarding else 0
    repair=float(held)
    active=float(moving)
    if boarding:ang=wave=0;cycle=1
    sway=0.5*sin(ang)+0.5*sin(2*ang+.5)
    lift=cos(ang*2-.75)
    pelvis_roll=0
    if moving:
        # Body translation and counter-twist are phase locked to heel strike.
        if running:
            # A short compression at midstance, then a longer ballistic arc.
            z=curve([(-.1,878),(0,858),(.1,855),(.2,861),(.3,874),(.4,894),
                     (.5,916),(.6,929),(.7,927),(.8,907),(.9,878),(1,858),(1.1,855)],
                    (t*2)%1.)[0]
        else:
            z=908.5-18.2*cos(2*ang+.02)-2.45*gauss((t*2)%1,.796,.076)
        x=(16 if running else 23)*sin(ang+.19)
        pelvis=V((x,0,z));twist=(13 if running else 6)*cos(ang+.39)
        pelvis_roll=(4 if running else 2.35)*sin(ang+.32)
        hipq=rot(-4 if running else -1,pelvis_roll,twist)
        chestq=rot((-16+lift*2.4) if running else (-4+lift*.82),-pelvis_roll*.91,-twist*.96)
        headq=rot((-5.3+1.1*lift) if running else (-1.8+.42*lift),-.46*pelvis_roll,-twist*.14)
        hairq=rot(1.5*lift-(18 if running else 4), (14 if running else 8)*wave,-twist*.75)
    elif ride:
        # A passenger sits slightly forward of the canted plastic back.
        # Slow motion of the head is independent of the grip of the driver.
        pelvis=V((0,13,H+72))
        hipq=rot(6,-.35*wave,0)
        chestq=rot(5+.72*cycle,.8*wave,1.6*sway)
        headq=rot(-4+3.3*sway,2.2*wave,-9-13*sway+1.3*cycle)
        hairq=rot(1.3+1.74*wave,-2*sway,3*wave)
    elif held:
        pelvis=V((-15+wave*8,-27+cycle*8,898-3*cos(2*ang)))
        hipq=rot(-6,-2,4)
        chestq=rot(-17+2*wave,4+2*cycle,-5-3*wave)
        headq=rot(-13-4*cos(ang+.4),2,-5+7*wave)
        hairq=rot(-7,4,-2)
    else:
        idle=1-mount
        pelvis=V((idle*(12+8*wave)-9*crouch,idle*(-4)-28*crouch,H-(2.5+.58*cycle)*idle-44*crouch))
        hipq=rot(6*mount-4*crouch,-idle*.91+3*crouch,idle*2+30*crouch)
        chestq=rot((-2+.9*wave)*idle+10*mount-30*crouch,idle*((-.86 if kit else -2)-.6*wave)+10*crouch,-3*idle+21*crouch)
        headq=rot((-2+1.5*sin(ang+.37))*idle-2*mount-24*crouch,1*wave+8*crouch,(6.6*sway-2)*idle+19*crouch+1.5*wave*mount)
        hairq=rot(1+1.1*wave,-3+2*wave,0)
    f=FK(table,pelvis)
    f.set('Hips',hipq);f.set('Waist',hipq.slerp(chestq,.49));f.set('Chest',chestq)
    f.set('Neck',chestq.slerp(headq,.52));f.set('Head',headq)
    f.set('Tail',headq@hairq)
    f.set('TailTip',headq@hairq@rot((-11+7*lift) if running else 1.6*wave,6*wave*active,2*wave))
    blink=max(0,1-abs((t-.39) if not moving else 1)*32) if not boarding else 0
    f.set('Blink',headq)
    f.blink=blink
    for s in SIDES:
        e=side(s)
        phase=(t+(.5 if s<0 else 0))%1.0
        toes=0
        leg_pole=(s*.032,1,0)
        if moving:
            along,height,pitch,toes=trajectory(phase,running)
            lateral= (50 if running else 75) + (14 if running else 10)*max(0,-sin(tau*phase+.1))
            ankle=V((s*lateral,along,height))
            footq=rot(pitch,0,-s*(4 if running else 6))
            toq=rot(toes,0,-s*(4 if running else 6))
        else:
            ankle=V((s*(121 if held else 112),s*(95 if held else 23)-14,91))
            footq=rot(0,0,-s*(9 if held else 7))
            if drive or boarding:
                leg=smooth(.08 if s>0 else .41,.72 if s>0 else .968,crossing) if boarding else 1
                ankle=ankle.lerp(V((s*110,598,H-201)),leg)
                ankle.z+=sin(leg*pi)*(135 if s>0 else 103)
                ankle.x-=sin(leg*pi)*(27 if s>0 else 170)
                leg_pole=(s*(.032+.078*leg+.17*crouch),1,.05*leg)
                # Boot soles lean into the footwell.
                footq=footq.slerp(rot(40 if s>0 else 38,0,-s*1.7),leg)
            if ride:
                # Front seats are 502 mm above the gangway. Keep both
                # soles flat, toes slightly outward, at rest.
                ankle=V((s*102,397+22*s,H-411))
                footq=rot(0,0,-s*5.7)
                leg_pole=(s*.043,1,.095)
            toq=footq
        f.ik('Thigh'+e,'Calf'+e,'Foot'+e,ankle,leg_pole,footq)
        f.set('Sole'+e,toq)
        f.set('Clavicle'+e,chestq@rot(-2*active,(-4*crouch-1.6*repair)*s,1.5*s*repair))
        if moving:
            k=cos(tau*phase+(.97 if running else .31))
            if running:
                qa=rot(-13-50*k, -s*(6+4*k), -s*(4-1.2*k))
                qb=rot(67-45*k,-s*(6+5*k),s*(11-2*k))
                qh=rot(69-45*k,-s*(3+2*k),s*14)
            elif kit:
                # Keep both thumbs clear of the raised thigh pouches.
                qa=rot(-4-20*k,-s*(4.1+1.5*k),-s*3)
                qb=rot(9-27*k,-s*3.65,s*1.8)
                qh=rot(10-25*k,-s*1.8,s*3)
            else:
                qa=rot(-4-20*k,-s*(1.7+1.7*k),-s*4)
                qb=rot(9-27*k,-s*1.8,s*3)
                qh=rot(10-25*k,-s*1.0,s*5)
            f.set('Arm'+e,qa);f.set('Forearm'+e,qb);f.set('Hand'+e,qh)
            curl=26 if running else 3
        elif held:
            if s>0:
                wrist=V((88+55*wave,501+17*cos(ang*2),1238-47*cycle+19*sin(ang*3)))
                qh=rot(95+11*wave,-5,6+9*wave)
            else:
                wrist=V((-157+9*wave,471,1156-5*cycle))
                qh=rot(93,9,-8)
            f.ik('Arm'+e,'Forearm'+e,'Hand'+e,wrist,(s*.33,-.11,-1),qh)
            curl=1 if s>0 else 15
        else:
            a=rot(-4.9+1.4*wave,-s*2.8,-s*1.1)
            b=rot(8.5+2.2*wave,s*1.2,s*6.0)
            h=rot(8.2+2.7*wave,s*2.8,s*8)
            if kit:
                a=rot(-6+2*s+1.3*wave,-s*(5.7+.55*s),-s*1)
                b=rot(11+2.7*s+1.85*wave,-s*2.2,s*2.1)
                h=rot(9.8+1.3*s+2.2*wave,-s*1.6,s*3.3)
            f.set('Arm'+e,a);f.set('Forearm'+e,b);f.set('Hand'+e,h)
            if boarding or drive:
                qh=rot(100,0,-s*3)
                grip=V((s*174,520,H+355))
                wrist=grip-qh@V((-s*15,7,-80))
                gripf=smooth(.06 if s>0 else .45,.76 if s>0 else .99,crossing) if boarding else 1
                # The outside hand holds the sill for balance while the inner arm reaches the rim.
                target=f.j['Hand'+e].lerp(wrist,gripf)
                if boarding:
                    target.x+=s*(101 if s>0 else 140)*crouch
                    target.z+=crouch*(25 if s>0 else 180)
                    target.y+=crouch*(55 if s>0 else 102)
                if gripf>0 or crouch>.001:
                    f.ik('Arm'+e,'Forearm'+e,'Hand'+e,target,(s*.40,-.32,-1),h.slerp(qh,gripf))
                    if boarding and crossing<.17:
                        # Ease in the elbow pole so the transition starts on the
                        # exact relaxed pose without a first-frame forearm snap.
                        blend=smooth(0,.17,crossing)
                        for limb,initial in (('Arm',a),('Forearm',b),('Hand',h)):
                            f.set(limb+e,initial.slerp(f.q[limb+e],blend))
                curl=38*gripf
            elif ride:
                # Slightly staggered palms resting above the thighs.
                qh=rot(84+1.17*wave,-s*68,s*7)
                wrist=V((s*115,260+14*s,H+139+1.7*cycle))
                f.ik('Arm'+e,'Forearm'+e,'Hand'+e,wrist,(s*.54,-.6,-1),qh)
                curl=9+1.3*wave
            else:curl=1.5*wave
        f.set('Digits'+e,f.q['Hand'+e]@rot(0,s*curl,0))
        f.set('Tips'+e,f.q['Hand'+e]@rot(0,s*curl*1.9,0))
    return f

def animate(arm,table,clips,performance=pose):
    """Bake local joint quaternions with stable signs and one root translation."""
    anim=arm.animation_data_create()
    inits={name:arm.data.bones[name].matrix_local.to_quaternion() for name in table}
    clips_baked={}
    # Hero locomotion uses 60 Hz contact sampling; the lower-cost crowd uses 30 Hz.
    density=2 if 'Digits.R' in table else 1
    for action in clips:
        act=bpy.data.actions.new(action)
        act.use_fake_user=True
        anim.action=act
        prev={}
        samples=TIMINGS[action]*density
        for frame in range(samples+1):
            t=frame/samples
            f=performance(table,action,t)
            for name,(head,_,parent) in table.items():
                q=f.q[name]
                if parent:q=f.q[parent].inverted()@q
                q=inits[name].inverted()@q@inits[name]
                if name in prev and q.dot(prev[name])<0:q.negate()
                prev[name]=q.copy()
                pb=arm.pose.bones[name]
                pb.rotation_quaternion=q
                pb.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=name)
                if name=='Blink':
                    pb.location=inits[name].inverted()@V((0,.00173*f.blink,-.0090*f.blink))
                    pb.keyframe_insert(data_path='location',frame=frame,group=name)
                if not parent:
                    pb.location=inits[name].inverted()@((f.j[name]-head)*.001)
                    pb.keyframe_insert(data_path='location',frame=frame,group=name)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:kp.interpolation='LINEAR'
        clips_baked[action]=act
        if action in ['Drive','Run','Walk','Repair','Ride']:
            s=performance(table,action,0)
            print('motion',action, {name:tuple(round(i,1) for i in s.j[name]) for name in ('Hips','Head','Calf.R','Foot.R','Hand.R')},flush=True)
    anim.action=clips_baked['Idle']
    bpy.context.scene.frame_start=0
    bpy.context.scene.frame_end=TIMINGS['Idle']*density
    bpy.context.scene.render.fps=HZ*density
    bpy.context.scene.frame_set(0)
    return clips_baked

