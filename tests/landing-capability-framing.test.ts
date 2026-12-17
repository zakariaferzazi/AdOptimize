import { describe, expect, it, vi } from 'vitest';
import { Group, Mesh, Vector3 } from 'three';
import { mountHandOff } from '@/components/landing/hand-off-scene';

const studio = vi.hoisted(() => ({ mount: vi.fn() }));
vi.mock('@/components/landing/coin-scene', () => ({ mountStudio: studio.mount }));

describe('capability model framing', () => {
  it.each([0, 1, 2, 3])('keeps model %s inside its orbit at rest, pointer extremes and during entry', (variant) => {
    let scene: Group | undefined;
    let pose: ((x: number, y: number, variant: number) => void) | undefined;
    studio.mount.mockImplementation((_host, model, render) => {
      scene = model;
      pose = render;
      return {};
    });
    const host = { clientWidth: 500, clientHeight: 400 } as HTMLDivElement;
    mountHandOff(host);
    if (!scene || !pose) throw new Error('Capability scene was not mounted');
    const artwork = scene.children[0];
    const orbit = scene.children[1];
    for (const [x, y] of [[0, 0], [-12, -16], [12, 16], [0, -70]]) {
      pose(x, y, variant);
      scene.updateMatrixWorld(true);
      const selected = artwork.children[variant];
      selected.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const vertices = part.geometry.getAttribute('position');
        for (let index = 0; index < vertices.count; index++) {
          const point = new Vector3().fromBufferAttribute(vertices, index).applyMatrix4(part.matrixWorld);
          orbit.worldToLocal(point);
          const distance = (point.x / 1.4) ** 2 + (point.y / 1.08) ** 2;
          expect(distance).toBeLessThan(0.94);
        }
      });
    }
    scene.traverse((part) => {
      if (part instanceof Mesh) {
        part.geometry.dispose();
        const materials = Array.isArray(part.material) ? part.material : [part.material];
        materials.forEach((material) => material.dispose());
      }
    });
  });
});
