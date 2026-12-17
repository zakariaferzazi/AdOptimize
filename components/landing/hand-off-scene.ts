import * as THREE from 'three';
import { mountStudio } from './coin-scene';

export function mountHandOff(host: HTMLDivElement) {
  const model = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffbf2d', metalness: 0.94, roughness: 0.27 });
  const violet = new THREE.MeshPhysicalMaterial({ color: '#7628d7', metalness: 0.48, roughness: 0.32, clearcoat: 0.65, clearcoatRoughness: 0.21 });
  const lilac = new THREE.MeshPhysicalMaterial({ color: '#b18ae5', metalness: 0.55, roughness: 0.28, clearcoat: 0.65, clearcoatRoughness: 0.19 });
  const dark = new THREE.MeshStandardMaterial({ color: '#321069', metalness: 0.28, roughness: 0.38 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#e3cbff', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.16, transparent: true, opacity: 0.28, depthWrite: false });

  function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  function solid(parent: THREE.Group, points: [number, number][], depth: number, bevel: number, material: THREE.Material, z = 0) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    shape.closePath();
    return mesh(parent, new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, steps: 1 }), material, 0, 0, z - depth / 2);
  }

  function ring(parent: THREE.Group, radius: number, tube: number, material: THREE.Material, x: number, y: number, z = 0) {
    return mesh(parent, new THREE.TorusGeometry(radius, tube, 32, 100), material, x, y, z);
  }

  const magnifier = new THREE.Group();
  const mx = -0.23;
  const my = 0.23;
  ring(magnifier, 0.58, 0.12, violet, mx, my);
  ring(magnifier, 0.49, 0.026, lilac, mx, my, 0.075);
  const pane = mesh(magnifier, new THREE.CircleGeometry(0.49, 96), lens, mx, my, -0.035);
  const grip = mesh(magnifier, new THREE.CapsuleGeometry(0.15, 0.67, 12, 32), violet, 0.49, -0.54);
  grip.rotation.z = Math.PI / 4;
  const collar = mesh(magnifier, new THREE.CylinderGeometry(0.156, 0.156, 0.08, 48), gold, 0.29, -0.34);
  collar.rotation.z = grip.rotation.z;
  for (const [index, height] of [0.13, 0.25, 0.38].entries()) {
    mesh(magnifier, new THREE.CapsuleGeometry(0.052, height, 8, 24), index === 2 ? gold : violet, mx + (index - 1) * 0.16, my - 0.17 + height / 2, 0.06);
  }

  const key = new THREE.Group();
  ring(key, 0.35, 0.114, gold, -0.53, 0);
  ring(key, 0.27, 0.022, gold, -0.53, 0, 0.077);
  solid(key, [[-0.28, 0.095], [0.87, 0.095], [0.87, -0.1], [0.74, -0.1], [0.74, -0.33], [0.55, -0.33], [0.55, -0.1], [0.34, -0.1], [0.34, -0.25], [0.17, -0.25], [0.17, -0.1], [-0.28, -0.1]], 0.14, 0.036, gold);
  key.rotation.z = -0.62;

  const megaphone = new THREE.Group();
  const bell = mesh(megaphone, new THREE.LatheGeometry([
    [0.15, -0.66], [0.17, -0.62], [0.24, -0.15], [0.39, 0.37], [0.47, 0.55],
    [0.47, 0.6], [0.4, 0.6], [0.36, 0.47], [0.2, -0.11], [0.11, -0.59],
  ].map(([r, h]) => new THREE.Vector2(r, h)), 96), violet);
  bell.rotation.z = -1.15;
  bell.rotation.x = 0.28;
  const mouth = mesh(megaphone, new THREE.TorusGeometry(0.438, 0.047, 24, 96), gold);
  mouth.position.copy(new THREE.Vector3(0, 0.6, 0).applyEuler(bell.rotation));
  mouth.quaternion.copy(bell.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
  const handle = mesh(megaphone, new THREE.CapsuleGeometry(0.1, 0.46, 10, 24), dark, -0.37, -0.32);
  handle.rotation.z = -0.28;
  mesh(megaphone, new THREE.SphereGeometry(0.126, 32, 24), gold, -0.57, -0.25);

  const shield = new THREE.Group();
  solid(shield, [[0, 0.89], [0.69, 0.56], [0.62, -0.17], [0.49, -0.49], [0.25, -0.72], [0, -0.88], [-0.25, -0.72], [-0.49, -0.49], [-0.62, -0.17], [-0.69, 0.56]], 0.16, 0.04, violet);
  solid(shield, [[-0.47, 0.06], [-0.34, 0.23], [-0.1, 0.01], [0.36, 0.44], [0.5, 0.28], [-0.09, -0.28]], 0.065, 0.022, gold, 0.15);

  const props = [magnifier, key, megaphone, shield];
  model.add(...props);
  const studio = mountStudio(host, model, (x, y, variant) => {
    props.forEach((prop, index) => { prop.visible = index === variant; });
    model.rotation.set(THREE.MathUtils.degToRad(5 + x), THREE.MathUtils.degToRad((variant === 2 ? 29 : -14) + y), -0.05);
  });
  // A transparent lens should not cast an opaque shadow onto the symbol.
  pane.castShadow = false;
  return studio;
}
