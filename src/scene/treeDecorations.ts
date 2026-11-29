import * as THREE from 'three';
import { PhotoMemoryItem } from '../types/christmas';

export interface ScatterInstanceData {
  treePos: THREE.Vector3;
  treeQuat: THREE.Quaternion;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  tumbleAxis: THREE.Vector3;
  tumbleSpeed: number;
  scale: number;
  phase: number;
  role: 'green' | 'crimson' | 'gold';
}

export interface PhotoCardEntry {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  frameMat: THREE.MeshStandardMaterial;
  photoMat: THREE.MeshStandardMaterial;
  memory: PhotoMemoryItem;
  index: number;
  treePos: THREE.Vector3;
  treeQuat: THREE.Quaternion;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  tumbleAxis: THREE.Vector3;
  phase: number;
}

function randomScatterPosition(minR = 2.2, maxR = 10.5): THREE.Vector3 {
  const u = Math.random();
  const v = Math.random();
  const theta = u * 2.0 * Math.PI;
  const phi = Math.acos(2.0 * v - 1.0);
  const r = minR + Math.cbrt(Math.random()) * (maxR - minR);
  return new THREE.Vector3(
    r * Math.sin(phi) * Math.cos(theta) * 1.15,
    4.6 + r * Math.cos(phi) * 0.65 + (Math.random() - 0.5) * 1.6,
    r * Math.sin(phi) * Math.sin(theta) * 1.15
  );
}

export function createTreeParticlesGeometry(count = 13500): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const scatterPositions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const kinds = new Float32Array(count);

  const treeHeight = 8.5;
  const baseY = 0.82;
  const maxRadius = 3.55;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const t = i / count;
    const mod = i % 16;

    let yNorm: number;
    let angle: number;
    let radius: number;

    if (mod === 0 || mod === 8) {
      // Spiral golden garland lights
      yNorm = Math.pow(t, 0.88);
      angle = yNorm * Math.PI * 16.0 + (mod === 8 ? Math.PI : 0);
      const coneR = maxRadius * (1 - yNorm * 0.94);
      radius = coneR * 1.03 + (Math.random() - 0.5) * 0.14;
      kinds[i] = 1.0; // metallic gold garland
      sizes[i] = 0.36 + Math.random() * 0.28;
    } else if (mod === 4) {
      // Christmas crimson accent lights
      yNorm = Math.random();
      angle = Math.random() * Math.PI * 2;
      const coneR = maxRadius * (1 - yNorm * 0.92);
      radius = coneR * (0.72 + Math.random() * 0.34);
      kinds[i] = 2.0; // crimson glow
      sizes[i] = 0.32 + Math.random() * 0.28;
    } else if (mod === 12) {
      // Bright champagne/gold sparkle
      yNorm = Math.random();
      angle = Math.random() * Math.PI * 2;
      const coneR = maxRadius * (1 - yNorm * 0.92);
      radius = coneR * (0.75 + Math.random() * 0.42);
      kinds[i] = 3.0;
      sizes[i] = 0.38 + Math.random() * 0.34;
    } else {
      // Dense matte evergreen foliage silhouette
      yNorm = 1 - Math.sqrt(1 - Math.random());
      angle = i * goldenAngle + (Math.random() - 0.5) * 0.38;
      const tierCount = 7.0;
      const tierWave = 0.85 + 0.18 * Math.sin(yNorm * Math.PI * tierCount * 2.0);
      const coneR = maxRadius * (1 - yNorm * 0.93) * tierWave;
      const radialFill = 0.32 + 0.68 * Math.sqrt(Math.random());
      radius = coneR * radialFill;
      kinds[i] = 0.0; // matte green
      sizes[i] = 0.22 + Math.random() * 0.22;
    }

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = baseY + yNorm * treeHeight;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    // Unordered 3D floating scatter coordinates
    const sp = randomScatterPosition(1.8, 11.2);
    scatterPositions[i * 3] = sp.x;
    scatterPositions[i * 3 + 1] = sp.y;
    scatterPositions[i * 3 + 2] = sp.z;

    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPositions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
  return geometry;
}

export function createSnowGeometry(count = 1600): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 28;
    positions[i * 3 + 1] = Math.random() * 22 - 2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    speeds[i] = 0.4 + Math.random() * 0.85;
    phases[i] = Math.random() * Math.PI * 2;
    sizes[i] = 0.14 + Math.random() * 0.24;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

/**
 * Composite 5-part Golden North Star Topper
 */
