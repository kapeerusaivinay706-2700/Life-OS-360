import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ArrowRight, Bot, Box, Upload, User, UserCheck, Volume2, VolumeX } from 'lucide-react';
import type { AriaAvatarMode, AriaState } from '../../types/lifeos';

interface AriaAvatar3DProps {
  ariaState: AriaState;
  avatarMode: AriaAvatarMode;
  onAvatarModeChange: (mode: AriaAvatarMode) => void;
  speechPulse: number;
  audioLevel?: number;
  voiceEnabled?: boolean;
  onToggleVoiceOutput?: () => void;
  onTestAudio?: () => void;
  latestReply?: string;
  latestEngine?: string;
  onOpenChat?: () => void;
  compact?: boolean;
}

interface GlbInspectionReport {
  fileName: string;
  clipNames: string[];
  boneCount: number;
  morphTargets: string[];
  hasFacialRig: boolean;
}

const ARIA_PORTRAIT_URL = '/assets/aistudio/Screenshot_2026-11-26_134841_4c3bf38e.png';

const _vec3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const AriaAvatar3D: React.FC<AriaAvatar3DProps> = ({
  ariaState,
  avatarMode,
  onAvatarModeChange,
  speechPulse,
  audioLevel = 0,
  voiceEnabled = true,
  onToggleVoiceOutput,
  onTestAudio,
  latestReply,
  latestEngine,
  onOpenChat,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<AriaState>(ariaState);
  const pulseRef = useRef<number>(speechPulse);
  const customGroupRef = useRef<THREE.Group | null>(null);
  const proceduralGroupRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const morphMeshesRef = useRef<THREE.Mesh[]>([]);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [glbReport, setGlbReport] = useState<GlbInspectionReport | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);

  useEffect(() => {
    stateRef.current = ariaState;
  }, [ariaState]);

  useEffect(() => {
    pulseRef.current = speechPulse;
  }, [speechPulse]);

  useEffect(() => {
    if (avatarMode !== '3d' || webglUnavailable) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 300);
    renderer.setSize(initialW, initialH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x060b17);
    scene.fog = new THREE.FogExp2(0x060b17, 0.085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(32, initialW / initialH, 0.1, 40);
    camera.position.set(0, 1.32, 1.68);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.22, 0);
    controls.enablePan = false;
    controls.minDistance = 1.15;
    controls.maxDistance = 3.2;
    controls.minPolarAngle = Math.PI * 0.28;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.update();

    // 3-Point Studio Lighting (Warm Key + Cool Fill + Cyan Holographic Rim)
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x090f1e, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.2);
    keyLight.position.set(2.2, 3.2, 2.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2.5;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 2.1);
    rimLight.position.set(-2.4, 2.2, -1.8);
    scene.add(rimLight);

    const corePoint = new THREE.PointLight(0x22d3ee, 1.4, 5, 2);
    corePoint.position.set(0, 1.1, 1.1);
    scene.add(corePoint);

    // Materials
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6c7b8,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.12,
      clearcoatRoughness: 0.55,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1b2434,
      roughness: 0.36,
      metalness: 0.25,
    });
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x0d1526,
      roughness: 0.58,
      metalness: 0.42,
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.24,
      metalness: 0.88,
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.15,
      metalness: 0.2,
    });
    const eyeDarkMat = new THREE.MeshStandardMaterial({
      color: 0x050a14,
      roughness: 0.1,
      metalness: 0.1,
    });
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.2,
    });
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xb97a78,
      roughness: 0.45,
      metalness: 0.05,
    });

    // Holographic Stage Pedestal & Orbital Rings
    const stageGroup = new THREE.Group();
    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.014, 12, 48),
      cyanGlowMat
    );
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.44;
    stageGroup.add(ringOuter);

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.018, 12, 48),
      titaniumMat
    );
    ringInner.rotation.x = Math.PI / 2;
    ringInner.position.y = 0.46;
    stageGroup.add(ringInner);

    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.62, 0.06, 32),
      suitMat
    );
    baseDisc.position.y = 0.43;
    stageGroup.add(baseDisc);

    // Floating Particle Halo (InstancedMesh)
    const particleCount = 48;
    const pGeo = new THREE.OctahedronGeometry(0.012, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    particles.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const particleAngles = new Float32Array(particleCount);
    const particleRadii = new Float32Array(particleCount);
    const particleHeights = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      particleAngles[i] = (i / particleCount) * Math.PI * 2;
      particleRadii[i] = 0.72 + (i % 5) * 0.14;
      particleHeights[i] = 0.55 + ((i * 7) % 13) * 0.11;
    }
    stageGroup.add(particles);
    scene.add(stageGroup);

    // Composite Waist-Upwards Articulated Humanoid Rig (ARIA)
    const ariaRoot = new THREE.Group();
    proceduralGroupRef.current = ariaRoot;

    // Torso Group (breathable)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.88, 0);
    ariaRoot.add(torsoGroup);

    // Waist & Ribcage Lathe Silhouette
    const torsoPoints = [
      new THREE.Vector2(0.15, -0.42),
      new THREE.Vector2(0.135, -0.22),
      new THREE.Vector2(0.17, 0.02),
      new THREE.Vector2(0.185, 0.16),
      new THREE.Vector2(0.12, 0.25),
      new THREE.Vector2(0.068, 0.28),
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoPoints, 28), suitMat);
    torsoMesh.scale.set(1.18, 1, 0.72);
    torsoGroup.add(torsoMesh);

    // Chest armor accent & glowing neural core
    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.135, 0.19, 20),
      titaniumMat
    );
    chestPlate.scale.set(1.12, 1, 0.68);
    chestPlate.position.set(0, 0.1, 0.02);
    torsoGroup.add(chestPlate);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), cyanGlowMat);
    chestCore.scale.set(1, 1.35, 0.45);
    chestCore.position.set(0, 0.12, 0.128);
    torsoGroup.add(chestCore);

    // Futuristic Halo Collar
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 12, 32), titaniumMat);
    collarRing.rotation.x = Math.PI * 0.44;
    collarRing.position.set(0, 0.26, -0.01);
    torsoGroup.add(collarRing);

    const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.005, 8, 32), cyanGlowMat);
    collarGlow.rotation.x = Math.PI * 0.44;
    collarGlow.position.set(0, 0.266, -0.005);
    torsoGroup.add(collarGlow);

    // Neck + Head Pivot
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.12, 20), suitMat);
    neck.position.set(0, 0.31, 0);
    torsoGroup.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.46, 0.01);
    torsoGroup.add(headPivot);

    // Sculpted Cranium & Jaw
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.128, 28, 24), skinMat);
    headMesh.scale.set(0.88, 1.08, 0.96);
    headPivot.add(headMesh);

    const jawMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.056, 0.095, 20), skinMat);
    jawMesh.scale.set(0.95, 1, 0.88);
    jawMesh.position.set(0, -0.072, 0.02);
    headPivot.add(jawMesh);

    // Sculpted Asymmetric Layered Hair Silhouette
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCrown.scale.set(0.92, 1.06, 1.0);
    hairCrown.position.set(0, 0.022, -0.014);
    hairCrown.rotation.x = -0.22;
    headPivot.add(hairCrown);

    const hairSweepLeft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), hairMat);
    hairSweepLeft.scale.set(0.55, 1.45, 0.85);
    hairSweepLeft.position.set(-0.088, -0.008, -0.005);
    hairSweepLeft.rotation.z = -0.18;
    headPivot.add(hairSweepLeft);

    const hairSweepRight = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), hairMat);
    hairSweepRight.scale.set(0.5, 1.35, 0.82);
    hairSweepRight.position.set(0.088, -0.005, -0.008);
    hairSweepRight.rotation.z = 0.2;
    headPivot.add(hairSweepRight);

    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.086, 0.17, 22), hairMat);
    hairBack.scale.set(0.92, 1, 0.62);
    hairBack.position.set(0, -0.045, -0.068);
    headPivot.add(hairBack);

    // Subtle Nose Bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 10), skinMat);
    nose.rotation.x = Math.PI * 0.35;
    nose.position.set(0, -0.008, 0.122);
    headPivot.add(nose);

    // Expressive Eyes (Sclera + Glowing Cyan Iris + Pupil + Eyelids for blinking)
    const eyeGroupLeft = new THREE.Group();
    eyeGroupLeft.position.set(-0.042, 0.02, 0.108);
    const eyeGroupRight = new THREE.Group();
    eyeGroupRight.position.set(0.042, 0.02, 0.108);

    const buildEye = (group: THREE.Group) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 14), scleraMat);
      sclera.scale.set(1.1, 0.85, 0.7);
      group.add(sclera);

      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0105, 16), cyanGlowMat);
      iris.position.set(0, 0, 0.0145);
      group.add(iris);

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.005, 12), eyeDarkMat);
      pupil.position.set(0, 0, 0.0152);
      group.add(pupil);

      const upperLid = new THREE.Mesh(
        new THREE.SphereGeometry(0.021, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        skinMat
      );
      upperLid.scale.set(1.15, 0.9, 0.8);
      upperLid.rotation.x = -Math.PI * 0.38;
      group.add(upperLid);
      return { iris, pupil, upperLid };
    };

    const leftEye = buildEye(eyeGroupLeft);
    const rightEye = buildEye(eyeGroupRight);
    headPivot.add(eyeGroupLeft, eyeGroupRight);

    // Brows
    const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0055, 0.01), hairMat);
    leftBrow.position.set(-0.043, 0.045, 0.114);
    leftBrow.rotation.z = 0.08;
    const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0055, 0.01), hairMat);
    rightBrow.position.set(0.043, 0.045, 0.114);
    rightBrow.rotation.z = -0.08;
    headPivot.add(leftBrow, rightBrow);

    // Articulated Lip-Sync Mouth Module
    const mouthPivot = new THREE.Group();
    mouthPivot.position.set(0, -0.056, 0.108);
    const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.014), lipMat);
    upperLip.position.y = 0.004;
    const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.014), lipMat);
    lowerLip.position.y = -0.004;
    const mouthGlowCore = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.003, 0.008), cyanGlowMat);
    mouthGlowCore.position.y = 0;
    mouthPivot.add(upperLip, lowerLip, mouthGlowCore);
    headPivot.add(mouthPivot);

    // Articulated Shoulders, Arms & Hands
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.225, 0.18, 0);

      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), titaniumMat);
      pauldron.scale.set(1, 0.85, 0.9);
      shoulder.add(pauldron);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.26, 14), suitMat);
      upperArm.position.set(side * 0.02, -0.14, 0);
      upperArm.rotation.z = side * 0.12;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(side * 0.038, -0.27, 0.01);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.24, 14), titaniumMat);
      forearm.position.set(0, -0.12, 0.03);
      forearm.rotation.x = -0.24;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.07, 0.022), skinMat);
      hand.position.set(0, -0.25, 0.065);
      hand.rotation.x = -0.24;
      elbow.add(hand);

      torsoGroup.add(shoulder);
      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    scene.add(ariaRoot);

    // Animation loop state (zero allocations per frame, avoids deprecated THREE.Clock)
    let lastTime = performance.now();
    const startTime = lastTime;
    let frameId = 0;
    let blinkTimer = 2.6;
    let blinkAmount = 0;
    let disposed = false;

    const updateFrame = (delta: number, elapsed: number) => {
      const currentAriaState = stateRef.current;

      // Update GLB AnimationMixer if user loaded a custom rigged GLB
      if (mixerRef.current) {
        mixerRef.current.update(delta);
      }

      // Orbit particle halo
      for (let i = 0; i < particleCount; i++) {
        const angle = particleAngles[i] + elapsed * 0.28;
        const r = particleRadii[i];
        dummy.position.set(
          Math.cos(angle) * r,
          particleHeights[i] + Math.sin(elapsed * 1.4 + i) * 0.04,
          Math.sin(angle) * r
        );
        const s = 0.7 + 0.35 * Math.sin(elapsed * 2 + i);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      // Pedestal ring motion
      ringOuter.rotation.z = elapsed * 0.35;
      ringInner.rotation.z = -elapsed * 0.5;

      // Natural organic blinking
      blinkTimer -= delta;
      if (blinkTimer <= 0) {
        blinkAmount = 1;
        blinkTimer = 2.8 + (Math.sin(elapsed * 1.7) + 1) * 1.4;
      }
      blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 14, delta);
      const lidPitch = THREE.MathUtils.lerp(-Math.PI * 0.38, 0.05, blinkAmount);
      leftEye.upperLid.rotation.x = lidPitch;
      rightEye.upperLid.rotation.x = lidPitch;

      // Subtle eye saccades
      const eyeTargetX = currentAriaState === 'thinking' ? 0.003 : Math.sin(elapsed * 0.7) * 0.0022;
      const eyeTargetY = currentAriaState === 'thinking' ? 0.0025 : Math.cos(elapsed * 0.5) * 0.0012;
      leftEye.iris.position.x = eyeTargetX;
      rightEye.iris.position.x = eyeTargetX;
      leftEye.iris.position.y = eyeTargetY;
      rightEye.iris.position.y = eyeTargetY;

      // Breathing & State-Driven Kinematics
      const breath = Math.sin(elapsed * 1.8) * 0.009;
      torsoGroup.position.y = 0.88 + breath;
      torsoGroup.scale.set(1 + breath * 0.4, 1, 1 + breath * 0.5);

      let targetHeadYaw = Math.sin(elapsed * 0.45) * 0.07;
      let targetHeadPitch = Math.sin(elapsed * 0.7) * 0.03;
      let targetHeadRoll = 0;
      let targetLeftShoulderZ = 0.05;
      let targetRightShoulderZ = -0.05;
      let targetLeftElbowX = -0.25;
      let targetRightElbowX = -0.25;
      let glowIntensity = 1.6;

      if (currentAriaState === 'listening') {
        targetHeadPitch = -0.06;
        targetHeadRoll = 0.06;
        targetRightElbowX = -0.58;
        glowIntensity = 2.3;
      } else if (currentAriaState === 'thinking') {
        targetHeadYaw = -0.14;
        targetHeadPitch = -0.09;
        targetHeadRoll = -0.08;
        targetRightShoulderZ = -0.14;
        targetRightElbowX = -0.82;
        glowIntensity = 2.5 + Math.sin(elapsed * 6) * 0.6;
      } else if (currentAriaState === 'speaking') {
        targetHeadYaw = Math.sin(elapsed * 2.1) * 0.08;
        targetHeadPitch = Math.sin(elapsed * 3.1) * 0.04;
        targetLeftElbowX = -0.52 + Math.sin(elapsed * 3.4) * 0.14;
        targetRightElbowX = -0.56 + Math.cos(elapsed * 3.0) * 0.15;
        glowIntensity = 2.4;
      } else if (currentAriaState === 'offline' || currentAriaState === 'error') {
        glowIntensity = 0.45;
        targetHeadPitch = 0.08;
      }

      headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, targetHeadYaw, 5, delta);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, targetHeadPitch, 5, delta);
      headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, targetHeadRoll, 5, delta);

      leftArm.shoulder.rotation.z = THREE.MathUtils.damp(leftArm.shoulder.rotation.z, targetLeftShoulderZ, 4, delta);
      rightArm.shoulder.rotation.z = THREE.MathUtils.damp(rightArm.shoulder.rotation.z, targetRightShoulderZ, 4, delta);
      leftArm.elbow.rotation.x = THREE.MathUtils.damp(leftArm.elbow.rotation.x, targetLeftElbowX, 5, delta);
      rightArm.elbow.rotation.x = THREE.MathUtils.damp(rightArm.elbow.rotation.x, targetRightElbowX, 5, delta);

      cyanGlowMat.emissiveIntensity = THREE.MathUtils.damp(cyanGlowMat.emissiveIntensity, glowIntensity, 6, delta);

      // Lip-sync mouth modulation (both procedural jaw + loaded GLB morph targets if present)
      const activeSpeech =
        currentAriaState === 'speaking'
          ? Math.max(0.15, Math.abs(Math.sin(elapsed * 14 + pulseRef.current)) * 0.85)
          : 0;
      lowerLip.position.y = THREE.MathUtils.damp(lowerLip.position.y, -0.004 - activeSpeech * 0.011, 18, delta);
      jawMesh.position.y = THREE.MathUtils.damp(jawMesh.position.y, -0.072 - activeSpeech * 0.007, 18, delta);
      mouthGlowCore.scale.y = 1 + activeSpeech * 2.4;

      if (morphMeshesRef.current.length > 0) {
        for (const m of morphMeshesRef.current) {
          if (m.morphTargetDictionary && m.morphTargetInfluences) {
            const idx =
              m.morphTargetDictionary['jawOpen'] ??
              m.morphTargetDictionary['mouthOpen'] ??
              m.morphTargetDictionary['viseme_aa'];
            if (idx !== undefined) {
              m.morphTargetInfluences[idx] = activeSpeech;
            }
          }
        }
      }

      controls.update();
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const delta = Math.min((nowMs - lastTime) / 1000, 0.1);
      lastTime = nowMs;
      const elapsed = (nowMs - startTime) / 1000;
      updateFrame(delta, elapsed);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [avatarMode, webglUnavailable]);

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGlbError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const buffer = reader.result as ArrayBuffer;
      const loader = new GLTFLoader();
      loader.parse(
        buffer,
        '',
        (gltf) => {
          const scene = sceneRef.current;
          if (!scene) return;
          if (customGroupRef.current) {
            scene.remove(customGroupRef.current);
          }
          if (proceduralGroupRef.current) {
            proceduralGroupRef.current.visible = false;
          }

          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          box.getSize(_vec3);
          const scale = _vec3.y > 0 ? 1.35 / _vec3.y : 1;
          model.scale.setScalar(scale);
          model.position.set(0, 0.46, 0);
          scene.add(model);
          customGroupRef.current = model;

          let boneCount = 0;
          const morphSet = new Set<string>();
          const morphMeshes: THREE.Mesh[] = [];
          model.traverse((child) => {
            if ((child as THREE.Bone).isBone) boneCount++;
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh && mesh.morphTargetDictionary) {
              morphMeshes.push(mesh);
              Object.keys(mesh.morphTargetDictionary).forEach((k) => morphSet.add(k));
            }
          });
          morphMeshesRef.current = morphMeshes;

          if (gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(model);
            mixer.clipAction(gltf.animations[0]).play();
            mixerRef.current = mixer;
          } else {
            mixerRef.current = null;
          }

          setGlbReport({
            fileName: file.name,
            clipNames: gltf.animations.map((a) => a.name || 'Unnamed Clip'),
            boneCount,
            morphTargets: Array.from(morphSet),
            hasFacialRig: morphSet.size > 0,
          });
        },
        (err) => {
          setGlbError(err instanceof Error ? err.message : 'Unable to parse GLB asset.');
        }
      );
    };
    reader.readAsArrayBuffer(file);
  };

  const resetToProceduralRig = () => {
    const scene = sceneRef.current;
    if (scene && customGroupRef.current) {
      scene.remove(customGroupRef.current);
      customGroupRef.current = null;
    }
    if (proceduralGroupRef.current) {
      proceduralGroupRef.current.visible = true;
    }
    mixerRef.current = null;
    morphMeshesRef.current = [];
    setGlbReport(null);
  };

  const stateLabelMap: Record<AriaState, string> = {
    ready: 'Ready',
    listening: 'Listening',
    thinking: 'Thinking',
    speaking: 'Speaking',
    offline: 'Offline',
    error: 'Attention Needed',
  };

  const effectiveMode: AriaAvatarMode = webglUnavailable ? 'portrait' : avatarMode;

  return (
    <div
      data-testid="aria-avatar-stage"
      data-aria-state={ariaState}
      className={`relative w-full overflow-hidden rounded-xl border border-cyan-500/20 bg-[#060B17] ${
        compact ? 'h-[310px]' : 'h-[390px] lg:h-[440px]'
      }`}
    >
      {effectiveMode === '3d' ? (
        <div ref={mountRef} className="h-full w-full" aria-label="ARIA 3D interactive companion viewport" />
      ) : (
        <div className="relative flex h-full w-full items-center justify-center md:justify-between overflow-hidden bg-[#060B17]">
          {/* Futuristic cyan control-room radial ambient lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_38%,rgba(6,182,212,0.2),transparent_58%),radial-gradient(circle_at_78%_52%,rgba(59,130,246,0.16),transparent_52%)]"
          />

          {/* Holographic orbital rings accent on right stage */}
          {latestReply && !compact && (
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 260 260"
              animate={{ rotate: 360 }}
              transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
              className="pointer-events-none hidden md:block absolute right-6 bottom-6 h-52 w-52 opacity-35"
            >
              <circle cx="130" cy="130" r="112" stroke="#22D3EE" strokeWidth="1" strokeDasharray="8 6" fill="none" />
              <circle cx="130" cy="130" r="82" stroke="#38BDF8" strokeWidth="1.2" fill="none" />
              <circle cx="130" cy="130" r="52" stroke="#60A5FA" strokeWidth="1" strokeDasharray="4 4" fill="none" />
              <circle cx="130" cy="130" r="12" fill="#22D3EE" fillOpacity="0.45" />
            </motion.svg>
          )}

          {/* Realistic ARIA Portrait (cropped cleanly on right edge to remove screenshot bubble) */}
          <div
            className={`relative h-full overflow-hidden shrink-0 ${
              latestReply && !compact
                ? 'w-[300px] sm:w-[340px] md:ml-4 lg:ml-8'
                : 'mx-auto w-[320px] sm:w-[370px]'
            }`}
          >
            {(ariaState === 'speaking' || ariaState === 'listening') && (
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0.25, scale: 0.96 }}
                animate={{
                  opacity: [0.25, 0.65, 0.25],
                  scale: [0.97, 1.03, 0.97],
                }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                className={`pointer-events-none absolute inset-4 rounded-full blur-2xl ${
                  ariaState === 'listening' ? 'bg-rose-500/20' : 'bg-cyan-400/20'
                }`}
              />
            )}
            <img
              src={ARIA_PORTRAIT_URL}
              alt="ARIA realistic personal AI companion"
              referrerPolicy="no-referrer"
              className={`relative z-10 h-full w-[124%] max-w-none object-cover object-top -translate-x-[2%] transition-transform duration-500 ${
                ariaState === 'speaking' ? 'scale-[1.03]' : ariaState === 'listening' ? 'scale-[1.02]' : 'scale-100'
              }`}
            />
            <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-16 bg-gradient-to-r from-[#060B17] via-[#060B17]/70 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-20 bg-gradient-to-l from-[#060B17] via-[#060B17]/80 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-[#060B17]/85 via-[#060B17]/30 to-transparent" />
          </div>

          {/* Holographic Speech Projection Card beside ARIA */}
          <AnimatePresence mode="wait">
            {latestReply && !compact && (
              <motion.div
                key={latestReply.slice(0, 48)}
                initial={{ opacity: 0, x: 14, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.98 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 hidden md:flex flex-1 flex-col justify-center pr-6 lg:pr-8 pl-2 pt-10 pb-14"
              >
                <div className="relative rounded-2xl border border-cyan-400/45 bg-[#081327]/95 p-4 lg:p-5 shadow-[0_0_32px_rgba(34,211,238,0.16)]">
                  {/* Speech pointer triangle toward ARIA */}
                  <div
                    aria-hidden="true"
                    className="absolute -left-2 top-8 h-4 w-4 rotate-45 border-l border-b border-cyan-400/45 bg-[#081327]"
                  />
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                      <Bot className="h-3.5 w-3.5" />
                      ARIA {latestEngine ? `· ${latestEngine}` : '· Holographic Assistant'}
                    </span>
                    {onOpenChat && (
                      <motion.button
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={onOpenChat}
                        className="flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                      >
                        Open Chat
                        <ArrowRight className="h-3 w-3" />
                      </motion.button>
                    )}
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed line-clamp-5">
                    {latestReply}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom & top control-room vignette */}
          <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#050811] via-transparent to-[#050811]/35" />

          {/* Live Audio & Vocalizer Waveform Bar */}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-[#070d1d]/90 px-3 py-1.5 border border-cyan-500/25 text-xs">
              <span className="font-medium text-cyan-200">
                {ariaState === 'speaking'
                  ? 'Speaking...'
                  : ariaState === 'thinking'
                    ? 'Processing...'
                    : ariaState === 'listening'
                      ? 'Listening...'
                      : 'Voice Ready'}
              </span>
              <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                {[0.4, 0.75, 1, 0.8, 0.55, 0.9, 0.6, 0.45].map((bar, i) => {
                  const activeAmp =
                    ariaState === 'speaking'
                      ? Math.max(0.25, audioLevel || Math.abs(Math.sin(speechPulse + i * 0.8)))
                      : ariaState === 'listening'
                        ? 0.35 + 0.35 * Math.abs(Math.sin(speechPulse + i))
                        : 0.14;
                  return (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-cyan-400"
                      style={{ height: `${Math.round(3 + bar * 13 * activeAmp)}px` }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {onToggleVoiceOutput && (
                <button
                  type="button"
                  onClick={onToggleVoiceOutput}
                  aria-label={voiceEnabled ? 'Mute ARIA voice' : 'Unmute ARIA voice'}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                    voiceEnabled
                      ? 'bg-[#070d1d]/90 border-cyan-500/35 text-cyan-200 hover:bg-cyan-500/15'
                      : 'bg-[#070d1d]/90 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>{voiceEnabled ? 'Audio On' : 'Muted'}</span>
                </button>
              )}
              {onTestAudio && (
                <button
                  type="button"
                  onClick={onTestAudio}
                  className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap transition-colors"
                >
                  Test Voice
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Bar (Solid dark surface, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 p-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-[#070d1d]/90 px-3 py-1.5 border border-cyan-500/20 text-xs">
          <span className="font-display font-semibold tracking-wide text-cyan-200">ARIA</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-300">{stateLabelMap[ariaState]}</span>
          {glbReport && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-cyan-300 truncate max-w-[140px]">{glbReport.fileName}</span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="flex items-center rounded-lg bg-[#070d1d]/90 p-0.5 border border-slate-700/70">
            <button
              type="button"
              onClick={() => onAvatarModeChange('portrait')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                effectiveMode === 'portrait'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Realistic ARIA Person"
            >
              <User className="h-3.5 w-3.5" />
              Realistic
            </button>
            <button
              type="button"
              onClick={() => onAvatarModeChange('3d')}
              disabled={webglUnavailable}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                effectiveMode === '3d'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Interactive 3D Rig"
            >
              <Box className="h-3.5 w-3.5" />
              3D Rig
            </button>
          </div>

          {effectiveMode === '3d' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf"
                onChange={handleGlbUpload}
                className="sr-only"
                aria-label="Upload GLB 3D rig file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg bg-[#070d1d]/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 border border-slate-700/70 hover:border-cyan-400/40 whitespace-nowrap transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                <span>Load GLB</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom GLB Rig Inspection Report or Interactive Hint */}
      {glbReport && (
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#070d1d]/95 px-3 py-2 text-xs border border-cyan-500/30">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
            <span>Bones: <strong className="font-mono-num text-white">{glbReport.boneCount}</strong></span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Clips: <strong className="font-mono-num text-white">{glbReport.clipNames.length}</strong></span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Morph Targets: <strong className="font-mono-num text-white">{glbReport.morphTargets.length}</strong></span>
            {glbReport.clipNames.length === 0 && (
              <span className="text-amber-300">(Static mesh — no skeletal animation clips found)</span>
            )}
          </div>
          <button
            type="button"
            onClick={resetToProceduralRig}
            className="rounded px-2 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/10 whitespace-nowrap"
          >
            Restore Procedural Rig
          </button>
        </div>
      )}

      {glbError && (
        <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-rose-950/90 px-3 py-2 text-xs text-rose-200 border border-rose-500/40">
          GLB Inspection Error: {glbError}
        </div>
      )}
    </div>
  );
};
