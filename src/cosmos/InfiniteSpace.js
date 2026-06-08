import * as THREE from 'three';

export const WRAP_SIZE = 600;

/** 让背景层随相机移动而循环，营造无限宇宙 */
export function wrapToCamera(group, camera) {
  const w = WRAP_SIZE;
  const snap = (v) => Math.floor(v / w + 0.5) * w;
  group.position.set(
    snap(camera.position.x),
    snap(camera.position.y),
    snap(camera.position.z),
  );
}

export function createInfiniteNebulaTiles() {
  const group = new THREE.Group();
  const tileOffsets = [];
  const rng = (n) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < 24; i++) {
    const geometry = new THREE.PlaneGeometry(120, 90);
    const hue = 0.55 + rng(i) * 0.15;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: i * 1.7 },
        uOpacity: { value: 0.12 + rng(i + 1) * 0.15 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p); p *= 2.1; a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vUv * 2.0 - 1.0;
          float t = uTime * 0.02 + uSeed;
          float n = fbm(uv * 1.6 + vec2(t * 0.2, t * 0.1));
          float edge = 1.0 - length(uv) * 0.75;
          edge = smoothstep(0.0, 1.0, edge);
          vec3 col = vec3(0.08, 0.18, ${hue.toFixed(2)}) * (0.8 + n * 0.4);
          float alpha = n * edge * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    const ox = (rng(i + 2) - 0.5) * WRAP_SIZE;
    const oy = (rng(i + 3) - 0.5) * WRAP_SIZE * 0.6;
    const oz = (rng(i + 4) - 0.5) * WRAP_SIZE - 80;
    mesh.position.set(ox, oy, oz);
    mesh.rotation.z = (rng(i + 5) - 0.5) * Math.PI;
    tileOffsets.push(mesh);
    group.add(mesh);
  }

  return group;
}

export function updateInfiniteNebula(group, time) {
  group.children.forEach((mesh) => {
    mesh.material.uniforms.uTime.value = time;
    mesh.lookAt(mesh.position.clone().add(new THREE.Vector3(0, 0, -1)));
  });
}