export function createStarTopper(): THREE.Group {
  const group = new THREE.Group();

  const starShape = new THREE.Shape();
  const points = 5;
  const outerR = 0.62;
  const innerR = 0.25;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  starGeo.center();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf76,
    emissive: 0xd4942a,
    emissiveIntensity: 0.85,
    metalness: 0.94,
    roughness: 0.14,
  });
  const starMesh = new THREE.Mesh(starGeo, goldMat);
  group.add(starMesh);

  const crystalGeo = new THREE.OctahedronGeometry(0.2, 0);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e2,
    emissive: 0xffe49c,
    emissiveIntensity: 1.5,
    metalness: 0.2,
    roughness: 0.06,
  });
  const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
  crystalMesh.position.z = 0.02;
  group.add(crystalMesh);

  const collarPoints = [
    new THREE.Vector2(0.03, -0.62),
    new THREE.Vector2(0.14, -0.56),
    new THREE.Vector2(0.08, -0.45),
    new THREE.Vector2(0.12, -0.36),
    new THREE.Vector2(0.04, -0.28),
  ];
  const collarGeo = new THREE.LatheGeometry(collarPoints, 24);
  const brushedBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b05b,
    metalness: 0.9,
    roughness: 0.36,
  });
  group.add(new THREE.Mesh(collarGeo, brushedBrassMat));

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf7db94,
    emissive: 0xb37c24,
    emissiveIntensity: 0.55,
    metalness: 0.95,
    roughness: 0.12,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.016, 12, 64), ringMat);
  ring1.rotation.x = Math.PI * 0.34;
  ring1.rotation.y = Math.PI * 0.18;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.012, 12, 64), ringMat);
  ring2.rotation.x = -Math.PI * 0.28;
  ring2.rotation.z = Math.PI * 0.22;
  group.add(ring2);

  group.position.set(0, 9.7, 0);
  return group;
}

/**
 * Composite 4-part grounded plinth & tree trunk (bottom-center pivot at y = 0)
 */
export function createPedestalBase(): THREE.Group {
  const group = new THREE.Group();

  const plinthPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.62, 0.0),
    new THREE.Vector2(1.62, 0.14),
    new THREE.Vector2(1.36, 0.22),
    new THREE.Vector2(1.16, 0.24),
    new THREE.Vector2(1.08, 0.44),
    new THREE.Vector2(0.8, 0.5),
    new THREE.Vector2(0.46, 0.52),
    new THREE.Vector2(0.0, 0.52),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 48);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x101814, // Deep matte evergreen-obsidian slate
    metalness: 0.18,
    roughness: 0.72,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = true;
  group.add(plinthMesh);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe3ba62,
    emissive: 0x5c4012,
    emissiveIntensity: 0.25,
    metalness: 0.94,
    roughness: 0.18,
  });
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.028, 16, 64), brassMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.22;
  group.add(trimRing);

  const upperCollar = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.024, 16, 48), brassMat);
  upperCollar.rotation.x = Math.PI / 2;
  upperCollar.position.y = 0.52;
  group.add(upperCollar);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.38, 1.55, 18);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x2b1b13,
    metalness: 0.04,
    roughness: 0.9,
  });
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.position.y = 1.18;
  trunkMesh.castShadow = true;
  group.add(trunkMesh);

  return group;
}

/**
 * Create diagonal red-white-gold candy stripe texture for Candy Canes
 */
export function createCandyCaneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base warm porcelain white
  ctx.fillStyle = '#f8f2e6';
  ctx.fillRect(0, 0, size, size);

  // Diagonal repeating stripes
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(Math.PI / 4);
  for (let x = -size * 2; x < size * 2; x += 64) {
    // Rich Christmas crimson band
    ctx.fillStyle = '#b31b28';
    ctx.fillRect(x, -size * 2, 26, size * 4);
    // Thin metallic gold pinstripe beside crimson
    ctx.fillStyle = '#e5bc5e';
    ctx.fillRect(x + 28, -size * 2, 5, size * 4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a curved J-hook 3D Candy Cane geometry
 */
export function createCandyCaneGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.32, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.02, 0.24, 0),
    new THREE.Vector3(0.11, 0.31, 0),
    new THREE.Vector3(0.21, 0.24, 0),
    new THREE.Vector3(0.22, 0.12, 0),
  ]);
  return new THREE.TubeGeometry(curve, 28, 0.042, 12, false);
}

/**
 * Create subtly beveled Cube geometry for gift boxes / geometric tree blocks
 */
