import * as THREE from 'three';
import { mountStudio } from './coin-scene';

export function mountPodium(host: HTMLDivElement) {
  const model = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#b396da', metalness: 0.24, roughness: 0.29, clearcoat: 0.85, clearcoatRoughness: 0.18,
  });
  const edge = new THREE.MeshPhysicalMaterial({
    color: '#e9dcff', metalness: 0.42, roughness: 0.21, clearcoat: 0.55,
  });
  const profile = [
    [0, -0.084], [3.05, -0.084], [3.1, -0.07], [3.14, -0.035],
    [3.14, 0.035], [3.1, 0.075], [3.05, 0.084], [0, 0.084],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  model.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 192), glass));
  for (const height of [-0.06, 0.066]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.023, 16, 192), edge);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = height;
    model.add(rim);
  }
  model.rotation.x = 0.136;
  return mountStudio(host, model, () => {}, { orthographicHeight: 1.05, shadowExtent: 3.5 });
}
