import * as THREE from "three";

// Smooth pseudo-noise over a unit direction, in [-1, 1]. It depends only on the
// direction, so it is deterministic and two copies of the same vertex move together.
function bumpiness({ x, y, z }) {
  const waves = [
    [1, Math.sin(5.1 * x + 1.7)],
    [1, Math.sin(6.3 * y + 0.4)],
    [1, Math.sin(4.7 * z + 3 * x + 2.9)],
    [0.5, Math.sin(13 * x + 11 * y - 7 * z)],
  ];
  const total = waves.reduce((sum, [weight]) => sum + weight, 0);
  return waves.reduce((sum, [weight, value]) => sum + weight * value, 0) / total;
}

/**
 * Returns a copy of the geometry with an irregular, lumpy surface, as a hard
 * nodule feels on palpation. The original geometry is left untouched.
 * @param {THREE.BufferGeometry} geometry
 * @param {number} amount maximum bump height, as a fraction of the geometry's radius
 */
export function roughenGeometry(geometry, amount) {
  const rough = geometry.clone();
  const position = rough.getAttribute("position");

  rough.computeBoundingSphere();
  const { center, radius } = rough.boundingSphere;
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();

  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    direction.subVectors(point, center);
    const distance = direction.length();
    if (distance === 0) continue;
    direction.divideScalar(distance);

    const displaced = distance + amount * radius * bumpiness(direction);
    point.copy(center).addScaledVector(direction, displaced);
    position.setXYZ(index, point.x, point.y, point.z);
  }

  position.needsUpdate = true;
  rough.computeVertexNormals();
  rough.computeBoundingSphere();
  return rough;
}
