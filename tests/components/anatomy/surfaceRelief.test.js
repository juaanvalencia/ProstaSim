import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { roughenGeometry } from "../../../src/components/anatomy/surfaceRelief";

// Distance of every vertex to the origin, where the test spheres are centered.
const distances = (geometry) => {
  const position = geometry.getAttribute("position");
  const point = new THREE.Vector3();
  return Array.from({ length: position.count }, (_, index) => point.fromBufferAttribute(position, index).length());
};

describe("roughenGeometry", () => {
  it("turns a smooth sphere into an irregular, bumpy surface", () => {
    const sphere = new THREE.SphereGeometry(1, 48, 32);

    const rough = distances(roughenGeometry(sphere, 0.2));

    // A sphere keeps every point at the same distance; a rough one does not.
    expect(Math.max(...rough) - Math.min(...rough)).toBeGreaterThan(0.15);
    // The bumps stay within the requested amount, so the nodule keeps its size.
    rough.forEach((distance) => expect(Math.abs(distance - 1)).toBeLessThanOrEqual(0.2 + 1e-6));
  });

  it("does not change the original geometry shared by the 3D model", () => {
    const sphere = new THREE.SphereGeometry(1, 16, 12);
    const before = Array.from(sphere.getAttribute("position").array);

    const rough = roughenGeometry(sphere, 0.2);

    expect(rough).not.toBe(sphere);
    expect(Array.from(sphere.getAttribute("position").array)).toEqual(before);
  });

  it("moves points at the same place equally, so the surface has no cracks", () => {
    // Non-indexed geometry repeats shared corners, as many exported models do.
    const sphere = new THREE.SphereGeometry(1, 24, 16).toNonIndexed();
    const position = roughenGeometry(sphere, 0.2).getAttribute("position");
    const source = sphere.getAttribute("position");

    const moved = new Map();
    for (let index = 0; index < source.count; index += 1) {
      const key = [source.getX(index), source.getY(index), source.getZ(index)].map((v) => v.toFixed(5)).join(",");
      const target = [position.getX(index), position.getY(index), position.getZ(index)].map((v) => v.toFixed(5)).join(",");
      if (moved.has(key)) expect(target).toBe(moved.get(key));
      moved.set(key, target);
    }
  });

  it("gives the same shape every time", () => {
    const sphere = new THREE.SphereGeometry(1, 16, 12);

    const first = Array.from(roughenGeometry(sphere, 0.2).getAttribute("position").array);
    const second = Array.from(roughenGeometry(sphere, 0.2).getAttribute("position").array);

    expect(second).toEqual(first);
  });
});
