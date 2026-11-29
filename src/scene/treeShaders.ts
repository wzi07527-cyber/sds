import * as THREE from 'three';

export function createTreeParticleMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uColorPrimary: { value: new THREE.Color(0x1a422e) },
      uColorSecondary: { value: new THREE.Color(0x26593e) },
      uColorGold: { value: new THREE.Color(0xe7bd63) },
      uColorCrimson: { value: new THREE.Color(0xa81c28) },
      uColorSparkle: { value: new THREE.Color(0xfff1c4) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;

      attribute vec3 aScatterPos;
      attribute float aPhase;
      attribute float aSize;
      attribute float aKind; // 0: matte green, 1: gold light, 2: crimson glow, 3: bright gold/white sparkle

      varying float vKind;
      varying float vPhase;
      varying float vHeightNorm;
      varying float vAlpha;

      void main() {
        vKind = aKind;
        vPhase = aPhase;

        float ease = smoothstep(0.0, 1.0, uMorph);
        vec3 basePos = mix(position, aScatterPos, ease);

        // Gentle swirl during transition between assembled cone and scattered space
        float midArc = sin(ease * 3.14159265);
        float swirlAngle = midArc * (1.35 - basePos.y * 0.08);
        float c = cos(swirlAngle);
        float s = sin(swirlAngle);
        basePos.xz = mat2(c, -s, s, c) * basePos.xz;

        // Ambient float: subtle breath on tree, organic 3D drift when scattered
        float driftAmp = mix(0.03, 0.34, ease);
        basePos.x += sin(uTime * 0.85 + aPhase * 3.1 + basePos.y * 0.4) * driftAmp;
        basePos.y += cos(uTime * 0.72 + aPhase * 2.7 + basePos.x * 0.3) * driftAmp * 0.85;
        basePos.z += sin(uTime * 0.92 + aPhase * 1.9 + basePos.z * 0.3) * driftAmp;

        vHeightNorm = clamp(basePos.y / 9.5, 0.0, 1.0);

        vec4 mvPosition = modelViewMatrix * vec4(basePos, 1.0);
        float twinkle = 0.76 + 0.24 * sin(uTime * (2.0 + aKind * 1.1) + aPhase * 6.2831);
        float sizeScale = aSize * twinkle * (1.0 + 0.25 * ease);

        gl_PointSize = sizeScale * uPixelRatio * (215.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;

        vAlpha = mix(0.88, 1.0, step(0.5, aKind));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorPrimary;
      uniform vec3 uColorSecondary;
      uniform vec3 uColorGold;
      uniform vec3 uColorCrimson;
      uniform vec3 uColorSparkle;

      varying float vKind;
      varying float vPhase;
      varying float vHeightNorm;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float dist = length(uv);
        if (dist > 0.5) discard;

        // Crisp pinpoint core with minimal tight rim (no blurry fog)
        float core = exp(-dist * dist * 46.0) * 1.15;
        float rim = smoothstep(0.42, 0.06, dist) * 0.2;
        float intensity = core + rim;

        vec3 col = mix(uColorPrimary, uColorSecondary, vHeightNorm * 0.8 + 0.2 * sin(vPhase * 5.0));

        if (vKind > 2.5) {
          // Bright metallic gold / champagne starlight
          float flash = 0.5 + 0.5 * sin(uTime * 3.4 + vPhase * 11.0);
          col = mix(uColorGold, uColorSparkle, 0.45 + 0.55 * flash) * (1.2 + 0.45 * flash);
        } else if (vKind > 1.5) {
          // Warm Christmas crimson ember light
          float glow = 0.65 + 0.35 * sin(uTime * 2.3 + vPhase * 7.0);
          col = mix(uColorCrimson, uColorGold, core * 0.38) * (1.1 + 0.3 * glow);
        } else if (vKind > 0.5) {
          // Imperial metallic gold garland shimmer
          float pulse = 0.65 + 0.35 * sin(uTime * 2.6 + vPhase * 8.0);
          col = mix(uColorGold, uColorSparkle, core * 0.55) * (1.18 + 0.38 * pulse);
        }

        gl_FragColor = vec4(col, intensity * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createSnowMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uColor: { value: new THREE.Color(0xfff3d9) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;

      attribute float aSpeed;
      attribute float aPhase;
      attribute float aSize;

      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float fallSpan = 22.0;
        pos.y = mod(pos.y - uTime * aSpeed + 11.0, fallSpan) - 2.0;
        pos.x += sin(uTime * 0.42 + aPhase) * 0.7;
        pos.z += cos(uTime * 0.35 + aPhase * 1.3) * 0.7;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = aSize * uPixelRatio * (175.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;

        float edgeFade = smoothstep(-2.0, 0.8, pos.y) * smoothstep(20.0, 15.0, pos.y);
        vAlpha = 0.52 * edgeFade;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.04, d);
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(235, 185, 82, 0.38)');
  grad.addColorStop(0.32, 'rgba(130, 34, 42, 0.22)');
  grad.addColorStop(0.65, 'rgba(12, 22, 18, 0.32)');
  grad.addColorStop(1, 'rgba(5, 8, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAtmosphericHaloTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(242, 198, 102, 0.42)');
  grad.addColorStop(0.35, 'rgba(196, 132, 48, 0.16)');
  grad.addColorStop(0.65, 'rgba(140, 32, 42, 0.06)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
