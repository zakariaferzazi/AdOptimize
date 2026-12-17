import { afterEach, describe, expect, it, vi } from 'vitest';
import { Group, OrthographicCamera, Vector3 } from 'three';
import { mountStudio } from '@/components/landing/coin-scene';

const renderer = vi.hoisted(() => ({
  setClearColor: vi.fn(),
  setPixelRatio: vi.fn(),
  setSize: vi.fn(),
  render: vi.fn(),
  shadowMap: {},
  domElement: { style: { cssText: '' } },
}));

vi.mock('three', async (importOriginal) => ({
  ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: vi.fn(function () { return renderer; }),
  PMREMGenerator: vi.fn(function () {
    return { fromScene: () => ({ texture: {} }), dispose: vi.fn() };
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('landing studio resolution', () => {
  it.each([1, 2, 3])('keeps the full layout resolution inside scaled artwork at DPR %s', (devicePixelRatio) => {
    vi.stubGlobal('window', { devicePixelRatio });
    const host = {
      clientWidth: 800,
      clientHeight: 480,
      currentCSSZoom: 0.43,
      getBoundingClientRect: () => ({
        width: 344, height: 206.4, x: 0, y: 0,
        top: 0, left: 0, right: 344, bottom: 206.4, toJSON: () => ({}),
      }),
      appendChild: <T extends Node>(child: T) => child,
    };
    const studio = mountStudio(host, new Group(), vi.fn());

    expect(renderer.setSize).toHaveBeenLastCalledWith(800, 480, false);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(Math.max(2, devicePixelRatio));

    Object.assign(host, { clientWidth: 600, clientHeight: 360, currentCSSZoom: 1.5 });
    studio.resize();
    expect(renderer.setSize).toHaveBeenLastCalledWith(600, 360, false);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(Math.max(2, devicePixelRatio) * 1.5);
  });

  it('keeps projected artwork dimensions independent of depth at different canvas aspect ratios', () => {
    vi.stubGlobal('window', { devicePixelRatio: 2 });
    const host = { clientWidth: 800, clientHeight: 400, currentCSSZoom: 1, appendChild: <T extends Node>(child: T) => child };
    const studio = mountStudio(host, new Group(), vi.fn(), { orthographicHeight: 4 });
    for (const width of [800, 400]) {
      host.clientWidth = width;
      studio.resize();
      studio.render(0, 0, 0);
      const camera = renderer.render.mock.lastCall?.[1];
      expect(camera).toBeInstanceOf(OrthographicCamera);
      camera.updateMatrixWorld();
      for (const depth of [-1, 1]) {
        const point = new Vector3(1, 1, depth).project(camera);
        expect(point.x * width / 2).toBeCloseTo(100);
        expect(point.y * host.clientHeight / 2).toBeCloseTo(100);
      }
    }
  });
});
