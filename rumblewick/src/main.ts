import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { Loop, TICK } from './core/loop';
import { Input } from './core/input';
import { lerp, lerpAngle } from './core/math';
import { Stage } from './render/stage';
import { CameraRig } from './render/camera';
import { solidGeometry } from './render/solidGeometry';
import { Player, noIntent } from './sim/player';
import { buildPhysics } from './world/level';
import { testMap } from './world/testmap';
import './ui/style.css';

await RAPIER.init();
const stage = new Stage(document.getElementById('view') as HTMLCanvasElement);
const input = new Input(stage.renderer.domElement);
const rig = new CameraRig();
stage.onResize = (a) => (rig.cam.aspect = a); stage.resize();
const def = testMap(), world = buildPhysics(def);
const sc = stage.scene;
sc.background = new THREE.Color('#9aa7ad'); sc.fog = new THREE.Fog('#9aa7ad', 50, 160);
sc.add(new THREE.HemisphereLight('#ffffff', '#6d7378', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
sun.position.set(40, 70, 25); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 200 }); sc.add(sun);
const { verts, idx } = def.terrain.mesh();
const tg = new THREE.BufferGeometry();
tg.setAttribute('position', new THREE.BufferAttribute(verts, 3)); tg.setIndex(new THREE.BufferAttribute(idx, 1)); tg.computeVertexNormals();
const grid = document.createElement('canvas'); grid.width = grid.height = 64;
const g2 = grid.getContext('2d')!; g2.fillStyle = '#8d959a'; g2.fillRect(0, 0, 64, 64); g2.strokeStyle = '#747c81'; g2.lineWidth = 3; g2.strokeRect(0, 0, 64, 64);
const tex = new THREE.CanvasTexture(grid); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
const uv = new Float32Array((verts.length / 3) * 2);
for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = verts[i * 3] / 2; uv[i * 2 + 1] = verts[i * 3 + 2] / 2; }
tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
const ground = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ map: tex })); ground.receiveShadow = true; sc.add(ground);
for (const s of def.solids) { const m = new THREE.Mesh(solidGeometry(s), new THREE.MeshLambertMaterial({ color: '#c3c9cc' })); m.castShadow = m.receiveShadow = true; sc.add(m); }
const water = new THREE.Mesh(new THREE.PlaneGeometry(78, 14), new THREE.MeshBasicMaterial({ color: '#5b7f8f', transparent: true, opacity: 0.6 }));
water.rotation.x = -Math.PI / 2; water.position.set(-31, -0.55, -30); sc.add(water);
const hero = new THREE.Group();
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.9, 4, 10), new THREE.MeshLambertMaterial({ color: '#e0893b' })); body.position.y = 0.9;
const nose = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.3), new THREE.MeshLambertMaterial({ color: '#333' })); nose.position.set(0, 1.4, 0.45);
hero.add(body, nose); sc.add(hero);
stage.renderer.shadowMap.needsUpdate = true;

const p = new Player(world, def, { jump() {}, land(f) { if (f > 3) rig.shake(Math.min(0.5, f * 0.04)); }, slide() {}, splash() {} });
p.mods.jumps = 2; rig.reset(0);
const it = noIntent();
const hud = document.createElement('pre'); hud.className = 'devhud'; document.getElementById('ui')!.append(hud);
input.captured = true;
const loop = new Loop(() => {
  const f = +input.down('KeyW', 'ArrowUp') - +input.down('KeyS', 'ArrowDown'), r = +input.down('KeyD', 'ArrowRight') - +input.down('KeyA', 'ArrowLeft');
  const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
  it.x = s * f - c * r; it.z = c * f + s * r; it.jump = input.down('Space'); it.slide = input.down('ShiftLeft', 'ShiftRight');
  p.step(it, TICK);
}, (a, dt) => {
  rig.look2d(input.dx, input.dy); input.endFrame();
  const x = lerp(p.px, p.x, a), y = lerp(p.py, p.y, a), z = lerp(p.pz, p.z, a);
  hero.position.set(x, y, z); hero.rotation.y = lerpAngle(p.pyaw, p.yaw, a); body.scale.y = p.sliding ? 0.65 : 1; body.position.y = p.sliding ? 0.6 : 0.9; nose.position.y = p.sliding ? 0.9 : 1.4;
  rig.update(dt, x, y, z, p.speed, world, p.collider);
  hud.textContent = `speed ${p.speed.toFixed(1)}  ${p.grounded ? 'ground' : 'air'} ${p.sliding ? 'slide' : ''}${p.skimming ? ' skim' : ''}${p.inWater ? ' water' : ''}`;
  stage.render(rig.cam);
});
loop.start();
(window as any).__rw = { p, rig, input, loop, stage };