export function createBeveledCubeGeometry(): THREE.BufferGeometry {
  const s = 0.14;
  const shape = new THREE.Shape();
  const r = 0.025;
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: s * 1.8,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function buildConePositions(
  count: number,
  phaseOffset: number,
  radiusBias: number,
  roles: ('green' | 'crimson' | 'gold')[]
): ScatterInstanceData[] {
  const data: ScatterInstanceData[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const yNorm = 0.05 + t * 0.87;
    const angle = i * goldenAngle * 1.9 + phaseOffset;
    const coneR = 3.35 * (1 - yNorm * 0.92);
    const r = coneR * (radiusBias + (Math.random() - 0.5) * 0.24);

    const treePos = new THREE.Vector3(
      Math.cos(angle) * r,
      0.92 + yNorm * 8.15,
      Math.sin(angle) * r
    );

    dummy.rotation.set(
      (Math.random() - 0.5) * 0.45,
      angle + Math.random() * 0.6,
      (Math.random() - 0.5) * 0.45
    );
    const treeQuat = dummy.quaternion.clone();

    const scatterPos = randomScatterPosition(2.4, 10.6);
    dummy.rotation.set(
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2
    );
    const scatterQuat = dummy.quaternion.clone();

    const tumbleAxis = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).normalize();

    data.push({
      treePos,
      treeQuat,
      scatterPos,
      scatterQuat,
      tumbleAxis,
      tumbleSpeed: 0.25 + Math.random() * 0.65,
      scale: 0.78 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
      role: roles[i % roles.length],
    });
  }
  return data;
}

export interface TreeElementsRig {
  matteSpheres: { mesh: THREE.InstancedMesh; data: ScatterInstanceData[] };
  goldSpheres: { mesh: THREE.InstancedMesh; data: ScatterInstanceData[] };
  matteCubes: { mesh: THREE.InstancedMesh; data: ScatterInstanceData[] };
  goldCubes: { mesh: THREE.InstancedMesh; data: ScatterInstanceData[] };
  candyCanes: { mesh: THREE.InstancedMesh; data: ScatterInstanceData[]; texture: THREE.CanvasTexture };
}

export function createTreeElementsRig(
  maxAnisotropy: number,
  greenHex: number,
  crimsonHex: number,
  goldHex: number
): TreeElementsRig {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const populate = (
    mesh: THREE.InstancedMesh,
    data: ScatterInstanceData[],
    colorMap: Record<'green' | 'crimson' | 'gold', number>
  ) => {
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      dummy.position.copy(d.treePos);
      dummy.quaternion.copy(d.treeQuat);
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHex(colorMap[d.role]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.computeBoundingSphere();
  };

  const colorMap = { green: greenHex, crimson: crimsonHex, gold: goldHex };

  // 1. Satin Green & Christmas Red Spheres
  const sphereGeo = new THREE.SphereGeometry(0.135, 24, 18);
  const matteSphereMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.16,
    envMapIntensity: 1.25,
  });
  const matteSphereCount = 115;
  const matteSphereData = buildConePositions(matteSphereCount, 0.2, 0.88, ['green', 'crimson', 'green', 'crimson']);
  const matteSphereMesh = new THREE.InstancedMesh(sphereGeo, matteSphereMat, matteSphereCount);
  populate(matteSphereMesh, matteSphereData, colorMap);

  // 2. High-Luster Metallic Gold Spheres
  const goldSphereMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x452c08,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.96,
    envMapIntensity: 1.35,
  });
  const goldSphereCount = 95;
  const goldSphereData = buildConePositions(goldSphereCount, 1.4, 0.95, ['gold']);
  const goldSphereMesh = new THREE.InstancedMesh(sphereGeo, goldSphereMat, goldSphereCount);
  populate(goldSphereMesh, goldSphereData, colorMap);

  // 3. Satin Green & Christmas Red Beveled Cubes
  const cubeGeo = createBeveledCubeGeometry();
  const matteCubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.14,
    envMapIntensity: 1.25,
  });
  const matteCubeCount = 72;
  const matteCubeData = buildConePositions(matteCubeCount, 2.3, 0.86, ['crimson', 'green']);
  const matteCubeMesh = new THREE.InstancedMesh(cubeGeo, matteCubeMat, matteCubeCount);
  populate(matteCubeMesh, matteCubeData, colorMap);

  // 4. Metallic Gold Beveled Cubes
  const goldCubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x3b2506,
    emissiveIntensity: 0.2,
    roughness: 0.13,
    metalness: 0.95,
    envMapIntensity: 1.35,
  });
  const goldCubeCount = 54;
  const goldCubeData = buildConePositions(goldCubeCount, 3.1, 0.92, ['gold']);
  const goldCubeMesh = new THREE.InstancedMesh(cubeGeo, goldCubeMat, goldCubeCount);
  populate(goldCubeMesh, goldCubeData, colorMap);

  // 5. Candy Canes (48 instances)
  const caneGeo = createCandyCaneGeometry();
  const caneTex = createCandyCaneTexture(maxAnisotropy);
  const caneMat = new THREE.MeshStandardMaterial({
    map: caneTex,
    roughness: 0.26,
    metalness: 0.14,
  });
  const caneCount = 48;
  const caneData = buildConePositions(caneCount, 0.85, 0.98, ['crimson']);
  const caneMesh = new THREE.InstancedMesh(caneGeo, caneMat, caneCount);
  for (let i = 0; i < caneData.length; i++) {
    const d = caneData[i];
    d.scale = 0.88 + Math.random() * 0.35;
    dummy.position.copy(d.treePos);
    dummy.quaternion.copy(d.treeQuat);
    dummy.scale.setScalar(d.scale);
    dummy.updateMatrix();
    caneMesh.setMatrixAt(i, dummy.matrix);
  }
  caneMesh.instanceMatrix.needsUpdate = true;
  caneMesh.frustumCulled = false;
  caneMesh.computeBoundingSphere();

  return {
    matteSpheres: { mesh: matteSphereMesh, data: matteSphereData },
    goldSpheres: { mesh: goldSphereMesh, data: goldSphereData },
    matteCubes: { mesh: matteCubeMesh, data: matteCubeData },
    goldCubes: { mesh: goldCubeMesh, data: goldCubeData },
    candyCanes: { mesh: caneMesh, data: caneData, texture: caneTex },
  };
}

