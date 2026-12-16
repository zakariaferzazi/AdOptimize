import { afterEach, describe, expect, it, vi } from 'vitest';
import { Group } from 'three';
import { mountStudio } from '@/components/landing/coin-scene';

const renderer = vi.hoisted(() => ({
  setClearColor: vi.fn(),
  setPixelRatio: vi.fn(),
  setSize: vi.fn(),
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
      getBoundingClientRect: () => ({
        width: 344, height: 206.4, x: 0, y: 0,
        top: 0, left: 0, right: 344, bottom: 206.4, toJSON: () => ({}),
      }),
      appendChild: <T extends Node>(child: T) => child,
    };
    const studio = mountStudio(host, new Group(), vi.fn());

    expect(renderer.setSize).toHaveBeenLastCalledWith(800, 480, false);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(Math.max(2, devicePixelRatio));

    Object.assign(host, { clientWidth: 600, clientHeight: 360 });
    studio.resize();
    expect(renderer.setSize).toHaveBeenLastCalledWith(600, 360, false);
  });
});
