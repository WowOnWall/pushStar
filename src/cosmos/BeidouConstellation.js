import * as THREE from 'three';

/** 北斗七星相对坐标（勺形） */
const BEIDOU_SCALE = 12;
const BEIDOU_STARS = [
  { x: -18, y: 22, z: -55, size: 2.5 },
  { x: -12, y: 20, z: -58, size: 2.0 },
  { x: -4, y: 17, z: -56, size: 1.8 },
  { x: -2, y: 12, z: -54, size: 1.6 },
  { x: 4, y: 8, z: -57, size: 2.2 },
  { x: 8, y: 5, z: -55, size: 1.9 },
  { x: 16, y: 2, z: -52, size: 2.8 },
].map((s) => ({
  x: s.x * BEIDOU_SCALE,
  y: s.y * BEIDOU_SCALE,
  z: s.z * BEIDOU_SCALE,
  size: s.size,
}));

const BEIDOU_LINES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
  [0, 3],
];

const lineVertexShader = `
  attribute float aAlong;
  attribute float aSide;
  varying float vAlong;
  varying float vSide;
  uniform float uTime;
  uniform float uPulse;

  void main() {
    vAlong = aAlong;
    vSide = aSide;
    vec3 pos = position;
    pos += normal * sin(uTime * 1.5 + aAlong * 20.0) * 0.03 * uPulse;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const lineFragmentShader = `
  varying float vAlong;
  varying float vSide;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor;

  void main() {
    float flow = fract(vAlong * 3.0 - uTime * 0.25);
    float pulse = smoothstep(0.0, 0.15, flow) * smoothstep(0.5, 0.15, flow);
    float core = exp(-abs(vSide) * 6.0);
    float alpha = core * (0.25 + pulse * 0.75) * uIntensity;
    vec3 col = uColor * (0.7 + pulse * 0.5);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createBeidouConstellation() {
  const group = new THREE.Group();

  const starPositions = BEIDOU_STARS.map((s) => new THREE.Vector3(s.x, s.y, s.z));

  BEIDOU_LINES.forEach(([a, b], idx) => {
    const start = starPositions[a];
    const end = starPositions[b];
    const mid = start.clone().lerp(end, 0.5);
    mid.y += start.distanceTo(end) * 0.08;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const segments = 64;
    const positions = [];
    const along = [];
    const sides = [];
    const normals = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();

      positions.push(pt.x, pt.y, pt.z);
      along.push(t);
      sides.push(0);
      normals.push(normal.x, normal.y, normal.z);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
    geo.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.55 + idx * 0.03 },
        uPulse: { value: 1 },
        uColor: { value: new THREE.Vector3(0.35, 0.62, 0.98) },
      },
      vertexShader: lineVertexShader,
      fragmentShader: lineFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const line = new THREE.Line(geo, mat);
    line.userData.isBeidouLine = true;
    group.add(line);

    const flowCount = 12;
    const flowPos = new Float32Array(flowCount * 3);
    const flowAlong = new Float32Array(flowCount);
    for (let i = 0; i < flowCount; i++) {
      flowAlong[i] = i / flowCount;
    }
    const flowGeo = new THREE.BufferGeometry();
    flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
    flowGeo.setAttribute('aAlong', new THREE.BufferAttribute(flowAlong, 1));

    const flowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Vector3(0.5, 0.78, 1.0) },
        uIntensity: { value: 0.7 },
        uCurveStart: { value: start },
        uCurveMid: { value: mid },
        uCurveEnd: { value: end },
      },
      vertexShader: `
        attribute float aAlong;
        uniform float uTime;
        uniform vec3 uCurveStart;
        uniform vec3 uCurveMid;
        uniform vec3 uCurveEnd;
        void main() {
          float t = fract(aAlong + uTime * 0.12);
          float omt = 1.0 - t;
          vec3 pos = omt * omt * uCurveStart + 2.0 * omt * t * uCurveMid + t * t * uCurveEnd;
          pos += vec3(sin(uTime * 2.0 + aAlong * 12.0) * 0.05, cos(uTime * 1.5) * 0.04, 0.0);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = 3.5 * (40.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, glow * uIntensity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const flow = new THREE.Points(flowGeo, flowMat);
    flow.userData.isBeidouFlow = true;
    group.add(flow);
  });

  BEIDOU_STARS.forEach((star) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([star.x, star.y, star.z], 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: star.size },
        uColor: { value: new THREE.Vector3(0.6, 0.82, 1.0) },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSize;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float pulse = 0.85 + sin(uTime * 1.2 + position.x) * 0.15;
          gl_PointSize = uSize * pulse * (50.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = smoothstep(0.2, 0.0, d);
          float halo = smoothstep(0.5, 0.0, d) * 0.5;
          gl_FragColor = vec4(uColor, core + halo);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const point = new THREE.Points(geo, mat);
    point.userData.isBeidouStar = true;
    group.add(point);
  });

  return group;
}

export function updateBeidouConstellation(group, time, delta) {
  group.rotation.y = Math.sin(time * 0.04) * 0.02;
  group.children.forEach((child) => {
    if (child.material?.uniforms?.uTime) {
      child.material.uniforms.uTime.value = time;
    }
  });
}
