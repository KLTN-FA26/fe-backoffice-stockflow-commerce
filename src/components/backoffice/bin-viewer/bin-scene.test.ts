import { describe, expect, it } from "vitest";

import { binCameraPosition, binScene, SCENE_SPAN } from "./bin-scene";

const carton = {
  id: "A",
  label: "LPN-A",
  xMm: 10,
  yMm: 10,
  zMm: 0,
  widthMm: 500,
  lengthMm: 500,
  heightMm: 500,
  tone: "standing" as const,
};

describe("binScene", () => {
  it("scales the longest side to the scene span and centres the bin", () => {
    const scene = binScene({ widthMm: 1000, lengthMm: 1000, heightMm: 1000 }, [carton]);
    expect(scene.width).toBeCloseTo(SCENE_SPAN);
    expect(scene.depth).toBeCloseTo(SCENE_SPAN);
    // carton centre at x = 10 + 250 = 260 mm → 1.04 - 2 = -0.96; on the floor: y = 250 mm → 1 - 2 = -1
    const [x, y, z] = scene.boxes[0].position;
    expect(x).toBeCloseTo(-0.96);
    expect(y).toBeCloseTo(-1);
    expect(z).toBeCloseTo(-0.96);
    expect(scene.boxes[0].size[0]).toBeCloseTo(2 * 0.995);
    expect(scene.openTop).toBe(false);
  });

  it("frames a bin without a clear height up to its tallest carton, open on top", () => {
    const scene = binScene({ widthMm: 2000, lengthMm: 1000, heightMm: null }, [
      { ...carton, zMm: 500 },
    ]);
    expect(scene.openTop).toBe(true);
    expect(scene.height).toBeCloseTo((1000 * SCENE_SPAN) / 2000);
  });

  it("an empty open bin still has a frame", () => {
    const scene = binScene({ widthMm: 1000, lengthMm: 800, heightMm: null }, []);
    expect(scene.height).toBeGreaterThan(0);
    expect(scene.boxes).toEqual([]);
  });
});

describe("binCameraPosition", () => {
  it("looks from the front (negative z), from above and diagonally", () => {
    expect(binCameraPosition("front", 5, 2)[2]).toBeLessThan(0);
    expect(binCameraPosition("top", 5, 2)[1]).toBeCloseTo(6.5);
    expect(binCameraPosition("iso", 5, 2)[0]).toBeGreaterThan(0);
  });
});
