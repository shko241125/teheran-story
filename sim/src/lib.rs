//! Fixed 60 Hz chassis simulation for the web client. Positions are metres in
//! the local map frame. Y up, the nose of every model is local -Z.
//! One input call, one persistent contiguous snapshot. No JS callbacks per wheel.
use rapier3d::control::{DynamicRayCastVehicleController as Vehicle, WheelTuning};
use rapier3d::prelude::*;
use std::cell::RefCell;

const DT: f32 = 1.0 / 60.0;
const REST: f32 = 0.205;
const STIFF: f32 = 40.0;
const LOADED: f32 = REST - 9.81 / (4.0 * STIFF);
const STATE_LEN: usize = 32;
#[derive(Clone, Copy)]
struct Car {
    mass: f32,
    width: f32,
    length: f32,
    mount: f32,
    track: f32,
    r: f32,
    front: f32,
    rear: f32,
    accel: f32,
    limit: f32,
    brake: f32,
    steering: f32,
}
const CARS: [Car; 3] = [
    Car {
        mass: 1570.,
        width: 1.77,
        length: 4.08,
        mount: 0.54,
        track: 0.753,
        r: 0.325,
        front: -1.22,
        rear: 1.34,
        accel: 4.9,
        limit: 40.,
        brake: 9.4,
        steering: 0.63,
    },
    Car {
        mass: 1665.,
        width: 1.88,
        length: 4.78,
        mount: 0.54,
        track: 0.8,
        r: 0.35,
        front: -1.45,
        rear: 1.43,
        accel: 6.3,
        limit: 49.,
        brake: 10.0,
        steering: 0.625,
    },
    Car {
        mass: 2130.,
        width: 1.95,
        length: 5.05,
        mount: 0.62,
        track: 0.83,
        r: 0.36,
        front: -1.595,
        rear: 1.525,
        accel: 3.45,
        limit: 32.,
        brake: 8.3,
        steering: 0.585,
    },
];
// Uploaded wheel centres and body envelopes in metres. Indices 0..2
// retain the story tuning. Mass, brake and torque are gameplay tuning.
fn test_chassis(kind: usize) -> Car {
    match kind {
        3 => Car {
            track: 0.765,
            front: -1.275,
            rear: 1.275,
            ..CARS[0]
        },
        4 => Car {
            length: 4.58,
            track: 0.8175,
            r: 0.352,
            front: -1.31,
            rear: 1.31,
            ..CARS[1]
        },
        5 => Car {
            length: 5.25,
            track: 0.8475,
            r: 0.352,
            front: -1.575,
            rear: 1.575,
            ..CARS[2]
        },
        6..=8 => Car {
            width: 1.82,
            length: 4.88,
            track: 0.8025,
            rear: 1.45,
            accel: [4.4, 4.1, 5.7][kind - 6],
            ..CARS[1]
        },
        9 => Car {
            mass: 1940.,
            width: 1.91,
            length: 4.76,
            r: 0.368,
            track: 0.805,
            front: -1.375,
            rear: 1.375,
            accel: 4.8,
            ..CARS[1]
        },
        10 => Car {
            mass: 2850.,
            width: 1.91,
            length: 5.22,
            r: 0.345,
            track: 0.75,
            front: -1.375,
            rear: 1.375,
            accel: 2.95,
            ..CARS[2]
        },
        11 => Car {
            mass: 10500.,
            width: 2.5,
            length: 11.58,
            mount: 0.8,
            track: 1.07,
            r: 0.485,
            front: -3.,
            rear: 3.,
            accel: 2.1,
            limit: 23.,
            brake: 6.2,
            steering: 0.72,
        },
        // Narrow paired suspension rays provide balance at a walking pace.
        12 => Car {
            mass: 230.,
            width: 0.76,
            length: 1.98,
            mount: 0.37,
            track: 0.26,
            r: 0.245,
            front: -0.655,
            rear: 0.655,
            accel: 3.8,
            limit: 21.,
            brake: 7.,
            steering: 0.40,
        },
        _ => CARS[kind.min(2)],
    }
}
struct Sim {
    world: PhysicsWorld,
    controller: Vehicle,
    config: Car,
    snapshot: [f32; STATE_LEN],
    steer: f32,
    pedal: f32,
    reversed: bool,
    stopped: f32,
    load: f32,
    road: ColliderHandle,
}
impl Sim {
    fn new() -> Self {
        let mut world = PhysicsWorld::new();
        world.integration_parameters.dt = DT;
        world.integration_parameters.max_ccd_substeps = 2;
        world.gravity = Vector::new(0., -9.81, 0.);
        Self {
            world,
            controller: Vehicle::new(RigidBodyHandle::invalid()),
            config: CARS[0],
            snapshot: [0.; STATE_LEN],
            steer: 0.,
            pedal: 0.,
            reversed: false,
            stopped: 0.,
            load: 0.,
            road: ColliderHandle::invalid(),
        }
    }
    fn ground(&mut self, heights: &[f32], nx: usize, nz: usize, x: f32, z: f32, step: f32) {
        let mut vertices = Vec::with_capacity(nx * nz);
        let mut indices = Vec::with_capacity(nx * nz * 2);
        for j in 0..nz {
            for i in 0..nx {
                let k = (j * nx + i) as u32;
                vertices.push(Vector::new(
                    x + i as f32 * step,
                    heights[k as usize],
                    z + j as f32 * step,
                ));
                if j + 1 < nz && i + 1 < nx {
                    let next = k + nx as u32;
                    indices.push([k, next, k + 1]);
                    indices.push([k + 1, next, next + 1]);
                }
            }
        }
        let ground = ColliderBuilder::trimesh(vertices, indices)
            .unwrap()
            .friction(0.65);
        self.road = self.world.insert_collider(ground, None);
    }
    fn walls(&mut self, walls: &[f32]) {
        if walls.is_empty() {
            return;
        }
        // A single static BVH for all retaining walls, buildings, street
        // furniture and the boundary. Wall normals face out from the footprint.
        let mut vertices = Vec::with_capacity(walls.len() * 4 / 6);
        let mut indices = Vec::with_capacity(walls.len() * 2 / 6);
        for wall in walls.chunks_exact(6) {
            let x = wall[0];
            let z = wall[1];
            let u = wall[2];
            let v = wall[3];
            let lo = wall[4];
            let hi = wall[5];
            let k = vertices.len() as u32;
            vertices.extend([
                Vector::new(x, lo, z),
                Vector::new(u, lo, v),
                Vector::new(x, hi, z),
                Vector::new(u, hi, v),
            ]);
            indices.extend([[k, k + 2, k + 1], [k + 1, k + 2, k + 3]]);
        }
        self.world.insert_collider(
            ColliderBuilder::trimesh(vertices, indices)
                .unwrap()
                .friction(0.22)
                .restitution(0.12),
            None,
        );
    }
    fn place(
        &mut self,
        kind: usize,
        x: f32,
        y: f32,
        z: f32,
        yaw: f32,
        pitch: f32,
        roll: f32,
        speed: f32,
    ) {
        if self.world.bodies.contains(self.controller.chassis) {
            self.world.remove_body(self.controller.chassis);
        }
        let c = test_chassis(kind);
        self.config = c;
        self.steer = 0.;
        self.pedal = 0.;
        self.reversed = speed < -0.1;
        self.stopped = 0.;
        self.load = 0.;
        let rotation = Rotation::from_rotation_y(yaw)
            * Rotation::from_rotation_x(pitch)
            * Rotation::from_rotation_z(roll);
        let at = Vector::new(x, y, z) + rotation * Vector::Y * c.mount;
        let body = RigidBodyBuilder::dynamic()
            .pose(Pose::from_parts(at, rotation))
            .linvel(rotation * Vector::NEG_Z * speed)
            .linear_damping(0.006)
            .angular_damping(0.55)
            .ccd_enabled(true)
            .can_sleep(false);
        let col = ColliderBuilder::round_cuboid(
            c.width * 0.5 - 0.118,
            c.mount - 0.206,
            c.length * 0.5 - 0.135,
            0.095,
        )
        .mass(c.mass)
        .friction(0.24)
        .restitution(0.1);
        let (handle, _) = self.world.insert(body, col);
        let mut vehicle = Vehicle::new(handle);
        vehicle.index_up_axis = 1;
        vehicle.index_forward_axis = 2;
        let tune = WheelTuning {
            suspension_stiffness: STIFF,
            suspension_compression: 4.9,
            suspension_damping: 5.8,
            max_suspension_travel: 0.17,
            side_friction_stiffness: 1.0,
            friction_slip: 1.21,
            max_suspension_force: c.mass * 8.7,
        };
        for wheel_z in [c.front, c.rear] {
            for sx in [-c.track, c.track] {
                vehicle.add_wheel(
                    Vector::new(sx, c.r + LOADED - c.mount, wheel_z),
                    Vector::NEG_Y,
                    Vector::X,
                    REST,
                    c.r,
                    &tune,
                );
            }
        }
        self.controller = vehicle;
        self.world.detect_collisions(&(), &());
        self.write_state(0., false);
    }
    fn step(
        &mut self,
        throttle: f32,
        turn: f32,
        brakes: f32,
        handbrake: bool,
        grip: f32,
        boost: f32,
        assist: f32,
    ) {
        let h = self.controller.chassis;
        let c = self.config;
        let body = &mut self.world.bodies[h];
        let q = *body.rotation();
        let vel = body.linvel();
        let fwd = q * Vector::NEG_Z;
        let v = vel.dot(fwd);
        let speed = v.abs();
        let lateral = vel.dot(q * Vector::X);
        let surface = grip.clamp(0.4, 1.1);
        // S and down operate the service brake first. Require a short stop
        // before engaging reverse. Switching back to Drive is immediate.
        let mut brake = brakes.clamp(0., 1.);
        let mut gas = throttle.clamp(-1., 1.);
        if speed < 0.42 {
            self.stopped += DT;
            if gas > 0. {
                self.reversed = false;
            }
            if gas < 0. && self.stopped > 0.24 {
                self.reversed = true;
            }
        } else {
            self.stopped = 0.;
        }
        if gas * v < -0.36 || (gas < 0. && !self.reversed) || (gas > 0. && self.reversed) {
            brake = brake.max(gas.abs());
            gas = 0.;
        }
        if brake > 0.02 {
            gas = 0.;
            self.pedal = 0.;
        }
        self.pedal += (gas - self.pedal)
            * if gas.abs() < self.pedal.abs() {
                0.36
            } else {
                0.145
            };
        // A quick steering rack for alleys. At speed we fade toward a
        // controlled slip angle. Steering angle is positive for a left turn.
        let mut target = turn.clamp(-1., 1.);
        let returning = self.steer * target < 0. || target.abs() < self.steer.abs();
        let rate = if returning {
            7.8
        } else {
            4.05 - 1.6 * (speed / 26.).min(1.)
        };
        self.steer += (target - self.steer).clamp(-rate * DT, rate * DT);
        let ratio = 1. / (1.0 + 0.0115 * speed * speed);
        target = -self.steer * c.steering * (ratio * 0.955 + 0.045);
        if handbrake {
            target *= 1. + 0.52 * (speed / 10.).min(1.)
        }
        let force = if self.pedal >= 0. {
            let top = c.limit + boost * 5.;
            self.pedal
                * (c.accel + boost * 1.65)
                * (1.0 - (v / top).max(0.).powi(2)).clamp(-0.22, 1.0)
        } else {
            self.pedal * 3.05 * (1.0 - (v / 9.4).powi(2)).clamp(-0.2, 1.0)
        };
        let idle = gas.abs() < 0.02 && brake < 0.02;
        let coasting = if idle { 0.56 + speed * 0.019 } else { 0. };
        let auto_hold = if idle && speed < 0.62 { 4.0 } else { 0. };
        let drag = brake * c.brake + coasting + auto_hold;
        for (i, w) in self.controller.wheels_mut().iter_mut().enumerate() {
            let rear = i >= 2;
            let sliding = rear && handbrake;
            let outside = if i % 2 == 0 { -1.0 } else { 1.0 };
            w.steering = if rear {
                0.
            } else {
                target * (1.0 - outside * target * 0.24)
            };
            w.engine_force = if !sliding && self.pedal.abs() > 0.018 && !idle {
                c.mass * force * 0.25
            } else {
                0.
            };
            w.brake = c.mass
                * DT
                * (if sliding {
                    4.5
                } else {
                    drag * if rear { 0.19 } else { 0.31 }
                });
            w.friction_slip = surface
                * if sliding {
                    0.45
                } else if rear {
                    1.28
                } else {
                    1.19
                };
            w.side_friction_stiffness = if sliding {
                0.24
            } else if rear {
                1.1
            } else {
                1.04
            };
        }
        // Small, speed-dependent damping to keep a held input intelligible
        // on glass. There is no scripted trajectory or lane teleport.
        let body = &mut self.world.bodies[h];
        let mut omega = body.angvel();
        if speed > 2. && !handbrake {
            let stab = (0.013 + 0.018 * assist) * (speed / 11.).min(1.);
            omega.y *= 1.0 - stab;
            if self.steer.abs() < 0.035 && lateral.abs() > 0.15 {
                omega.y -= lateral * 0.002 * v.signum();
            }
        }
        omega.y = omega.y.clamp(-1.92, 1.92);
        body.set_angvel(omega, true);
        let road = self.road;
        let only_ground = |id: ColliderHandle, _: &Collider| id == road;
        let query = self.world.broad_phase.as_query_pipeline_mut(
            self.world.narrow_phase.query_dispatcher(),
            &mut self.world.bodies,
            &mut self.world.colliders,
            QueryFilter::default().predicate(&only_ground),
        );
        self.controller.update_vehicle(DT, query);
        self.world.step();
        let body = &mut self.world.bodies[h];
        let d = body.linvel() - vel;
        let impact = d.with_y(0.).length();
        let mut new_vel = body.linvel();
        // Parking pawl, gentle slopes and low-speed direction changes.
        if (brake > 0.18 || idle || handbrake) && new_vel.length_squared() < 0.19 && speed < 0.45 {
            new_vel.x = 0.;
            new_vel.z = 0.;
            body.set_linvel(new_vel, false);
            let mut spin = body.angvel();
            spin.y = 0.;
            body.set_angvel(spin, false);
        }
        if new_vel.y.abs() > 5.5 {
            new_vel.y = new_vel.y.clamp(-5.5, 5.5);
            body.set_linvel(new_vel, false);
        }
        self.load += (self.pedal.abs() - self.load) * 0.11;
        self.write_state(impact, brake > 0.12 || handbrake);
    }
    fn write_state(&mut self, hit: f32, braking: bool) {
        let body = &self.world.bodies[self.controller.chassis];
        let q = *body.rotation();
        let p = body.translation() - q * Vector::Y * self.config.mount;
        let nose = q * Vector::NEG_Z;
        let vel = body.linvel();
        let mut values = [0.; STATE_LEN];
        values[..16].copy_from_slice(&[
            p.x,
            p.y,
            p.z,
            q.x,
            q.y,
            q.z,
            q.w,
            (-nose.x).atan2(-nose.z),
            vel.x,
            vel.y,
            vel.z,
            vel.dot(nose),
            vel.dot(q * Vector::X),
            self.steer,
            hit,
            self.load,
        ]);
        for (i, w) in self.controller.wheels().iter().enumerate() {
            values[16 + i] = -w.rotation;
            values[20 + i] = if w.raycast_info().is_in_contact {
                LOADED - w.raycast_info().suspension_length
            } else {
                0.
            };
            if w.raycast_info().is_in_contact {
                values[24] += 1.0;
            }
        }
        values[25] = self.controller.wheels()[0].steering;
        values[26] = self.controller.wheels()[1].steering;
        values[27] = if braking { 1. } else { 0. };
        values[28] = if self.reversed { -1. } else { 1. };
        values[29] = body.angvel().y;
        values[30] = (q * Vector::Y).y;
        values[31] = DT;
        self.snapshot = values;
    }
}
thread_local! {
    static WORLD:RefCell<Sim>=RefCell::new(Sim::new());
    static DATA:RefCell<Vec<f32>>=const{RefCell::new(Vec::new())};
}
#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut f32 {
    DATA.with_borrow_mut(|d| {
        d.resize(n, 0.);
        d.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn ground(nx: usize, nz: usize, x: f32, z: f32, step: f32) {
    WORLD.with_borrow_mut(|s| DATA.with_borrow(|d| s.ground(d, nx, nz, x, z, step)))
}
#[no_mangle]
pub extern "C" fn scenery() {
    WORLD.with_borrow_mut(|s| DATA.with_borrow(|d| s.walls(d)))
}
#[no_mangle]
pub extern "C" fn place(
    kind: usize,
    x: f32,
    y: f32,
    z: f32,
    yaw: f32,
    pitch: f32,
    roll: f32,
    speed: f32,
) -> *const f32 {
    WORLD.with_borrow_mut(|s| {
        s.place(kind, x, y, z, yaw, pitch, roll, speed);
        s.snapshot.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn drive(
    throttle: f32,
    steer: f32,
    brake: f32,
    handbrake: u32,
    grip: f32,
    boost: f32,
    assist: f32,
) -> *const f32 {
    WORLD.with_borrow_mut(|s| {
        s.step(throttle, steer, brake, handbrake != 0, grip, boost, assist);
        s.snapshot.as_ptr()
    })
}
#[no_mangle]
pub extern "C" fn deflect(dx: f32, dz: f32, spin: f32, x: f32, z: f32) {
    WORLD.with_borrow_mut(|s| {
        let car = &mut s.world.bodies[s.controller.chassis];
        car.set_linvel(car.linvel() + Vector::new(dx, 0., dz), true);
        car.set_angvel(car.angvel() + Vector::Y * spin, true);
        // Remove the small penetration accumulated during this fixed step.
        // Keep the chassis and wheel state instead of placing a new vehicle.
        if x.is_finite() && z.is_finite() && (x != 0. || z != 0.) {
            car.set_translation(car.translation() + Vector::new(x, 0., z), true);
        }
        s.write_state(s.snapshot[14], s.snapshot[27] != 0.);
    })
}
