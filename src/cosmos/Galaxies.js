import * as THREE from 'three';

export function createGalaxies() {
  const group = new THREE.Group();

  const galaxies = [
    { pos: [-60, 30, -120], rot: 0.6, scale: 1.2, arms: 3 },
    { pos: [70, -15, -140], rot: -0.4, scale: 0.9, arms: 2 },
    { pos: [10, 40, -160], rot: 1.1, scale: 1.5, arms: 4 },
    { pos: [-40, -25, -110], rot: 0.2, scale: 0.7, arms: 2 },
  ];

  galaxies.forEach((cfg) => {
    const count = 800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const arm = i % cfg.arms;
      const t = Math.random();
      const angle = (arm / cfg.arms) * Math.PI * 2 + t * Math.PI * 3 + cfg.rot;
      const radius = t * 8 * cfg.scale;
      const spread = (Math.random() - 0.5) * 1.5 * (1 - t * 0.5);

      positions[i * 3] = Math.cos(angle) * radius + spread;
      positions[i * 3 + 1] = Math.sin(angle) * radius * 0.3 + spread * 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.8;

      const warmth = 0.6 + Math.random() * 0.4;
      colors[i * 3] = 0.7 * warmth + 0.2;
      colors[i * 3 + 1] = 0.65 * warmth + 0.15;
      colors[i * 3 + 2] = 0.8;

      sizes[i] = (0.3 + Math.random() * 0.5) * cfg.scale;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0.5 } },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (60.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.0, d) * uOpacity;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const galaxy = new THREE.Points(geometry, material);
    galaxy.position.set(...cfg.pos);
    galaxy.rotation.z = cfg.rot;
    galaxy.userData.spinSpeed = 0.00015 * (cfg.arms % 2 === 0 ? 1 : -1);
    group.add(galaxy);
  });

  return group;
}

export function updateGalaxies(group) {
  group.children.forEach((galaxy) => {
    galaxy.rotation.z += galaxy.userData.spinSpeed;
  });
}
