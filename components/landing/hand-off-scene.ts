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
  const horn = new THREE.Group();
  megaphone.add(horn);
  mesh(horn, new THREE.LatheGeometry([
    [0, -0.76], [0.12, -0.76], [0.15, -0.72], [0.17, -0.58],
    [0.23, -0.28], [0.32, 0.04], [0.43, 0.37], [0.52, 0.62],
    [0.52, 0.67], [0.49, 0.69], [0.46, 0.64], [0.38, 0.4],
    [0.28, 0.06], [0.19, -0.25], [0.12, -0.57], [0, -0.62],
  ].map(([r, h]) => new THREE.Vector2(r, h)), 128), violet);
  horn.rotation.set(-0.15, 0, -1.13);
  const mouth = mesh(horn, new THREE.TorusGeometry(0.49, 0.036, 32, 128), gold, 0, 0.66);
  mouth.rotation.x = Math.PI / 2;
  const handle = mesh(megaphone, new THREE.CapsuleGeometry(0.11, 0.42, 12, 32), dark, -0.23, -0.45, 0.03);
  handle.rotation.z = -0.18;
  mesh(horn, new THREE.SphereGeometry(0.15, 48, 32), gold, 0, -0.73);

  const shield = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(0, 0.89);
  outline.bezierCurveTo(0.2, 0.78, 0.48, 0.64, 0.65, 0.59);
  outline.quadraticCurveTo(0.7, 0.57, 0.68, 0.49);
  outline.bezierCurveTo(0.65, -0.14, 0.52, -0.56, 0.14, -0.81);
  outline.quadraticCurveTo(0, -0.91, -0.14, -0.81);
  outline.bezierCurveTo(-0.52, -0.56, -0.65, -0.14, -0.68, 0.49);
  outline.quadraticCurveTo(-0.7, 0.57, -0.65, 0.59);
  outline.bezierCurveTo(-0.48, 0.64, -0.2, 0.78, 0, 0.89);
  outline.closePath();
  mesh(shield, new THREE.ExtrudeGeometry(outline, { depth: 0.16, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 8, curveSegments: 32 }), violet, 0, 0, -0.08);
  solid(shield, [[-0.47, 0.06], [-0.34, 0.23], [-0.1, 0.01], [0.36, 0.44], [0.5, 0.28], [-0.09, -0.28]], 0.065, 0.022, gold, 0.15);

  const props = [magnifier, key, megaphone, shield];
  const artwork = new THREE.Group();
  artwork.add(...props);
  artwork.scale.setScalar(0.85);
  model.add(artwork);

  const orbit = new THREE.Group();
  const path = new THREE.EllipseCurve(0, 0, 1.4, 1.08, 0, Math.PI * 2);
  const points = path.getPoints(192).map(({ x, y }) => new THREE.Vector3(x, y, -0.35));
  const track = mesh(orbit, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 192, 0.007, 8, true),
    new THREE.MeshStandardMaterial({ color: '#9682bd', roughness: 0.52, metalness: 0.2 }));
  orbit.rotation.z = -0.14;
  for (const [angle, radius, material] of [[0.35, 0.044, lilac], [1.65, 0.065, gold], [3.85, 0.085, lilac]] as const) {
    mesh(orbit, new THREE.SphereGeometry(radius, 32, 24), material, Math.cos(angle) * 1.4, Math.sin(angle) * 1.08, -0.35);
  }
  model.add(orbit);
  const studio = mountStudio(host, model, (x, y, variant) => {
    props.forEach((prop, index) => { prop.visible = index === variant; });
    artwork.rotation.set(THREE.MathUtils.degToRad(5 + x), THREE.MathUtils.degToRad((variant === 2 ? 18 : -10) + y), -0.05);
  }, { orthographicHeight: 2.65 });
  // A transparent lens should not cast an opaque shadow onto the symbol.
  pane.castShadow = false;
  track.castShadow = false;
  return studio;
}
