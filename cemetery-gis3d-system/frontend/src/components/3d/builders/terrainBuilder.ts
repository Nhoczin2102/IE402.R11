import * as THREE from 'three';
import { createProceduralTexture } from '../utils/threeHelpers';

const CEMETERY_CENTER_Z = -21.5;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Cao độ mặt phẳng dựng cảnh 3D (giữ phẳng y = 0 trong khuôn viên để đường, hàng rào, bãi xe không bị hở bậc).
 */
export function getTerrainHeight(x: number, z: number): number {
  let outsideDist = 0;
  if (z <= CEMETERY_CENTER_Z) {
    outsideDist = Math.max(0, Math.hypot(x, z - CEMETERY_CENTER_Z) - 48);
  } else {
    const dx = Math.max(0, Math.abs(x) - 48);
    const dz = Math.max(0, z - 69);
    outsideDist = Math.hypot(dx, dz);
  }

  if (outsideDist <= 0) return 0;

  const blend = smoothstep(0, 10, outsideDist);
  return Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.85 * blend;
}

/**
 * Cao độ DEM thực tế của địa hình đồi (khớp 100% công thức terrainMath.js ở Backend và cột cao_do_z trong Supabase)
 * dùng để hiển thị bản đồ nhiệt Phân tích Cao độ (Hypsometric Heatmap).
 */
export function getDemElevation(x: number, z: number): number {
  return Math.sin(x * 0.05) * 1.8 + Math.cos(z * 0.04) * 1.5 + (x * 0.02 + z * 0.015) * 1.5;
}

const HEATMAP_STOPS = [
  { t: 0.0, color: new THREE.Color('#1d4ed8') }, // -4.5m: Vùng trũng thoát nước
  { t: 0.25, color: new THREE.Color('#06b6d4') }, // -2.2m: Thấp
  { t: 0.5, color: new THREE.Color('#22c55e') }, //  0.0m: Trung bình
  { t: 0.75, color: new THREE.Color('#eab308') }, // +2.2m: Cao
  { t: 1.0, color: new THREE.Color('#ef4444') }, // +4.5m: Đỉnh đồi
];

function sampleDemColor(normT: number, outColor: THREE.Color): void {
  const t = THREE.MathUtils.clamp(normT, 0, 1);
  for (let i = 0; i < HEATMAP_STOPS.length - 1; i++) {
    const a = HEATMAP_STOPS[i];
    const b = HEATMAP_STOPS[i + 1];
    if (t >= a.t && t <= b.t) {
      const localT = (t - a.t) / (b.t - a.t);
      outColor.copy(a.color).lerp(b.color, localT);
      return;
    }
  }
  outColor.copy(HEATMAP_STOPS[HEATMAP_STOPS.length - 1].color);
}

export function addSceneLighting(scene: THREE.Scene): void {
  const hemiLight = new THREE.HemisphereLight('#dbeafe', '#0f172a', 0.75);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#fffbeb', 1.45);
  dirLight.position.set(42, 68, 36);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 180;
  const d = 62;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.025;
  dirLight.shadow.radius = 2.5;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight('#60a5fa', 0.5);
  rimLight.position.set(-45, 32, -40);
  scene.add(rimLight);
}

export function createTerrainMesh(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(140, 140, 96, 96);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));

    color.set('#142826');
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const grassTex = createProceduralTexture('grass', '#183631', '#1f463f', 24, 24);
  const mat = new THREE.MeshStandardMaterial({
    map: grassTex,
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0.02,
    vertexColors: false,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.position.y = 0;
  mesh.userData.grassMap = grassTex;

  // Lớp lưới tam giác TIN phủ thanh mảnh lên trên bề mặt (không làm rỗng nền cỏ/bản đồ cao độ)
  const tinMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    wireframe: true,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const tinOverlay = new THREE.Mesh(geo, tinMat);
  tinOverlay.name = 'TINWireframeOverlay';
  tinOverlay.position.y = 0.035;
  tinOverlay.visible = false;
  mesh.add(tinOverlay);
  mesh.userData.tinOverlay = tinOverlay;

  return mesh;
}

export function updateTerrainAppearance(
  terrainMesh: THREE.Mesh,
  showWireframe: boolean,
  slopeHeatmap: boolean,
  showSubsurface: boolean
): void {
  const mat = terrainMesh.material as THREE.MeshStandardMaterial;
  const geo = terrainMesh.geometry;
  const pos = geo.attributes.position;
  const colorAttr = geo.attributes.color as THREE.BufferAttribute;
  const grassMap = terrainMesh.userData.grassMap as THREE.Texture | undefined;
  const tinOverlay = terrainMesh.userData.tinOverlay as THREE.Mesh | undefined;

  // Giữ nền đất đặc sắc nét, bật/tắt lớp lưới TIN phủ riêng bên trên
  mat.wireframe = false;
  if (tinOverlay) {
    tinOverlay.visible = showWireframe;
    const tinMat = tinOverlay.material as THREE.MeshBasicMaterial;
    tinMat.color.set(slopeHeatmap ? '#f8fafc' : '#38bdf8');
    tinMat.opacity = slopeHeatmap ? 0.28 : 0.4;
  }

  // Giữ nguyên hoàn toàn hành vi Huyệt ngầm (Trục Z)
  mat.transparent = showSubsurface;
  mat.opacity = showSubsurface ? 0.35 : 1.0;
  mat.depthWrite = !showSubsurface;

  if (slopeHeatmap && colorAttr) {
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const demY = getDemElevation(x, z);
      const t = (demY + 4.5) / 9.0; // Dải cao độ thực tế [-4.5m .. +4.5m]
      sampleDemColor(t, c);

      // Tạo đường đồng mức (contour band) nhẹ mỗi 1.5m cao độ để dễ đọc địa hình
      const contourFrac = Math.abs(((demY + 15) % 1.5) - 0.75);
      if (contourFrac > 0.71) {
        c.multiplyScalar(0.84);
      }

      colorAttr.setXYZ(i, c.r, c.g, c.b);
    }
    colorAttr.needsUpdate = true;
    mat.map = null;
    mat.vertexColors = true;
    mat.color.set('#ffffff');
    mat.roughness = 0.88;
  } else {
    mat.map = grassMap || null;
    mat.vertexColors = false;
    mat.color.set('#ffffff');
    mat.roughness = 0.9;
  }

  mat.needsUpdate = true;
}
