'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GraveLot } from '../../types/cemetery';
import { InfrastructureItem, RoadSegmentItem } from '../../services/cemeteryApi';
import { SharedGraveAssets, createSharedGraveAssets, disposeGroup } from './utils/threeHelpers';
import { bindViewportInteractions, MeasureResult } from './utils/viewportInteraction';
import { useViewportTheme } from './hooks/useViewportTheme';
import {
  getTerrainHeight,
  addSceneLighting,
  createTerrainMesh,
  updateTerrainAppearance,
  createInfrastructureGroup,
  buildGraveUnit,
  populateRouteGroup,
} from './builders/sceneBuilders';

interface CemeteryViewport3DProps {
  graves: GraveLot[];
  infrastructures?: InfrastructureItem[];
  roads?: RoadSegmentItem[];
  selectedGrave: GraveLot | null;
  onSelectGrave: (grave: GraveLot) => void;
  showWireframe: boolean;
  slopeHeatmap: boolean;
  showSubsurface: boolean;
  measureMode?: boolean;
  onMeasureResult?: (result: MeasureResult | null) => void;
  routePath: [number, number, number][] | null;
  cameraPreset: 'overview' | 'top' | 'reset';
  highlightedLotCodes?: Set<string> | null;
}

export const CemeteryViewport3D: React.FC<CemeteryViewport3DProps> = ({
  graves,
  infrastructures = [],
  roads = [],
  selectedGrave,
  onSelectGrave,
  showWireframe,
  slopeHeatmap,
  showSubsurface,
  measureMode = false,
  onMeasureResult,
  routePath,
  cameraPreset,
  highlightedLotCodes,
}) => {
  const [isNight, setIsNight] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const terrainMeshRef = useRef<THREE.Mesh | null>(null);
  const infraGroupRef = useRef<THREE.Group | null>(null);
  const gravesGroupRef = useRef<THREE.Group | null>(null);
  const routeGroupRef = useRef<THREE.Group | null>(null);
  const measureGroupRef = useRef<THREE.Group | null>(null);
  const selectionRingRef = useRef<THREE.Mesh | null>(null);
  const highlightCurtainsRef = useRef<THREE.Mesh[]>([]);
  const hoveredUnitRef = useRef<THREE.Group | null>(null);
  const sharedRef = useRef<SharedGraveAssets | null>(null);
  const targetFlyPos = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const measureModeRef = useRef(measureMode);
  const measurePointsRef = useRef<GraveLot[]>([]);
  const onSelectGraveRef = useRef(onSelectGrave);
  const onMeasureResultRef = useRef(onMeasureResult);

  useEffect(() => {
    measureModeRef.current = measureMode;
    if (!measureMode) {
      measurePointsRef.current = [];
      if (measureGroupRef.current && sharedRef.current) {
        disposeGroup(measureGroupRef.current, sharedRef.current.geoSet, sharedRef.current.matSet);
      }
      onMeasureResultRef.current?.(null);
    }
  }, [measureMode]);

  useEffect(() => {
    onSelectGraveRef.current = onSelectGrave;
    onMeasureResultRef.current = onMeasureResult;
  }, [onSelectGrave, onMeasureResult]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth - 320;
    const height = container.clientHeight || window.innerHeight - 56;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060d1f');
    scene.fog = new THREE.FogExp2('#060d1f', 0.0042);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 650);
    camera.position.set(0, 56, 84);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.8;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.35;
    pmremGenerator.dispose();

    const composer = new EffectComposer(renderer);
    composer.setSize(width, height);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.12, 0.2, 1.15);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    bloomPassRef.current = bloomPass;

    sharedRef.current = createSharedGraveAssets();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, -5);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = false;
    controls.rotateSpeed = 0.78;
    controls.panSpeed = 1.05;
    controls.zoomSpeed = 1.15;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 4.5;
    controls.maxDistance = 175;
    if ('zoomToCursor' in controls) {
      (controls as OrbitControls & { zoomToCursor?: boolean }).zoomToCursor = true;
    }
    controls.addEventListener('start', () => {
      targetFlyPos.current = null;
    });
    controlsRef.current = controls;

    const pressedKeys = new Set<string>();
    const isTypingTarget = (el: EventTarget | null) => {
      const tag = (el as HTMLElement | null)?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        pressedKeys.add(key);
        targetFlyPos.current = null;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    addSceneLighting(scene);

    const terrainMesh = createTerrainMesh();
    scene.add(terrainMesh);
    terrainMeshRef.current = terrainMesh;

    const gravesGroup = new THREE.Group();
    const routeGroup = new THREE.Group();
    const measureGroup = new THREE.Group();
    scene.add(gravesGroup, routeGroup, measureGroup);
    gravesGroupRef.current = gravesGroup;
    routeGroupRef.current = routeGroup;
    measureGroupRef.current = measureGroup;

    const unbindInteractions = bindViewportInteractions({
      renderer,
      camera,
      gravesGroup,
      measureGroup,
      hoveredUnitRef,
      sharedRef,
      measureModeRef,
      measurePointsRef,
      onSelectGraveRef,
      onMeasureResultRef,
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          composer.setSize(w, h);
          bloomPass.resolution.set(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    let lastTime = performance.now();
    let elapsed = 0;
    let animId: number;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += delta;

      if (targetFlyPos.current) {
        const alpha = 1 - Math.exp(-5.5 * delta);
        camera.position.lerp(targetFlyPos.current.pos, alpha);
        controls.target.lerp(targetFlyPos.current.target, alpha);
        if (camera.position.distanceTo(targetFlyPos.current.pos) < 0.15) {
          targetFlyPos.current = null;
        }
      }

      const hoverAlpha = 1 - Math.exp(-12 * delta);
      gravesGroup.children.forEach((child) => {
        const targetScale = child === hoveredUnitRef.current ? 1.05 : 1;
        const nextScale = THREE.MathUtils.lerp(child.scale.x, targetScale, hoverAlpha);
        if (Math.abs(child.scale.x - targetScale) > 0.0005) {
          child.scale.set(nextScale, nextScale, nextScale);
        }
      });

      if (selectionRingRef.current) {
        const pulse = 1 + Math.sin(elapsed * 4) * 0.06;
        selectionRingRef.current.scale.set(pulse, pulse, 1);
      }

      if (highlightCurtainsRef.current.length > 0) {
        const glowScaleY = 0.85 + Math.sin(elapsed * 3.4) * 0.18;
        for (let i = 0; i < highlightCurtainsRef.current.length; i++) {
          highlightCurtainsRef.current[i].scale.y = glowScaleY;
        }
      }

      if (typeof infraGroupRef.current?.userData?.updateTrees === 'function') {
        infraGroupRef.current.userData.updateTrees(elapsed, 1);
      }

      if (pressedKeys.size > 0) {
        const moveSpeed = Math.max(18, camera.position.distanceTo(controls.target) * 0.7) * delta;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 1e-6) forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
        const move = new THREE.Vector3();

        if (pressedKeys.has('w') || pressedKeys.has('arrowup')) move.add(forward);
        if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) move.sub(forward);
        if (pressedKeys.has('d') || pressedKeys.has('arrowright')) move.add(right);
        if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) move.sub(right);

        if (move.lengthSq() > 0) {
          move.normalize().multiplyScalar(moveSpeed);
          camera.position.add(move);
          controls.target.add(move);
        }
      }

      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -65, 65);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -68, 68);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -2, 18);
      const minCamY = getTerrainHeight(camera.position.x, camera.position.z) + 1.6;
      if (camera.position.y < minCamY) {
        camera.position.y = minCamY;
      }

      controls.update();
      composer.render();
    };
    animId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      resizeObserver.disconnect();
      unbindInteractions();
      cancelAnimationFrame(animId);
      envRT.dispose();
      composer.dispose();
      if (sharedRef.current) {
        sharedRef.current.geoSet.forEach((g) => g.dispose());
        sharedRef.current.matSet.forEach((m) => m.dispose());
      }
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  useViewportTheme(isNight, sceneRef, rendererRef, bloomPassRef);

  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    if (infraGroupRef.current) {
      scene.remove(infraGroupRef.current);
    }

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const nextInfra = createInfrastructureGroup(infrastructures, roads, maxAnisotropy);
    scene.add(nextInfra);
    infraGroupRef.current = nextInfra;
  }, [infrastructures, roads]);

  useEffect(() => {
    if (terrainMeshRef.current) {
      updateTerrainAppearance(terrainMeshRef.current, showWireframe, slopeHeatmap, showSubsurface);
    }
  }, [showWireframe, slopeHeatmap, showSubsurface]);

  useEffect(() => {
    const group = gravesGroupRef.current;
    const shared = sharedRef.current;
    const renderer = rendererRef.current;
    if (!group || !shared || !renderer) return;

    disposeGroup(group, shared.geoSet, shared.matSet);
    selectionRingRef.current = null;
    hoveredUnitRef.current = null;
    highlightCurtainsRef.current = [];

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    graves.forEach((grave) => {
      const isSelected = selectedGrave?.ma_lo_dat === grave.ma_lo_dat;
      const isHighlighted = Boolean(highlightedLotCodes?.has(grave.ma_lo_dat));
      const { unit, ring, highlightCurtain } = buildGraveUnit(
        grave,
        isSelected,
        showSubsurface,
        shared,
        maxAnisotropy,
        isHighlighted
      );
      if (ring) selectionRingRef.current = ring;
      if (highlightCurtain) highlightCurtainsRef.current.push(highlightCurtain);
      group.add(unit);
    });
  }, [graves, selectedGrave, showSubsurface, highlightedLotCodes]);

  useEffect(() => {
    const rGroup = routeGroupRef.current;
    const shared = sharedRef.current;
    if (!rGroup || !shared) return;

    disposeGroup(rGroup, shared.geoSet, shared.matSet);
    if (routePath && routePath.length >= 2) {
      populateRouteGroup(rGroup, routePath);
    }
  }, [routePath]);

  useEffect(() => {
    if (selectedGrave && !measureMode) {
      const [gx, , gz] = selectedGrave.position;
      const gy = getTerrainHeight(gx, gz);
      targetFlyPos.current = {
        pos: new THREE.Vector3(gx + 9, gy + 11, gz + 13),
        target: new THREE.Vector3(gx, gy + 0.5, gz),
      };
    }
  }, [selectedGrave, measureMode]);

  const flyToView = (pos: [number, number, number], target: [number, number, number]) => {
    targetFlyPos.current = {
      pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      target: new THREE.Vector3(target[0], target[1], target[2]),
    };
  };

  const stepZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    targetFlyPos.current = null;
    const offset = new THREE.Vector3().subVectors(cam.position, ctrl.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, ctrl.minDistance, ctrl.maxDistance);
    offset.setLength(nextLen);
    cam.position.copy(ctrl.target).add(offset);
  };

  useEffect(() => {
    if (cameraPreset === 'top') {
      flyToView([0, 128, -4.9], [0, 0, -5]);
    } else if (cameraPreset === 'reset' || cameraPreset === 'overview') {
      flyToView([0, 56, 84], [0, 0, -5]);
    }
  }, [cameraPreset]);

  return (
    <div className="relative w-full h-full min-h-[500px]">
      <div
        ref={containerRef}
        className={`w-full h-full ${measureMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />
      <button
        type="button"
        onClick={() => setIsNight((prev) => !prev)}
        className="absolute top-4 right-4 z-10 flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/85 px-3 py-1.5 text-xs font-semibold text-slate-100 shadow-lg backdrop-blur-md transition hover:border-sky-400/70 hover:bg-slate-800/90"
      >
        <span>{isNight ? '☀️ Chế độ Ngày' : '🌙 Chế độ Đêm'}</span>
      </button>

      {slopeHeatmap && (
        <div className="pointer-events-none absolute top-14 right-4 z-10 w-52 rounded-xl border border-slate-700/80 bg-slate-900/88 p-2.5 text-[11px] text-slate-200 shadow-lg backdrop-blur-md">
          <div className="mb-1.5 flex items-center justify-between font-semibold text-amber-300">
            <span>Phân tích Cao độ DEM</span>
            <span className="font-mono text-[10px] text-slate-400">đồng mức 1.5m</span>
          </div>
          <div
            className="h-2.5 w-full rounded-full border border-slate-700/80"
            style={{
              background:
                'linear-gradient(90deg, #1d4ed8 0%, #06b6d4 25%, #22c55e 50%, #eab308 75%, #ef4444 100%)',
            }}
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-300">
            <span>-4.5m</span>
            <span>0.0m</span>
            <span>+4.5m</span>
          </div>
          <div className="mt-0.5 flex justify-between text-[9px] text-slate-400">
            <span>Trũng thoát nước</span>
            <span>Đỉnh đồi cao</span>
          </div>
        </div>
      )}

      {/* Thanh điều khiển góc nhìn nhanh & Zoom */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/85 p-1 text-[11px] font-medium text-slate-200 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => flyToView([0, 56, 84], [0, 0, -5])}
            className="rounded-lg px-2.5 py-1 transition hover:bg-slate-800 hover:text-sky-300"
          >
            Toàn cảnh
          </button>
          <button
            type="button"
            onClick={() => flyToView([0, 22, 6], [0, 4, -21.5])}
            className="rounded-lg px-2.5 py-1 transition hover:bg-slate-800 hover:text-amber-300"
          >
            Tượng đài
          </button>
          <button
            type="button"
            onClick={() => flyToView([0, 22, 76], [0, 2, 38])}
            className="rounded-lg px-2.5 py-1 transition hover:bg-slate-800 hover:text-emerald-300"
          >
            Cổng & Sân trước
          </button>
          <button
            type="button"
            onClick={() => flyToView([0, 128, -4.9], [0, 0, -5])}
            className="rounded-lg px-2.5 py-1 transition hover:bg-slate-800 hover:text-sky-300"
          >
            Nhìn từ trên
          </button>
          <span className="mx-0.5 h-4 w-px bg-slate-700" />
          <button
            type="button"
            title="Phóng to"
            onClick={() => stepZoom(0.78)}
            className="h-6 w-6 rounded-lg font-bold transition hover:bg-slate-800 hover:text-white"
          >
            +
          </button>
          <button
            type="button"
            title="Thu nhỏ"
            onClick={() => stepZoom(1.28)}
            className="h-6 w-6 rounded-lg font-bold transition hover:bg-slate-800 hover:text-white"
          >
            −
          </button>
        </div>
        <div className="pointer-events-none rounded-lg border border-slate-800/80 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur">
          Kéo trái: Xoay • Kéo phải / WASD: Di chuyển • Cuộn: Zoom vào con trỏ
        </div>
      </div>
    </div>
  );
};