import * as THREE from 'three';

const nebulaVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const nebulaFragmentShader = `
  uniform float uTime;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;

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
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.1;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    float t = uTime * 0.03;

    float n1 = fbm(uv * 1.8 + vec2(t * 0.3, t * 0.15));
    float n2 = fbm(uv * 2.5 + vec2(-t * 0.2, t * 0.25) + 3.7);
    float n3 = fbm(uv * 1.2 + vec2(t * 0.1, -t * 0.18) + 7.1);

    float cloud = smoothstep(0.25, 0.75, n1 * 0.5 + n2 * 0.35 + n3 * 0.15);
    float edge = 1.0 - length(uv) * 0.85;
    edge = smoothstep(0.0, 1.0, edge);

    vec3 col = mix(uColor1, uColor2, n2);
    col = mix(col, uColor3, n3 * 0.4);

    float alpha = cloud * edge * uOpacity;
    alpha *= 0.6 + sin(uTime * 0.2 + vWorldPos.x * 0.01) * 0.08;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createNebulaClouds() {
  const group = new THREE.Group();

  const clouds = [
    {
      position: [-45, 15, -80],
      scale: [90, 60, 1],
      rotation: 0.3,
      colors: [
        [0.06, 0.1, 0.28],
        [0.12, 0.2, 0.45],
        [0.18, 0.28, 0.55],
      ],
      opacity: 0.35,
    },
    {
      position: [50, -10, -90],
      scale: [110, 70, 1],
      rotation: -0.5,
      colors: [
        [0.05, 0.12, 0.32],
        [0.1, 0.22, 0.5],
        [0.15, 0.3, 0.6],
      ],
      opacity: 0.3,
    },
    {
      position: [0, 25, -100],
      scale: [130, 80, 1],
      rotation: 0.1,
      colors: [
        [0.2, 0.1, 0.15],
        [0.4, 0.2, 0.25],
        [0.3, 0.25, 0.4],
      ],
      opacity: 0.25,
    },
    {
      position: [-20, -20, -70],
      scale: [70, 50, 1],
      rotation: 0.8,
      colors: [
        [0.1, 0.15, 0.3],
        [0.2, 0.25, 0.5],
        [0.15, 0.2, 0.35],
      ],
      opacity: 0.28,
    },
  ];

  clouds.forEach((cfg) => {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Vector3(...cfg.colors[0]) },
        uColor2: { value: new THREE.Vector3(...cfg.colors[1]) },
        uColor3: { value: new THREE.Vector3(...cfg.colors[2]) },
        uOpacity: { value: cfg.opacity },
      },
      vertexShader: nebulaVertexShader,
      fragmentShader: nebulaFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...cfg.position);
    mesh.scale.set(...cfg.scale);
    mesh.rotation.z = cfg.rotation;
    group.add(mesh);
  });

  return group;
}

export function updateNebula(group, time) {
  group.children.forEach((mesh) => {
    mesh.material.uniforms.uTime.value = time;
    mesh.rotation.z += 0.00008;
  });
}