/**
 * Build a 3-part gilded framed 3D photo card (`THREE.Group`)
 */
export function createPhotoCardEntry(
  memory: PhotoMemoryItem,
  texture: THREE.Texture,
  index: number,
  total: number
): PhotoCardEntry {
  const group = new THREE.Group();

  const cardW = 0.9;
  const cardH = 1.12;

  // 1. Metallic gold bevel frame
  const frameGeo = new THREE.BoxGeometry(cardW + 0.065, cardH + 0.065, 0.026);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xe6be63,
    emissive: 0x3b2708,
    emissiveIntensity: 0.2,
    metalness: 0.92,
    roughness: 0.2,
  });
  group.add(new THREE.Mesh(frameGeo, frameMat));

  // 2. Photo front plane
  const photoGeo = new THREE.PlaneGeometry(cardW, cardH);
  const photoMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.42,
    metalness: 0.04,
    emissive: 0x111111,
    emissiveIntensity: 0.2,
  });
  const photoMesh = new THREE.Mesh(photoGeo, photoMat);
  photoMesh.position.z = 0.016;
  photoMesh.userData.photoIndex = index;
  photoMesh.layers.enable(1);
  group.add(photoMesh);

  // 3. Matte crimson/obsidian card back
  const backGeo = new THREE.PlaneGeometry(cardW, cardH);
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x241216,
    roughness: 0.8,
    metalness: 0.1,
  });
  const backMesh = new THREE.Mesh(backGeo, backMat);
  backMesh.position.z = -0.016;
  backMesh.rotation.y = Math.PI;
  backMesh.userData.photoIndex = index;
  backMesh.layers.enable(1);
  group.add(backMesh);

  // Tree cone spiral placement (合拢态)
  const t = (index + 0.5) / Math.max(total, 1);
  const yNorm = 0.1 + t * 0.76;
  const treeAngle = index * 2.399963;
  const treeR = 3.65 * (1 - yNorm * 0.84) + 0.5;
  const treePos = new THREE.Vector3(
    Math.cos(treeAngle) * treeR,
    1.28 + yNorm * 7.65,
    Math.sin(treeAngle) * treeR
  );

  const up = new THREE.Vector3(0, 1, 0);
  const lookMatrix = new THREE.Matrix4().lookAt(
    new THREE.Vector3(treePos.x, treePos.y + 0.45, treePos.z),
    new THREE.Vector3(0, treePos.y, 0),
    up
  );
  const treeQuat = new THREE.Quaternion().setFromRotationMatrix(lookMatrix);

  // Unordered 3D floating scatter placement (散开态)
  const scatterAngle = (index / Math.max(total, 1)) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
  const scatterR = 3.6 + Math.random() * 5.2;
  const scatterPos = new THREE.Vector3(
    Math.cos(scatterAngle) * scatterR,
    2.2 + Math.random() * 5.6,
    Math.sin(scatterAngle) * scatterR
  );

  const dummy = new THREE.Object3D();
  dummy.rotation.set(
    (Math.random() - 0.5) * 0.55,
    scatterAngle + (Math.random() - 0.5) * 1.2,
    (Math.random() - 0.5) * 0.35
  );
  const scatterQuat = dummy.quaternion.clone();

  const tumbleAxis = new THREE.Vector3(
    Math.random() - 0.5,
    Math.random() - 0.5,
    Math.random() - 0.5
  ).normalize();

  group.position.copy(treePos);
  group.quaternion.copy(treeQuat);

  return {
    group,
    hitMesh: photoMesh,
    frameMat,
    photoMat,
    memory,
    index,
    treePos,
    treeQuat,
    scatterPos,
    scatterQuat,
    tumbleAxis,
    phase: Math.random() * Math.PI * 2,
  };
}
