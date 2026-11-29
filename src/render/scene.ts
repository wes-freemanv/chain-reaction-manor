// Three.js presentation layer. Reads sim state; never mutates it.
import * as THREE from 'three';

export interface View {
  render(): void;
  dispose(): void;
}

export function createView(container: HTMLElement): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a1f17);

  // Fixed side-on camera looking at the board plane (z = 0).
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 1, 6);
  camera.lookAt(0, 1, 0);

  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x3a2a1e, 1.2));
  const sun = new THREE.DirectionalLight(0xffd9a0, 2);
  sun.position.set(3, 5, 4);
  sun.castShadow = true;
  scene.add(sun);

  // Placeholder workbench floor so the scene visibly renders.
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.1, 1),
    new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.8 }),
  );
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  scene.add(floor);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  return {
    render: () => renderer.render(scene, camera),
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
