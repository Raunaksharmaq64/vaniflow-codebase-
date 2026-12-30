import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type { LiveAudioTelemetry } from '../../hooks/useVoiceRecorder';
import { VaaniSculptureFallback } from '../fallbacks/VaaniSculptureFallback';
import {
  prefersReducedMotion,
  QUALITY_PRESETS,
  type ResolvedGraphicsQuality,
} from '../quality/graphicsQuality';

interface VaaniSculpture3DProps {
  quality: Exclude<ResolvedGraphicsQuality, 'disabled'>;
  isDark: boolean;
  audioLevelRef?: MutableRefObject<LiveAudioTelemetry>;
  isRecording?: boolean;
  isProcessing?: boolean;
  onContextLost?: () => void;
  onSustainedSlowFrames?: () => void;
}

/**
 * Original VaaniFlow 3D acoustic resonator sculpture.
 * Precision machined concentric rings + radial dial ticks + 3-bar acoustic core.
 * Honest product visual (NOT simulated live microphone telemetry).
 * Suspends rendering when offscreen/hidden and disposes all GPU resources cleanly.
 */
export function VaaniSculpture3D({
  quality,
  isDark,
  audioLevelRef,
  isRecording = false,
  isProcessing = false,
  onContextLost,
  onSustainedSlowFrames,
}: VaaniSculpture3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextFailed, setContextFailed] = useState(false);
  const stateRef = useRef({ isRecording, isProcessing, audioLevelRef });

  useEffect(() => {
    stateRef.current = { isRecording, isProcessing, audioLevelRef };
  }, [audioLevelRef, isProcessing, isRecording]);

  const materialsRef = useRef<{
    outerRing: THREE.MeshStandardMaterial;
    midRing: THREE.MeshStandardMaterial;
    innerRing: THREE.MeshStandardMaterial;
    coreDisc: THREE.MeshStandardMaterial;
    tickMat: THREE.MeshBasicMaterial;
    barCenter: THREE.MeshStandardMaterial;
    barSide: THREE.MeshStandardMaterial;
    ambient: THREE.AmbientLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
  } | null>(null);

  // Sync palette dynamically without tearing down the WebGL context
  useEffect(() => {
    const mats = materialsRef.current;
    if (!mats) return;
    if (isDark) {
      mats.outerRing.color.set('#333640');
      mats.midRing.color.set('#4c5060');
      mats.innerRing.color.set('#7869e6');
      mats.coreDisc.color.set('#1c1e24');
      mats.tickMat.color.set('#636877');
      mats.barCenter.color.set('#f5f5f7');
      mats.barSide.color.set('#a89ef5');
      mats.ambient.intensity = 1.05;
      mats.keyLight.intensity = 2.1;
      mats.rimLight.intensity = 1.1;
    } else {
      mats.outerRing.color.set('#b9bdc6');
      mats.midRing.color.set('#8f94a0');
      mats.innerRing.color.set('#5948d6');
      mats.coreDisc.color.set('#f2f3f5');
      mats.tickMat.color.set('#969aa5');
      mats.barCenter.color.set('#17181c');
      mats.barSide.color.set('#5948d6');
      mats.ambient.intensity = 1.35;
      mats.keyLight.intensity = 1.65;
      mats.rimLight.intensity = 0.85;
    }
  }, [isDark]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const preset = QUALITY_PRESETS[quality];
    const reduced = prefersReducedMotion();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: preset.antialias,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setContextFailed(true);
      onContextLost?.();
      return;
    }

    const width = Math.max(container.clientWidth, 200);
    const height = Math.max(container.clientHeight, 200);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dprCap));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.6);

    // Controlled studio lighting (no bloom, no neon)
    const ambient = new THREE.AmbientLight('#ffffff', isDark ? 1.05 : 1.35);
    const keyLight = new THREE.DirectionalLight('#ffffff', isDark ? 2.1 : 1.65);
    keyLight.position.set(3.5, 4.2, 5.0);
    const rimLight = new THREE.DirectionalLight('#8b7ef0', isDark ? 1.1 : 0.85);
    rimLight.position.set(-4.0, -2.5, 3.0);
    scene.add(ambient, keyLight, rimLight);

    // Materials
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#333640' : '#b9bdc6',
      metalness: 0.62,
      roughness: 0.34,
    });
    const midRingMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#4c5060' : '#8f94a0',
      metalness: 0.55,
      roughness: 0.38,
    });
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#7869e6' : '#5948d6',
      metalness: 0.4,
      roughness: 0.32,
    });
    const coreDiscMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#1c1e24' : '#f2f3f5',
      metalness: 0.25,
      roughness: 0.55,
    });
    const tickMat = new THREE.MeshBasicMaterial({
      color: isDark ? '#636877' : '#969aa5',
      transparent: true,
      opacity: 0.72,
    });
    const barCenterMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#f5f5f7' : '#17181c',
      metalness: 0.15,
      roughness: 0.35,
    });
    const barSideMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#a89ef5' : '#5948d6',
      metalness: 0.22,
      roughness: 0.32,
    });

    materialsRef.current = {
      outerRing: outerRingMat,
      midRing: midRingMat,
      innerRing: innerRingMat,
      coreDisc: coreDiscMat,
      tickMat,
      barCenter: barCenterMat,
      barSide: barSideMat,
      ambient,
      keyLight,
      rimLight,
    };

    // Root interactive assembly
    const root = new THREE.Group();
    scene.add(root);

    // Outer precision dial ring
    const outerGeo = new THREE.TorusGeometry(1.62, 0.022, preset.radialSegments, preset.ringSegments);
    const outerMesh = new THREE.Mesh(outerGeo, outerRingMat);
    root.add(outerMesh);

    // Radial dial tick marks (instanced for minimal draw calls)
    const tickGeo = new THREE.BoxGeometry(0.014, 0.085, 0.014);
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, preset.tickCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < preset.tickCount; i++) {
      const angle = (i / preset.tickCount) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const radius = isMajor ? 1.81 : 1.78;
      dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      dummy.rotation.set(0, 0, angle + Math.PI / 2);
      dummy.scale.set(isMajor ? 1.5 : 1, isMajor ? 1.55 : 0.9, 1);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    root.add(ticks);

    // Articulated middle harmonic gimbal ring
    const midGroup = new THREE.Group();
    const midGeo = new THREE.TorusGeometry(1.26, 0.036, preset.radialSegments, preset.ringSegments);
    const midMesh = new THREE.Mesh(midGeo, midRingMat);
    midGroup.add(midMesh);
    root.add(midGroup);

    // Articulated inner accent ring
    const innerGroup = new THREE.Group();
    const innerGeo = new THREE.TorusGeometry(0.95, 0.028, preset.radialSegments, preset.ringSegments);
    const innerMesh = new THREE.Mesh(innerGeo, innerRingMat);
    innerGroup.add(innerMesh);
    root.add(innerGroup);

    // Matte central acoustic puck
    const discGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.14, Math.max(32, preset.ringSegments / 2));
    discGeo.rotateX(Math.PI / 2);
    const discMesh = new THREE.Mesh(discGeo, coreDiscMat);
    root.add(discMesh);

    // 3-bar VaaniFlow BrandMark core inside the resonator
    const barGroup = new THREE.Group();
    barGroup.position.z = 0.095;
    const leftBarGeo = new THREE.CapsuleGeometry(0.055, 0.24, 6, 12);
    const centerBarGeo = new THREE.CapsuleGeometry(0.058, 0.56, 6, 12);
    const rightBarGeo = new THREE.CapsuleGeometry(0.055, 0.36, 6, 12);

    const leftBar = new THREE.Mesh(leftBarGeo, barSideMat);
    leftBar.position.x = -0.22;
    const centerBar = new THREE.Mesh(centerBarGeo, barCenterMat);
    const rightBar = new THREE.Mesh(rightBarGeo, barSideMat);
    rightBar.position.x = 0.22;
    barGroup.add(leftBar, centerBar, rightBar);
    root.add(barGroup);

    // Pointer tilt interaction
    const pointer = { targetX: 0, targetY: 0, currentX: 0, currentY: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.targetX = Math.max(-1, Math.min(1, nx));
      pointer.targetY = Math.max(-1, Math.min(1, ny));
    };
    const handlePointerLeave = () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
    };
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    // WebGL context loss / restoration
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextFailed(true);
      onContextLost?.();
    };
    const onRestored = () => {
      setContextFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored, false);

    // Responsive resize observer
    const handleResize = () => {
      const w = Math.max(container.clientWidth, 160);
      const h = Math.max(container.clientHeight, 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (reduced) renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Visibility-aware rendering loop
    let rafId = 0;
    let isVisible = true;
    let isTabVisible = document.visibilityState !== 'hidden';
    let lastRender = 0;
    let slowFrameStreak = 0;
    let steppedDown = false;
    let elapsed = 0;

    const renderFrame = (now: number) => {
      if (!isVisible || !isTabVisible) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(renderFrame);

      const dt = lastRender === 0 ? 16 : now - lastRender;
      if (dt < preset.frameIntervalMs) return;
      lastRender = now;

      // Sustained slow-frame detection with hysteresis (never oscillates)
      if (!steppedDown && dt > 52) {
        slowFrameStreak += 1;
        if (slowFrameStreak >= 20) {
          steppedDown = true;
          onSustainedSlowFrames?.();
        }
      } else if (dt < 30) {
        slowFrameStreak = Math.max(0, slowFrameStreak - 1);
      }

      elapsed += Math.min(dt, 50) * 0.001;
      pointer.currentX += (pointer.targetX - pointer.currentX) * 0.06;
      pointer.currentY += (pointer.targetY - pointer.currentY) * 0.06;

      // Real audio reactivity via ref (zero React re-renders per audio frame; zero fake mic motion when idle)
      const { isRecording: rec, isProcessing: proc, audioLevelRef: lvlRef } = stateRef.current;
      const rms = rec && lvlRef ? Math.min(1, lvlRef.current.rms * 6.0) : 0;
      const targetScale = rec ? 1 + rms * 0.14 : proc ? 1 + Math.sin(elapsed * 4.0) * 0.025 : 1;
      root.scale.x += (targetScale - root.scale.x) * 0.16;
      root.scale.y += (targetScale - root.scale.y) * 0.16;
      root.scale.z += (targetScale - root.scale.z) * 0.16;

      const speedMult = proc ? 2.4 : rec ? 1.4 + rms * 1.8 : 1.0;

      // Calm, restrained harmonic rotation
      root.rotation.y = pointer.currentX * 0.34 + Math.sin(elapsed * 0.35) * 0.08;
      root.rotation.x = pointer.currentY * 0.22 + Math.cos(elapsed * 0.28) * 0.05;

      midGroup.rotation.x = 0.42 + Math.sin(elapsed * 0.45 * speedMult) * (0.14 + rms * 0.18);
      midGroup.rotation.y = elapsed * 0.18 * speedMult;

      innerGroup.rotation.x = -0.36 + Math.cos(elapsed * 0.55 * speedMult) * (0.16 + rms * 0.22);
      innerGroup.rotation.y = -elapsed * 0.24 * speedMult;

      barGroup.scale.y += ((rec ? 1 + rms * 0.42 : 1) - barGroup.scale.y) * 0.22;

      renderer.render(scene, camera);
    };

    const startOrStopLoop = () => {
      if (reduced) {
        midGroup.rotation.set(0.42, 0.3, 0);
        innerGroup.rotation.set(-0.36, -0.45, 0);
        root.rotation.set(0.08, -0.14, 0);
        renderer.render(scene, camera);
        return;
      }
      if (isVisible && isTabVisible && rafId === 0) {
        lastRender = 0;
        rafId = window.requestAnimationFrame(renderFrame);
      } else if ((!isVisible || !isTabVisible) && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        startOrStopLoop();
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      isTabVisible = document.visibilityState !== 'hidden';
      startOrStopLoop();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startOrStopLoop();

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);

      // Explicit GPU resource disposal
      outerGeo.dispose();
      tickGeo.dispose();
      midGeo.dispose();
      innerGeo.dispose();
      discGeo.dispose();
      leftBarGeo.dispose();
      centerBarGeo.dispose();
      rightBarGeo.dispose();
      outerRingMat.dispose();
      midRingMat.dispose();
      innerRingMat.dispose();
      coreDiscMat.dispose();
      tickMat.dispose();
      barCenterMat.dispose();
      barSideMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      materialsRef.current = null;
    };
    // Intentionally rebuild renderer only when quality tier changes (theme updates use refs above)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  if (contextFailed) {
    return <VaaniSculptureFallback label="VaaniFlow acoustic resonator (WebGL fallback)" />;
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none"
      aria-hidden="true"
    />
  );
}

export default VaaniSculpture3D;
