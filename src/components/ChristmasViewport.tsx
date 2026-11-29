import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  HandTrackingSnapshot,
  PALETTE_THEMES,
  PaletteThemeId,
  PhotoMemoryItem,
  SceneMode,
} from '../types/christmas';
import {
  createAtmosphericHaloTexture,
  createContactShadowTexture,
  createSnowMaterial,
  createTreeParticleMaterial,
} from '../scene/treeShaders';
import {
  createPedestalBase,
  createPhotoCardEntry,
  createSnowGeometry,
  createStarTopper,
  createTreeElementsRig,
  createTreeParticlesGeometry,
  PhotoCardEntry,
  ScatterInstanceData,
  TreeElementsRig,
} from '../scene/treeDecorations';
import {
  createProceduralPhotoTexture,
  createUploadedPhotoTexture,
} from '../scene/photoTextures';

// Pre-allocated math helpers at module scope (Zero-GC render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3CamForward = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _spherical = new THREE.Spherical();

interface ChristmasViewportProps {
  mode: SceneMode;
  themeId: PaletteThemeId;
  focusedPhotoIndex: number | null;
  onSelectPhoto: (index: number | null) => void;
  memories: PhotoMemoryItem[];
  pendingUploadFiles: File[];
  onUploadsProcessed: (newItems: PhotoMemoryItem[]) => void;
  handSnapshotRef: React.MutableRefObject<HandTrackingSnapshot>;
  onNearestPhotoRequestRef: React.MutableRefObject<(() => number | null) | null>;
}

