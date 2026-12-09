// Renderer3D: Three.js cube of instanced voxels with age-coloured neon cells.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MAX_AGE_3D } from "./world3d.js";

const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const tmpPos = new THREE.Vector3();

function voxelColor(age) {
  const a = Math.min(age, MAX_AGE_3D);
  if (a <= 1) return tmpColor.setHSL(0.52, 1.0, 0.88); // newborn flash, near-white cyan
  const t = (a - 1) / (MAX_AGE_3D - 1);
  return tmpColor.setHSL(0.52 + t * 0.22, 0.95, 0.62 - t * 0.28);
}

export class Renderer3D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./world3d.js').World3D} world
   */
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;
    this.disposed = false;
    this.lastTap = null;

    const dpr = Math.min(1.75, window.devicePixelRatio || 1);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setClearColor(0x04060b, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.camera.position.set(0.9, 0.65, 1.15).multiplyScalar(world.n * 0.9);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = world.n * 0.45;
    this.controls.maxDistance = world.n * 3.2;
    this.controls.target.set(0, 0, 0);

    this.buildCube();
    this.buildVoxels();
    this.resize();
    this.syncVoxels();
  }

  buildCube() {
    const n = this.world.n;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(n, n, n));
    const mat = new THREE.LineBasicMaterial({ color: 0x2a4a75, transparent: true, opacity: 0.55 });
    this.cage = new THREE.LineSegments(geo, mat);
    this.scene.add(this.cage);
    // invisible solid box: raycast target so taps on empty space can paint the surface
    const solid = new THREE.Mesh(new THREE.BoxGeometry(n, n, n), new THREE.MeshBasicMaterial({ visible: false }));
    this.surface = solid;
    this.scene.add(solid);
  }

  buildVoxels() {
    const n = this.world.n;
    const count = n * n * n;
    this.wasAlive = new Uint8Array(count);
    const geo = new THREE.BoxGeometry(0.86, 0.86, 0.86);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.inst = new THREE.InstancedMesh(geo, mat, count);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.inst.frustumCulled = false;
    const zero = new THREE.Color(0x000000);
    for (let i = 0; i < count; i++) this.inst.setColorAt(i, zero);
    this.scene.add(this.inst);
    // hide dead voxels with a zero matrix
    tmpMatrix.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.inst.setMatrixAt(i, tmpMatrix);
    this.inst.instanceMatrix.needsUpdate = true;
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  /** Rebuilds instanced mesh after a grid-size change. */
  rebuild() {
    this.scene.remove(this.inst);
    this.inst.dispose();
    this.buildVoxels();
    this.scene.remove(this.cage);
    this.cage.geometry.dispose();
    this.cage.material.dispose();
    this.scene.remove(this.surface);
    this.surface.geometry.dispose();
    this.surface.material.dispose();
    if (this.slicePlane) {
      this.scene.remove(this.slicePlane);
      this.slicePlane.geometry.dispose();
      this.slicePlane.material.dispose();
      this.slicePlane = null;
    }
    this.buildCube();
    this.syncVoxels();
  }

  resize() {
    const wrap = this.canvas.parentElement;
    const css = Math.max(160, wrap.clientWidth - 12);
    this.canvas.style.width = `${css}px`;
    this.canvas.style.height = `${css}px`;
    this.renderer.setSize(css, css, false);
    this.camera.aspect = 1;
    this.camera.updateProjectionMatrix();
  }

  /** Positions the slice-highlight square at the given axis/layer (editor aid). */
  setSlice(axis, layer) {
    const n = this.world.n;
    const offset = (n - 1) / 2;
    const h = n / 2 - 0.5;
    if (!this.slicePlane) {
      const pts = [new THREE.Vector3(-h, -h, 0), new THREE.Vector3(h, -h, 0), new THREE.Vector3(h, h, 0), new THREE.Vector3(-h, h, 0), new THREE.Vector3(-h, -h, 0)];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 });
      this.slicePlane = new THREE.Line(geo, mat);
      this.scene.add(this.slicePlane);
    }
    const p = layer - offset;
    this.slicePlane.rotation.set(0, 0, 0);
    this.slicePlane.position.set(0, 0, 0);
    if (axis === "y") {
      this.slicePlane.rotation.x = -Math.PI / 2;
      this.slicePlane.position.y = p;
    } else if (axis === "x") {
      this.slicePlane.rotation.y = Math.PI / 2;
      this.slicePlane.position.x = p;
    } else {
      this.slicePlane.position.z = p;
    }
  }

  /** Refreshes instance matrices + colours from the world (call after steps/paint). */
  syncVoxels() {
    const { world } = this;
    const n = world.n;
    const offset = (n - 1) / 2;
    for (let i = 0; i < world.cells.length; i++) {
      const alive = world.cells[i] === 1;
      const was = this.wasAlive[i] === 1;
      if (alive === was) {
        if (alive) this.inst.setColorAt(i, voxelColor(world.ages[i])); // age fade
        continue;
      }
      if (alive) {
        const x = i % n;
        const y = Math.floor(i / n) % n;
        const z = Math.floor(i / (n * n));
        const scale = world.ages[i] <= 1 ? 1.18 : 1;
        tmpMatrix.makeScale(scale, scale, scale);
        tmpPos.set(x - offset, y - offset, z - offset);
        tmpMatrix.setPosition(tmpPos);
        this.inst.setMatrixAt(i, tmpMatrix);
        this.inst.setColorAt(i, voxelColor(world.ages[i]));
      } else {
        tmpMatrix.makeScale(0, 0, 0);
        this.inst.setMatrixAt(i, tmpMatrix);
      }
    }
    this.wasAlive.set(world.cells); // snapshot copy, never an alias
    this.inst.instanceMatrix.needsUpdate = true;
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  render(dt) {
    if (this.disposed) return;
    this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Screen point -> {x,y,z} of the voxel at that point (or null). */
  voxelAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObject(this.inst, false);
    if (!hits.length) return null;
    const instanceId = hits[0].instanceId;
    if (instanceId == null) return null;
    const n = this.world.n;
    return {
      x: instanceId % n,
      y: Math.floor(instanceId / n) % n,
      z: Math.floor(instanceId / (n * n)),
      faceNormal: hits[0].face ? hits[0].face.normal.clone() : null,
    };
  }

  /** Cell on the cube surface under the tap (raycast against the invisible solid box). */
  paintTarget(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObject(this.surface, false);
    if (!hits.length || !hits[0].face) return null;
    const h = hits[0];
    const n = this.world.n;
    const offset = (n - 1) / 2;
    const nx = Math.round(h.face.normal.x);
    const ny = Math.round(h.face.normal.y);
    const nz = Math.round(h.face.normal.z);
    const clamp = (v) => Math.max(0, Math.min(n - 1, v));
    return {
      x: clamp(Math.floor(h.point.x + offset - nx * 0.02)),
      y: clamp(Math.floor(h.point.y + offset - ny * 0.02)),
      z: clamp(Math.floor(h.point.z + offset - nz * 0.02)),
    };
  }

  dispose() {
    this.disposed = true;
    this.controls.dispose();
    this.renderer.dispose();
  }
}
