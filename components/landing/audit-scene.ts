import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mountStudio } from './coin-scene';

// One world unit equals 100 CSS pixels of the 800×480 chart canvas in free-audit.tsx.
const CANVAS_HEIGHT = 4.8;
const COLUMN_X = [-8 / 3, 0, 8 / 3];
const FLOOR_Y = -2.12;
const PLINTH_H = 0.14;
const MIN_H = 0.2;

function ribbing() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 4;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 64, 0);
    gradient.addColorStop(0, '#7a7a7a');
    gradient.addColorStop(0.45, '#ffffff');
    gradient.addColorStop(0.55, '#ffffff');
    gradient.addColorStop(1, '#7a7a7a');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(16, 1);
  return texture;
}

// A rounded box whose top rows move with the value, so bevels never stretch.
function growingBox(width: number, depth: number, radius: number, material: THREE.Material) {
  const geometry = new RoundedBoxGeometry(width, 1, depth, 6, radius);
  geometry.translate(0, 0.5, 0);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const original = Float32Array.from(position.array as Float32Array);
  const mesh = new THREE.Mesh(geometry, material);
  let current = -1;
  const setHeight = (value: number) => {
    const height = Math.max(MIN_H, value);
    mesh.visible = value > 0.01;
    mesh.scale.y = value < MIN_H ? value / MIN_H : 1;
    if (height === current) return;
    current = height;
    for (let i = 1; i < original.length; i += 3) {
      position.array[i] = original[i] > 0.5 ? original[i] - 1 + height : original[i];
    }
    position.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
  return { mesh, setHeight };
}

export function mountAuditChart(host: HTMLDivElement) {
  const model = new THREE.Group();
  const bump = ribbing();
  const satin = (color: string, metalness = 0.06) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.42, metalness, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.3, bumpMap: bump, bumpScale: 0.5,
  });
  const materials = [satin('#8a6ad9'), satin('#4a1fc8'), satin('#f2a51c', 0.4)];
  const plinthMaterial = new THREE.MeshPhysicalMaterial({ color: '#e4d8fb', roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.7 });

  const bars = COLUMN_X.map((x, index) => {
    const column = new THREE.Group();
    column.position.set(x, FLOOR_Y, 0);
    column.rotation.y = -0.5;
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(1.98, PLINTH_H, 1.3, 4, 0.05), plinthMaterial);
    plinth.position.y = PLINTH_H / 2;
    column.add(plinth);
    const bar = growingBox(1.42, 0.86, 0.07, materials[index]);
    bar.mesh.position.y = PLINTH_H - 0.005;
    column.add(bar.mesh);
    model.add(column);
    return bar;
  });
  model.rotation.x = 0.2;

  const studio = mountStudio(host, model, (x, y, _variant, heights) => {
    bars.forEach((bar, index) => bar.setHeight((heights[index] ?? 0) / 100));
    model.rotation.set(0.2 + THREE.MathUtils.degToRad(x), THREE.MathUtils.degToRad(y), 0);
  }, { fov: 11, distance: CANVAS_HEIGHT / 2 / Math.tan(THREE.MathUtils.degToRad(5.5)), shadowExtent: 4.5 });
  const dispose = studio.dispose;
  studio.dispose = () => {
    bump.dispose();
    dispose();
  };
  return studio;
}
