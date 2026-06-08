import * as THREE from 'three';

const NOISE_GLSL = `
  float hash31(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

const volumeVS = `
  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uBreath;

  void main() {
    vec3 pos = position * (1.0 + uBreath * 0.04);
    vLocalPos = pos;
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const volumeFS = `
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform vec3 uInner;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uHover;
  uniform float uUnfold;
  uniform float uLayer;
  uniform float uRadius;
  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.2);

    float r = length(vLocalPos) / uRadius;
    float radial = 1.0 - smoothstep(0.0, 1.0, r);

    vec3 np = vLocalPos * 0.55 + vec3(uTime * 0.04, uTime * 0.03, uTime * 0.025);
    float n1 = fbm3(np);
    float n2 = fbm3(np * 1.7 + vec3(5.2, 1.3, 3.7));
    float wisps = mix(n1, n2, 0.45);
    wisps = smoothstep(0.15, 0.85, wisps);

    float expand = 1.0 + uHover * 0.15 + uUnfold * 1.8;
    float density = wisps * radial * fresnel;
    density *= (0.35 + uLayer * 0.12) * (1.0 + uHover * 0.25);
    density = pow(density, 1.35);

    if (uUnfold > 0.01) {
      density *= max(0.0, 1.0 - uUnfold * 1.1);
    }

    vec3 col = mix(uColor, uInner, radial * 0.7);
    col = mix(col, uAccent, (1.0 - wisps) * 0.25 * radial);
    col *= 0.85 + sin(uTime * 0.5 + uLayer) * 0.08;

    float alpha = density * uIntensity * 0.22;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const wispPlaneFS = `
  uniform vec3 uColor;
  uniform vec3 uInner;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uHover;
  uniform float uUnfold;
  uniform float uSeed;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    float d = length(uv);

    vec3 np = vec3(uv * 1.2, uTime * 0.05 + uSeed);
    float n = fbm3(np * 2.0);
    float edge = smoothstep(1.1, 0.05, d);
    float wisps = smoothstep(0.2, 0.75, n) * edge;

    float expand = 1.0 + uHover * 0.12;
    wisps *= smoothstep(1.0, 0.2, d / expand);

    if (uUnfold > 0.01) wisps *= max(0.0, 1.0 - uUnfold);

    vec3 col = mix(uAccent, uInner, wisps * 0.6);
    col = mix(uColor, col, 0.5 + n * 0.3);
    float alpha = wisps * uIntensity * 0.14;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * 雾状光团 — 体积噪声雾壳，无块状粒子
 */
export class MistOrb {
  constructor(section) {
    this.section = section;
    this.group = new THREE.Group();
    this.worldPosition = new THREE.Vector3(...section.position);
    this.group.position.copy(this.worldPosition);

    this.baseScale = section.scale ?? 1;
    this.group.scale.setScalar(this.baseScale);

    this.hovered = false;
    this.selected = false;
    this.hoverAmount = 0;
    this.unfoldAmount = 0;
    this.baseIntensity = 0.85 + section.tier * 0.15;
    this.mistRadius = 2.6 + section.tier * 0.55;

    this.volumeShells = [];
    this.wispPlanes = [];

    this._buildVolumeShells();
    this._buildWispPlanes();
    this._buildFineMist();
    this._buildHitSphere();

    this.group.userData.cluster = this;
  }

  _makeVolumeMaterial(layerIndex, radius) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: this.baseIntensity },
        uBreath: { value: 0 },
        uHover: { value: 0 },
        uUnfold: { value: 0 },
        uLayer: { value: layerIndex },
        uRadius: { value: radius },
        uColor: { value: new THREE.Vector3(...this.section.color) },
        uAccent: { value: new THREE.Vector3(...this.section.accent) },
        uInner: { value: new THREE.Vector3(...this.section.inner) },
      },
      vertexShader: volumeVS,
      fragmentShader: volumeFS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
  }

  _buildVolumeShells() {
    const layers = [
      { scale: 0.45, layer: 0 },
      { scale: 0.72, layer: 1 },
      { scale: 1.0, layer: 2 },
      { scale: 1.35, layer: 3 },
    ];

    layers.forEach(({ scale, layer }) => {
      const r = this.mistRadius * scale;
      const geo = new THREE.SphereGeometry(r, 48, 48);
      const mat = this._makeVolumeMaterial(layer, r);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.shellLayer = layer;
      this.volumeShells.push(mesh);
      this.group.add(mesh);
    });
  }

  _buildWispPlanes() {
    const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    const size = this.mistRadius * 2.8;

    angles.forEach((angle, i) => {
      const geo = new THREE.PlaneGeometry(size, size, 1, 1);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: this.baseIntensity * 0.7 },
          uHover: { value: 0 },
          uUnfold: { value: 0 },
          uSeed: { value: i * 2.17 + this.section.tier },
          uColor: { value: new THREE.Vector3(...this.section.color) },
          uAccent: { value: new THREE.Vector3(...this.section.accent) },
          uInner: { value: new THREE.Vector3(...this.section.inner) },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: wispPlaneFS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

      const plane = new THREE.Mesh(geo, mat);
      plane.userData.baseAngle = angle;
      plane.rotation.y = angle;
      plane.rotation.x = 0.12 * (i - 1);
      this.wispPlanes.push(plane);
      this.group.add(plane);
    });
  }

  _buildFineMist() {
    const count = 120 + this.section.tier * 30;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = this.mistRadius * Math.pow(Math.random(), 0.45);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.8;
      positions[i * 3 + 2] = r * Math.cos(phi);
      seeds[i] = Math.random() * 50;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));

    this.fineMistMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.35 },
        uHover: { value: 0 },
        uUnfold: { value: 0 },
        uColor: { value: new THREE.Vector3(...this.section.inner) },
        uAccent: { value: new THREE.Vector3(...this.section.accent) },
      },
      vertexShader: `
        attribute float seed;
        uniform float uTime;
        uniform float uHover;
        uniform float uUnfold;
        void main() {
          vec3 pos = position;
          pos += vec3(
            sin(uTime * 0.2 + seed) * 0.15,
            cos(uTime * 0.17 + seed * 1.3) * 0.12,
            sin(uTime * 0.15 + seed * 0.7) * 0.1
          ) * (1.0 + uHover * 0.3);
          if (uUnfold > 0.01) {
            pos += normalize(position + 0.001) * uUnfold * 2.5;
          }
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = 2.5 * (18.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uIntensity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float g = exp(-d * d * 20.0);
          vec3 col = mix(uAccent, uColor, g);
          gl_FragColor = vec4(col, g * uIntensity * 0.12);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.fineMist = new THREE.Points(geometry, this.fineMistMaterial);
    this.group.add(this.fineMist);
  }

  _buildHitSphere() {
    const r = this.mistRadius * 1.6;
    const geometry = new THREE.SphereGeometry(r, 12, 12);
    const material = new THREE.MeshBasicMaterial({ visible: false });
    this.hitSphere = new THREE.Mesh(geometry, material);
    this.hitSphere.userData.cluster = this;
    this.group.add(this.hitSphere);
  }

  setHovered(v) { this.hovered = v; }
  setSelected(v) { this.selected = v; }

  update(time, delta, camera) {
    const targetHover = this.hovered && !this.selected ? 1 : 0;
    this.hoverAmount += (targetHover - this.hoverAmount) * delta * 3;
    const targetUnfold = this.selected ? 1 : 0;
    this.unfoldAmount += (targetUnfold - this.unfoldAmount) * delta * 1.4;

    const breath = Math.sin(time * 0.45 + this.section.tier) * 0.5 + 0.5;
    const intensity = this.baseIntensity + this.hoverAmount * 0.25;

    const shared = {
      uTime: time,
      uBreath: breath,
      uHover: this.hoverAmount,
      uUnfold: this.unfoldAmount,
      uIntensity: intensity,
    };

    this.volumeShells.forEach((shell) => {
      const u = shell.material.uniforms;
      u.uTime.value = shared.uTime;
      u.uBreath.value = shared.uBreath;
      u.uHover.value = shared.uHover;
      u.uUnfold.value = shared.uUnfold;
      u.uIntensity.value = shared.uIntensity;
    });

    this.wispPlanes.forEach((plane, i) => {
      const u = plane.material.uniforms;
      u.uTime.value = shared.uTime;
      u.uHover.value = shared.uHover;
      u.uUnfold.value = shared.uUnfold;
      u.uIntensity.value = shared.uIntensity * 0.75;
      const base = plane.userData.baseAngle ?? 0;
      plane.rotation.y = base + time * 0.035;
    });

    this.fineMistMaterial.uniforms.uTime.value = time;
    this.fineMistMaterial.uniforms.uHover.value = this.hoverAmount;
    this.fineMistMaterial.uniforms.uUnfold.value = this.unfoldAmount;
    this.fineMistMaterial.uniforms.uIntensity.value = 0.25 + this.hoverAmount * 0.15;

    const scale = this.baseScale * (1 + breath * 0.03 + this.hoverAmount * 0.06);
    this.group.scale.setScalar(scale);

    const fade = 1 - this.unfoldAmount * 0.98;
    this.volumeShells.forEach((s) => { s.visible = fade > 0.02; });
    this.wispPlanes.forEach((p) => { p.visible = fade > 0.02; });
    this.fineMist.visible = fade > 0.01;

    if (!this.selected) {
      this.group.rotation.y += delta * 0.025;
    }
  }

  disperse() {}

  reset() {
    this.selected = false;
    this.hovered = false;
    this.hoverAmount = 0;
    this.unfoldAmount = 0;
  }
}
