import * as THREE from 'three';

/** 连接天地玄黄四光的星脉线条 */
export function createConstellationLinks(sections) {
  const group = new THREE.Group();
  const positions = sections.map((s) => new THREE.Vector3(...s.position));

  for (let i = 0; i < positions.length - 1; i++) {
    const start = positions[i];
    const end = positions[i + 1];
    const mid = start.clone().lerp(end, 0.5);
    mid.y += start.distanceTo(end) * 0.12;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const pts = curve.getPoints(48);
    const geoPositions = new Float32Array(pts.length * 3);
    const along = new Float32Array(pts.length);

    pts.forEach((p, idx) => {
      geoPositions[idx * 3] = p.x;
      geoPositions[idx * 3 + 1] = p.y;
      geoPositions[idx * 3 + 2] = p.z;
      along[idx] = idx / pts.length;
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(geoPositions, 3));
    geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Vector3(0.3, 0.58, 0.95) },
        uIntensity: { value: 0.35 },
      },
      vertexShader: `
        attribute float aAlong;
        varying float vAlong;
        uniform float uTime;
        void main() {
          vAlong = aAlong;
          vec3 pos = position;
          pos.y += sin(uTime * 0.5 + aAlong * 8.0) * 0.08;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying float vAlong;
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        void main() {
          float flow = fract(vAlong * 2.0 - uTime * 0.15);
          float pulse = smoothstep(0.0, 0.12, flow) * smoothstep(0.45, 0.12, flow);
          float alpha = (0.12 + pulse * 0.5) * uIntensity;
          gl_FragColor = vec4(uColor * (0.8 + pulse * 0.4), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const line = new THREE.Line(geometry, material);
    group.add(line);

    const flowCount = 8;
    const flowAlong = new Float32Array(flowCount);
    for (let j = 0; j < flowCount; j++) flowAlong[j] = j / flowCount;

    const flowGeo = new THREE.BufferGeometry();
    flowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flowCount * 3), 3));
    flowGeo.setAttribute('aAlong', new THREE.BufferAttribute(flowAlong, 1));

    const flowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Vector3(0.45, 0.72, 1.0) },
        uStart: { value: start },
        uMid: { value: mid },
        uEnd: { value: end },
      },
      vertexShader: `
        attribute float aAlong;
        uniform float uTime;
        uniform vec3 uStart;
        uniform vec3 uMid;
        uniform vec3 uEnd;
        void main() {
          float t = fract(aAlong + uTime * 0.1);
          float omt = 1.0 - t;
          vec3 pos = omt * omt * uStart + 2.0 * omt * t * uMid + t * t * uEnd;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = 2.5 * (35.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * 0.8);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    group.add(new THREE.Points(flowGeo, flowMat));
  }

  return group;
}

export function updateConstellationLinks(group, time) {
  group.children.forEach((child) => {
    if (child.material?.uniforms?.uTime) {
      child.material.uniforms.uTime.value = time;
    }
  });
}
