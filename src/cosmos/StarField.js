import * as THREE from 'three';
import { WRAP_SIZE } from './InfiniteSpace.js';

export function createStarField(count = 16000) {
  const group = new THREE.Group();

  const layers = [
    { count: Math.floor(count * 0.5), spread: WRAP_SIZE, size: 0.4, opacity: 0.5 },
    { count: Math.floor(count * 0.35), spread: WRAP_SIZE * 0.7, size: 0.6, opacity: 0.75 },
    { count: Math.floor(count * 0.15), spread: WRAP_SIZE * 0.4, size: 1.0, opacity: 1.0 },
  ];

  layers.forEach((layer) => {
    const positions = new Float32Array(layer.count * 3);
    const colors = new Float32Array(layer.count * 3);
    const sizes = new Float32Array(layer.count);
    const half = layer.spread / 2;

    for (let i = 0; i < layer.count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * layer.spread;
      positions[i * 3 + 1] = (Math.random() - 0.5) * layer.spread;
      positions[i * 3 + 2] = (Math.random() - 0.5) * layer.spread;

      const blue = 0.7 + Math.random() * 0.3;
      colors[i * 3] = 0.75 * blue;
      colors[i * 3 + 1] = 0.82 * blue;
      colors[i * 3 + 2] = 0.95 + Math.random() * 0.05;

      sizes[i] = layer.size * (0.5 + Math.random());
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: layer.opacity },
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        uniform float uTime;

        void main() {
          vColor = color;
          vec3 pos = position;
          pos.x += sin(uTime * 0.08 + position.z * 0.01) * 0.2;
          pos.y += cos(uTime * 0.06 + position.x * 0.01) * 0.15;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = size * (200.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          float core = smoothstep(0.12, 0.0, d);
          gl_FragColor = vec4(vColor, (glow * 0.5 + core * 0.5) * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    group.add(new THREE.Points(geometry, material));
  });

  return group;
}

export function updateStarField(group, time) {
  group.children.forEach((stars) => {
    stars.material.uniforms.uTime.value = time;
  });
}
