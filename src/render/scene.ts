// Three.js presentation layer. Reads sim state; never mutates it.
import * as THREE from 'three';
import type { PartSpec } from '../sim/parts.ts';
import type { BodyState } from '../sim/sim.ts';
import { BOX_HALF_DEPTH_MM, MM_PER_M } from '../sim/constants.ts';

export interface View {
  /** Draws bodies interpolated between two consecutive sim steps (alpha in [0, 1]). */
  render(prev: readonly BodyState[], curr: readonly BodyState[], alpha: number): void;
  dispose(): void;
}

const COLORS = {
  background: 0x2a1f17,
  static: 0x8a5a3b,
  box: 0xf1e4c8,
  ball: 0xb8bcc4,
} as const;

const m = (mm: number) => mm / MM_PER_M;

function meshFor(spec: PartSpec): THREE.Mesh {
  const geometry =
    spec.type === 'ball'
      ? new THREE.SphereGeometry(m(spec.r), 32, 16)
      : new THREE.BoxGeometry(m(spec.hw) * 2, m(spec.hh) * 2, m(BOX_HALF_DEPTH_MM) * 2);
  const material =
    spec.type === 'ball'
      ? new THREE.MeshStandardMaterial({ color: COLORS.ball, metalness: 0.8, roughness: 0.3 })
      : new THREE.MeshStandardMaterial({
          color: spec.type === 'box' ? COLORS.box : COLORS.static,
          roughness: 0.8,
        });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createView(container: HTMLElement, parts: readonly PartSpec[]): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.background);

  // Fixed side-on camera looking at the board plane (z = 0).
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.8, 5.5);
  camera.lookAt(0, 0.6, 0);

  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x3a2a1e, 1.2));
  const sun = new THREE.DirectionalLight(0xffd9a0, 2);
  sun.position.set(2, 5, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3, bottom: -1 });
  scene.add(sun);

  const meshes = new Map<number, THREE.Mesh>();
  for (const spec of parts) {
    const mesh = meshFor(spec);
    meshes.set(spec.id, mesh);
    scene.add(mesh);
  }

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();

  return {
    render(prev, curr, alpha) {
      for (let i = 0; i < curr.length; i++) {
        const b = curr[i];
        const a = prev[i]?.id === b.id ? prev[i] : b;
        const mesh = meshes.get(b.id);
        if (!mesh) continue;
        mesh.position.set(
          a.x + (b.x - a.x) * alpha,
          a.y + (b.y - a.y) * alpha,
          a.z + (b.z - a.z) * alpha,
        );
        qa.set(a.qx, a.qy, a.qz, a.qw);
        qb.set(b.qx, b.qy, b.qz, b.qw);
        mesh.quaternion.slerpQuaternions(qa, qb, alpha);
      }
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