export default function ChristmasViewport({
  mode,
  themeId,
  focusedPhotoIndex,
  onSelectPhoto,
  memories,
  pendingUploadFiles,
  onUploadsProcessed,
  handSnapshotRef,
  onNearestPhotoRequestRef,
}: ChristmasViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const modeRef = useRef<SceneMode>(mode);
  const themeIdRef = useRef<PaletteThemeId>(themeId);
  const focusedIndexRef = useRef<number | null>(focusedPhotoIndex);
  const onSelectPhotoRef = useRef(onSelectPhoto);

  modeRef.current = mode;
  themeIdRef.current = themeId;
  focusedIndexRef.current = focusedPhotoIndex;
  onSelectPhotoRef.current = onSelectPhoto;

  const sceneHandlesRef = useRef<{
    photoGroup: THREE.Group;
    photoEntries: PhotoCardEntry[];
    maxAnisotropy: number;
    elementsRig: TreeElementsRig;
    particleMat: THREE.ShaderMaterial;
    rebuildPhotoCards: (items: PhotoMemoryItem[], customTexMap: Map<string, THREE.Texture>) => void;
    customTextureMap: Map<string, THREE.Texture>;
  } | null>(null);

  const memoriesRef = useRef<PhotoMemoryItem[]>(memories);
  memoriesRef.current = memories;

  // Process user-uploaded photos dynamically
  useEffect(() => {
    if (pendingUploadFiles.length === 0 || !sceneHandlesRef.current) return;
    const handles = sceneHandlesRef.current;
    let cancelled = false;

    (async () => {
      const createdMemories: PhotoMemoryItem[] = [];
      for (const file of pendingUploadFiles) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const { texture, memory } = await createUploadedPhotoTexture(
            file,
            handles.maxAnisotropy
          );
          if (cancelled) {
            texture.dispose();
            return;
          }
          handles.customTextureMap.set(memory.id, texture);
          createdMemories.push(memory);
        } catch {
          // Ignore malformed files
        }
      }
      if (!cancelled && createdMemories.length > 0) {
        onUploadsProcessed(createdMemories);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pendingUploadFiles, onUploadsProcessed]);

  // Rebuild photo cloud when memories array updates
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles) return;
    handles.rebuildPhotoCards(memories, handles.customTextureMap);
  }, [memories]);

  // Apply palette theme updates to instanced elements
  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles) return;
    const theme = PALETTE_THEMES[themeId];
    const colorMap = {
      green: theme.primaryGreenHex,
      crimson: theme.crimsonHex,
      gold: theme.goldHex,
    };

    const recolor = (mesh: THREE.InstancedMesh, data: ScatterInstanceData[]) => {
      for (let i = 0; i < data.length; i++) {
        _color.setHex(colorMap[data[i].role]);
        mesh.setColorAt(i, _color);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    recolor(handles.elementsRig.matteSpheres.mesh, handles.elementsRig.matteSpheres.data);
    recolor(handles.elementsRig.goldSpheres.mesh, handles.elementsRig.goldSpheres.data);
    recolor(handles.elementsRig.matteCubes.mesh, handles.elementsRig.matteCubes.data);
    recolor(handles.elementsRig.goldCubes.mesh, handles.elementsRig.goldCubes.data);
  }, [themeId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('当前设备无法初始化 WebGL 3D 渲染上下文。');
      return;
    }

    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Scene, Fog & Studio Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080b);
    scene.fog = new THREE.FogExp2(0x05080b, 0.0065);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      120
    );
    camera.position.set(0, 5.2, 14.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 4.5, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.minDistance = 5.5;
    controls.maxDistance = 25;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.57;
    controls.enablePan = false;

    let isUserOrbiting = false;
    const onControlsStart = () => {
      isUserOrbiting = true;
    };
    const onControlsEnd = () => {
      isUserOrbiting = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    // Cinematic Warm Golden & Cool Contrast Lighting
    const hemiLight = new THREE.HemisphereLight(0x88a4c2, 0x0b120e, 0.56);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4ad, 2.55);
    keyLight.position.set(7.5, 14, 9.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb44c, 1.55);
    rimLight.position.set(-8.5, 9, -9.5);
    scene.add(rimLight);

    const crimsonAccentLight = new THREE.PointLight(0xb82230, 1.8, 16, 1.5);
    crimsonAccentLight.position.set(-3.5, 3.2, 3.8);
    scene.add(crimsonAccentLight);

    const coreLight = new THREE.PointLight(0xffcf6e, 3.8, 16, 1.4);
    coreLight.position.set(0, 4.8, 0);
    scene.add(coreLight);

    // Subtle radial golden backdrop halo (kept low so foreground stays crisp)
    const haloTex = createAtmosphericHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.32,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.position.set(0, 4.8, -5.5);
    haloSprite.scale.set(14, 14, 1);
    scene.add(haloSprite);

    // Floor & Contact Shadow
    const floorGeo = new THREE.CircleGeometry(30, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x060a0e,
      roughness: 0.72,
      metalness: 0.22,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactTex = createContactShadowTexture();
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.88,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.004;
    scene.add(contactPlane);

    // Tree Root Group
    const treeWorldGroup = new THREE.Group();
    scene.add(treeWorldGroup);

    const pedestal = createPedestalBase();
    treeWorldGroup.add(pedestal);

    const starTopper = createStarTopper();
    treeWorldGroup.add(starTopper);

    const particleGeo = createTreeParticlesGeometry(13500);
    const particleMat = createTreeParticleMaterial(pixelRatio);
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    treeWorldGroup.add(particlePoints);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const initialTheme = PALETTE_THEMES[themeIdRef.current];
    const elementsRig = createTreeElementsRig(
      maxAnisotropy,
      initialTheme.primaryGreenHex,
      initialTheme.crimsonHex,
      initialTheme.goldHex
    );
    treeWorldGroup.add(elementsRig.matteSpheres.mesh);
    treeWorldGroup.add(elementsRig.goldSpheres.mesh);
    treeWorldGroup.add(elementsRig.matteCubes.mesh);
    treeWorldGroup.add(elementsRig.goldCubes.mesh);
    treeWorldGroup.add(elementsRig.candyCanes.mesh);

    const snowGeo = createSnowGeometry(1600);
    const snowMat = createSnowMaterial(pixelRatio);
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    // Photo Cloud
    const photoGroup = new THREE.Group();
    treeWorldGroup.add(photoGroup);

    const customTextureMap = new Map<string, THREE.Texture>();
    const proceduralTextureCache = new Map<string, THREE.Texture>();
    let photoEntries: PhotoCardEntry[] = [];
    let raycastTargets: THREE.Object3D[] = [];

    const rebuildPhotoCards = (
      items: PhotoMemoryItem[],
      customMap: Map<string, THREE.Texture>
    ) => {
      for (const entry of photoEntries) {
        photoGroup.remove(entry.group);
        entry.frameMat.dispose();
        entry.photoMat.dispose();
      }
      photoEntries = [];
      raycastTargets = [];

      items.forEach((mem, idx) => {
        let tex = customMap.get(mem.id);
        if (!tex) {
          tex = proceduralTextureCache.get(mem.id);
          if (!tex) {
            tex = createProceduralPhotoTexture(mem, idx, maxAnisotropy);
            proceduralTextureCache.set(mem.id, tex);
          }
        }
        const entry = createPhotoCardEntry(mem, tex, idx, items.length);
        photoGroup.add(entry.group);
        photoEntries.push(entry);
        raycastTargets.push(entry.hitMesh);
      });

      if (sceneHandlesRef.current) {
        sceneHandlesRef.current.photoEntries = photoEntries;
      }
    };

    sceneHandlesRef.current = {
      photoGroup,
      photoEntries,
      maxAnisotropy,
      elementsRig,
      particleMat,
      rebuildPhotoCards,
      customTextureMap,
    };

    rebuildPhotoCards(memoriesRef.current, customTextureMap);

    onNearestPhotoRequestRef.current = () => {
      if (photoEntries.length === 0) return null;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < photoEntries.length; i++) {
        photoEntries[i].group.getWorldPosition(_vec3A);
        const d = _vec3A.distanceToSquared(camera.position);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    // Cinematic Post-Processing (GPU only)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(container.clientWidth, container.clientHeight),
        0.38, // Refined selective bloom without misty wash
        0.28, // Tight crisp halo radius
        0.86  // High threshold so only brightest gold speculars & star glow
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    // Raycasting
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let hoveredPhotoIdx: number | null = null;
    let lastHoverCheck = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;

    const updatePointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      updatePointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        hoveredPhotoIdx = hits[0].object.userData.photoIndex as number;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredPhotoIdx = null;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return;

      updatePointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.photoIndex as number;
        onSelectPhotoRef.current(focusedIndexRef.current === idx ? null : idx);
      } else if (focusedIndexRef.current !== null) {
        onSelectPhotoRef.current(null);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    let currentMorph = 0;
    let spinAngle = 0;
    let spinVelocity = 0.16;
    const currentGreen = new THREE.Color(initialTheme.primaryGreenHex);
    const currentSecGreen = new THREE.Color(initialTheme.secondaryGreenHex);
    const currentGold = new THREE.Color(initialTheme.goldHex);
    const currentCrimson = new THREE.Color(initialTheme.crimsonHex);
    const currentSparkle = new THREE.Color(initialTheme.sparkleHex);
    const cardFocusWeights = new Float32Array(64);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateInstancedRig = (
      mesh: THREE.InstancedMesh,
      data: ScatterInstanceData[],
      morph: number,
      elapsed: number
    ) => {
      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        _vec3A.lerpVectors(d.treePos, d.scatterPos, morph);
        // Unordered floating drift when scattered
        const floatAmp = 0.03 + morph * 0.24;
        _vec3A.x += Math.sin(elapsed * 0.8 + d.phase) * floatAmp;
        _vec3A.y += Math.cos(elapsed * 0.95 + d.phase * 1.3) * floatAmp;
        _vec3A.z += Math.sin(elapsed * 0.72 + d.phase * 1.7) * floatAmp;

        _quatA.slerpQuaternions(d.treeQuat, d.scatterQuat, morph);
        if (morph > 0.05) {
          _quatB.setFromAxisAngle(d.tumbleAxis, elapsed * d.tumbleSpeed * morph);
          _quatA.multiply(_quatB);
        }

        _dummy.position.copy(_vec3A);
        _dummy.quaternion.copy(_quatA);
        _dummy.scale.setScalar(d.scale * (1 + morph * 0.14));
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      const activeMode = modeRef.current;
      // Both 'scattered' and 'zoomed' keep the background in scattered state (morph = 1.0)
      const targetMorph = activeMode === 'assembled' ? 0.0 : 1.0;
      currentMorph = THREE.MathUtils.damp(currentMorph, targetMorph, 3.4, delta);

      // Update theme colors smoothly
      const targetTheme = PALETTE_THEMES[themeIdRef.current];
      _color.setHex(targetTheme.primaryGreenHex);
      currentGreen.lerp(_color, 1 - Math.exp(-4.5 * delta));
      _color.setHex(targetTheme.secondaryGreenHex);
      currentSecGreen.lerp(_color, 1 - Math.exp(-4.5 * delta));
      _color.setHex(targetTheme.goldHex);
      currentGold.lerp(_color, 1 - Math.exp(-4.5 * delta));
      _color.setHex(targetTheme.crimsonHex);
      currentCrimson.lerp(_color, 1 - Math.exp(-4.5 * delta));
      _color.setHex(targetTheme.sparkleHex);
      currentSparkle.lerp(_color, 1 - Math.exp(-4.5 * delta));

      particleMat.uniforms.uColorPrimary.value.copy(currentGreen);
      particleMat.uniforms.uColorSecondary.value.copy(currentSecGreen);
      particleMat.uniforms.uColorGold.value.copy(currentGold);
      particleMat.uniforms.uColorCrimson.value.copy(currentCrimson);
      particleMat.uniforms.uColorSparkle.value.copy(currentSparkle);
      particleMat.uniforms.uTime.value = elapsed;
      particleMat.uniforms.uMorph.value = currentMorph;
      snowMat.uniforms.uTime.value = elapsed;

      // Hand tracking rotation & spherical camera angle adjustment
      const hand = handSnapshotRef.current;
      let targetSpinVel = activeMode === 'zoomed' ? 0.03 : 0.16;
      if (hand.detected && activeMode === 'scattered') {
        targetSpinVel = -hand.palmX * 1.15 - hand.handRoll * 1.1;
      } else if (hand.detected && activeMode === 'assembled' && hand.gesture === 'none') {
        targetSpinVel = -hand.palmX * 0.75;
      }
      spinVelocity = THREE.MathUtils.damp(spinVelocity, targetSpinVel, 4.0, delta);
      spinAngle += spinVelocity * delta;
      treeWorldGroup.rotation.y = spinAngle;

      const targetTiltX =
        hand.detected && activeMode === 'scattered' ? hand.palmY * 0.14 : 0;
      treeWorldGroup.rotation.x = THREE.MathUtils.damp(
        treeWorldGroup.rotation.x,
        targetTiltX,
        3.5,
        delta
      );

      // Smoothly adjust camera spherical orbit angle based on hand movement & rotation in scattered state
      if (!isUserOrbiting && hand.detected && activeMode === 'scattered') {
        _vec3A.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_vec3A);
        const azimuthImpulse = (-hand.palmX * 0.55 - hand.handRoll * 0.75) * delta;
        _spherical.theta += azimuthImpulse;
        const targetPhi = THREE.MathUtils.clamp(1.24 - hand.palmY * 0.42, 0.45, 1.72);
        _spherical.phi = THREE.MathUtils.damp(_spherical.phi, targetPhi, 3.2, delta);
        _spherical.radius = THREE.MathUtils.damp(_spherical.radius, 15.6, 2.5, delta);
        _vec3A.setFromSpherical(_spherical).add(controls.target);
        camera.position.copy(_vec3A);
        camera.lookAt(controls.target);
      } else if (!isUserOrbiting && !hand.detected) {
        _vec3A.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_vec3A);
        const targetDist = activeMode === 'assembled' ? 14.2 : activeMode === 'scattered' ? 15.6 : 14.6;
        _spherical.radius = THREE.MathUtils.damp(_spherical.radius, targetDist, 2.2, delta);
        _vec3A.setFromSpherical(_spherical).add(controls.target);
        camera.position.copy(_vec3A);
      }

      // Lighting, halo & topper animation
      coreLight.intensity =
        THREE.MathUtils.lerp(3.6, 5.0, currentMorph) + Math.sin(elapsed * 2.1) * 0.3;
      haloMat.opacity =
        THREE.MathUtils.lerp(0.28, 0.42, currentMorph) + Math.sin(elapsed * 1.4) * 0.04;

      starTopper.rotation.y = elapsed * 0.55;
      starTopper.position.y =
        THREE.MathUtils.lerp(9.7, 8.8, currentMorph) + Math.sin(elapsed * 1.6) * 0.1;
      starTopper.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.25, currentMorph));
      pedestal.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.65, currentMorph));

      // Update all 5 element rigs (Spheres, Cubes, Candy Canes)
      updateInstancedRig(elementsRig.matteSpheres.mesh, elementsRig.matteSpheres.data, currentMorph, elapsed);
      updateInstancedRig(elementsRig.goldSpheres.mesh, elementsRig.goldSpheres.data, currentMorph, elapsed);
      updateInstancedRig(elementsRig.matteCubes.mesh, elementsRig.matteCubes.data, currentMorph, elapsed);
      updateInstancedRig(elementsRig.goldCubes.mesh, elementsRig.goldCubes.data, currentMorph, elapsed);
      updateInstancedRig(elementsRig.candyCanes.mesh, elementsRig.candyCanes.data, currentMorph, elapsed);

      // Compute foreground focus point for zoomed photo state
      const activeFocusIdx = activeMode === 'zoomed' ? focusedIndexRef.current : null;
      camera.getWorldDirection(_vec3CamForward);
      _vec3B.copy(camera.position).addScaledVector(_vec3CamForward, 3.25);
      treeWorldGroup.updateMatrixWorld();
      treeWorldGroup.worldToLocal(_vec3B);

      // Update Photo Cloud cards
      for (let i = 0; i < photoEntries.length; i++) {
        const entry = photoEntries[i];
        const isFocused = activeFocusIdx === i;
        const isHovered = hoveredPhotoIdx === i;

        const targetWeight = isFocused ? 1.0 : 0.0;
        cardFocusWeights[i] = THREE.MathUtils.damp(
          cardFocusWeights[i] ?? 0,
          targetWeight,
          6.5,
          delta
        );
        const fw = cardFocusWeights[i];

        _vec3A.lerpVectors(entry.treePos, entry.scatterPos, currentMorph);
        const floatAmp = 0.05 + currentMorph * 0.22;
        _vec3A.x += Math.sin(elapsed * 0.85 + entry.phase) * floatAmp;
        _vec3A.y += Math.cos(elapsed * 0.92 + entry.phase * 1.4) * floatAmp;
        _vec3A.z += Math.sin(elapsed * 0.75 + entry.phase * 1.8) * floatAmp;

        _quatA.slerpQuaternions(entry.treeQuat, entry.scatterQuat, currentMorph);
        if (currentMorph > 0.05 && fw < 0.5) {
          _quatB.setFromAxisAngle(entry.tumbleAxis, Math.sin(elapsed * 0.4 + entry.phase) * 0.25 * currentMorph);
          _quatA.multiply(_quatB);
        }

        if (fw > 0.002) {
          _vec3A.lerp(_vec3B, fw);
          _mat4.lookAt(camera.position, entry.group.getWorldPosition(_vec3CamForward), _up);
          const worldLookQuat = new THREE.Quaternion().setFromRotationMatrix(_mat4);
          const parentWorldQuat = new THREE.Quaternion();
          treeWorldGroup.getWorldQuaternion(parentWorldQuat);
          parentWorldQuat.invert().multiply(worldLookQuat);
          _quatA.slerp(parentWorldQuat, fw);
        }

        entry.group.position.copy(_vec3A);
        entry.group.quaternion.copy(_quatA);

        const baseScale = THREE.MathUtils.lerp(0.88, 1.12, currentMorph);
        const hoverBoost = isHovered && !isFocused ? 1.14 : 1.0;
        entry.group.scale.setScalar(THREE.MathUtils.lerp(baseScale * hoverBoost, 1.85, fw));

        entry.frameMat.emissive.setHex(isFocused || isHovered ? 0x7d5818 : 0x3b2708);
        entry.frameMat.emissiveIntensity = isFocused ? 0.9 : isHovered ? 0.5 : 0.2;
      }

      if (!isSoftwareGl) {
        controls.update();
      }

      if (composer && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactTex.dispose();
      contactPlane.geometry.dispose();
      (contactPlane.material as THREE.Material).dispose();
      haloTex.dispose();
      haloMat.dispose();

      elementsRig.matteSpheres.mesh.geometry.dispose();
      (elementsRig.matteSpheres.mesh.material as THREE.Material).dispose();
      (elementsRig.goldSpheres.mesh.material as THREE.Material).dispose();
      elementsRig.matteCubes.mesh.geometry.dispose();
      (elementsRig.matteCubes.mesh.material as THREE.Material).dispose();
      (elementsRig.goldCubes.mesh.material as THREE.Material).dispose();
      elementsRig.candyCanes.mesh.geometry.dispose();
      (elementsRig.candyCanes.mesh.material as THREE.Material).dispose();
      elementsRig.candyCanes.texture.dispose();

      envTarget.dispose();
      proceduralTextureCache.forEach((t) => t.dispose());
      customTextureMap.forEach((t) => t.dispose());
      for (const entry of photoEntries) {
        entry.frameMat.dispose();
        entry.photoMat.dispose();
      }

      if (composer) composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneHandlesRef.current = null;
    };
  }, [handSnapshotRef, onNearestPhotoRequestRef]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length > 0) {
      // Pass dropped files through parent by triggering custom event or handling via callback
      window.dispatchEvent(new CustomEvent('christmas-upload-files', { detail: files }));
    }
  };

  if (webglError || contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#05080b] text-[#f3efe6] px-6 text-center">
        <p className="font-display text-3xl mb-2">3D 渲染场景暂不可用</p>
        <p className="text-sm text-[#9aa6b8] max-w-md">
          {webglError ?? 'WebGL 渲染上下文已断开，请刷新页面或重新启用硬件加速后重试。'}
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div ref={mountRef} className="w-full h-full" />
      {dragOver && (
        <div className="absolute inset-4 z-40 rounded-2xl border-2 border-dashed border-[#e7bd63] bg-[#060a0e]/80 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="font-display text-3xl text-[#f3efe6]">松开即可将照片加入 3D 照片云</p>
            <p className="text-xs text-[#e7bd63] mt-1">支持同时拖入多张 JPG / PNG / WebP 图片</p>
          </div>
        </div>
      )}
    </div>
  );
}
