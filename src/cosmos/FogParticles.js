import * as THREE from 'three';
import { WRAP_SIZE } from './InfiniteSpace.js';

export function createFogParticles(count = 600) {
  const positions = new Float32Array(count * 3);
  const velocities = [];
  const spread = WRAP_SIZE;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;

    velocities.push({
      x: (Math.random() - 0.5) * 0.015,
      y: (Math.random() - 0.5) * 0.012,
      z: (Math.random() - 0.5) * 0.01,
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.2 },
    },
    vertexShader: `
      uniform float uTime;
      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 0.12 + position.x * 0.02) * 1.2;
        pos.x += cos(uTime * 0.1 + position.z * 0.015) * 0.8;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = 5.0 * (80.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d) * uOpacity * 0.35;
        gl_FragColor = vec4(0.5, 0.72, 1.0, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const particles = new THREE.Points(geometry, material);
  particles.userData.velocities = velocities;
  particles.userData.spread = spread;
  return particles;
}

export function updateFogParticles(particles, time) {
  particles.material.uniforms.uTime.value = time;

  const positions = particles.geometry.attributes.position.array;
  const velocities = particles.userData.velocities;
  const half = particles.userData.spread / 2;

  for (let i = 0; i < velocities.length; i++) {
    positions[i * 3] += velocities[i].x;
    positions[i * 3 + 1] += velocities[i].y;
    positions[i * 3 + 2] += velocities[i].z;

    if (Math.abs(positions[i * 3]) > half) velocities[i].x *= -1;
    if (Math.abs(positions[i * 3 + 1]) > half) velocities[i].y *= -1;
    if (Math.abs(positions[i * 3 + 2]) > half) velocities[i].z *= -1;
  }

  particles.geometry.attributes.position.needsUpdate = true;
}
