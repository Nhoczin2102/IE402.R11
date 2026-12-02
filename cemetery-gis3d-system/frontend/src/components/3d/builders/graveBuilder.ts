import * as THREE from 'three';
import { GraveLot } from '../../../types/cemetery';
import { SharedGraveAssets, createLabelTexture } from '../utils/threeHelpers';
import { getTerrainHeight } from './terrainBuilder';
import {
  PlotAssetPool,
  createPlotAssetPool,
  createCemeteryPlot,
} from './cemeteryPlots';

const MONUMENT_CENTER_X = 0;
const MONUMENT_CENTER_Z = -21.5;

// Tỷ lệ 0.88 giúp kích thước phủ bì (1.66x2.46 -> 1.46x2.16m) nằm gọn trong ô quy hoạch 1.50x2.20m
const PLOT_SCALE = 0.88;

let cachedPlotPool: PlotAssetPool | null = null;

/**
 * Lấy pool dùng chung cho toàn bộ 240 lô mộ và đăng ký vào shared.geoSet / shared.matSet
 * để disposeGroup() trong CemeteryViewport3D không hủy nhầm tài nguyên dùng chung khi đổi chọn mộ.
 */
function getRegisteredPlotPool(shared: SharedGraveAssets): PlotAssetPool {
  if (!cachedPlotPool) {
    cachedPlotPool = createPlotAssetPool();
  }
  Object.values(cachedPlotPool.geometries).forEach((g) => shared.geoSet.add(g));
  Object.values(cachedPlotPool.materials).forEach((m) => shared.matSet.add(m));
  return cachedPlotPool;
}

export function buildGraveUnit(
  grave: GraveLot,
  isSelected: boolean,
  showSubsurface: boolean,
  shared: SharedGraveAssets,
  maxAnisotropy: number,
  isHighlighted = false
): { unit: THREE.Group; ring: THREE.Mesh | null; highlightCurtain: THREE.Mesh | null } {
  const unit = new THREE.Group();
  unit.userData.graveData = grave;

  const [gx, , gz] = grave.position;
  const groundY = getTerrainHeight(gx, gz);
  unit.position.set(gx, groundY, gz);

  // Xoay hướng tâm (+Z) về Tượng Đài (0, -21.5)
  unit.lookAt(MONUMENT_CENTER_X, groundY, MONUMENT_CENTER_Z);

  const status = (grave.trang_thai || '').toLowerCase();
  const hasOwner = Boolean(grave.nguoi_mat?.ho_ten?.trim());

  // Chỉ dựng mộ 3D / lô đặt trước khi lô thực sự có hồ sơ chủ (nguoi_mat)
  const isOccupied =
    hasOwner &&
    (status.includes('an táng') ||
      status.includes('an tang') ||
      status.includes('sử dụng') ||
      status.includes('su dung') ||
      status.includes('occupied') ||
      (!status.includes('đặt') && !status.includes('dat') && !status.includes('reserved')));

  const isReserved =
    hasOwner &&
    !isOccupied &&
    (status.includes('đặt') || status.includes('dat') || status.includes('reserved'));

  // 1. Bóng tiếp xúc nền đất
  const shadow = new THREE.Mesh(shared.geometries.contactShadow, shared.materials.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  unit.add(shadow);

  // 2. Dựng mô hình 3D theo trạng thái:
  //    - Đã an táng & Đã đặt trước: dùng mẫu 3D chi tiết mới từ cemeteryPlots.ts
  //    - Còn trống: giữ nguyên lô đất phẳng nhẹ như hiện tại
  if (isOccupied || isReserved) {
    const plotPool = getRegisteredPlotPool(shared);
    const subtitle = isOccupied
      ? grave.nguoi_mat?.ho_ten?.trim()
      : 'ĐÃ ĐẶT TRƯỚC';

    const plotModel = createCemeteryPlot({
      status: isOccupied ? 'occupied' : 'reserved',
      code: grave.ma_lo_dat,
      subtitle,
      scale: PLOT_SCALE,
      position: [0, 0.02, 0],
      rotationY: 0,
      castShadow: true,
      sharedPool: plotPool,
    });
    unit.add(plotModel);
  } else {
    const baseMat = isSelected ? shared.materials.selectedHighlight : shared.materials.emptyBase;
    const plinth = new THREE.Mesh(shared.geometries.basePlinth, baseMat);
    plinth.position.y = 0.1;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    unit.add(plinth);

    const labelTex = createLabelTexture(grave.ma_lo_dat, maxAnisotropy);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
    const labelMesh = new THREE.Mesh(shared.geometries.labelPlane, labelMat);
    labelMesh.rotation.x = -Math.PI / 2;
    labelMesh.position.set(0, 0.21, 0);
    unit.add(labelMesh);
  }

  // 3. Vòng sáng nhận diện khi người dùng click chọn bất kỳ lô nào
  let ring: THREE.Mesh | null = null;
  if (isSelected) {
    ring = new THREE.Mesh(shared.geometries.selectionRing, shared.materials.selectionRing);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    unit.add(ring);
  }

  // 4. Huyệt ngầm (chỉ hiển thị cho các lô ĐÃ AN TÁNG khi bật chế độ Trục Z)
  if (showSubsurface && isOccupied) {
    const vault = new THREE.Mesh(shared.geometries.subsurfaceVault, shared.materials.subsurfaceVault);
    vault.position.y = -0.72;
    unit.add(vault);
  }

  // 5. Hiệu ứng phát sáng theo trạng thái khi người dùng lọc phân loại
  let highlightCurtain: THREE.Mesh | null = null;
  if (isHighlighted) {
    const rawStatus = (grave.trang_thai || '').toLowerCase();
    const isStatusOccupied =
      rawStatus.includes('an táng') || rawStatus.includes('an tang') || rawStatus.includes('occupied');
    const isStatusReserved =
      !isStatusOccupied &&
      (rawStatus.includes('đặt') || rawStatus.includes('dat') || rawStatus.includes('reserved'));

    const rimMat = isStatusOccupied
      ? shared.materials.highlightOccupiedRim
      : isStatusReserved
        ? shared.materials.highlightReservedRim
        : shared.materials.highlightEmptyRim;

    const curtainMat = isStatusOccupied
      ? shared.materials.highlightOccupiedCurtain
      : isStatusReserved
        ? shared.materials.highlightReservedCurtain
        : shared.materials.highlightEmptyCurtain;

    const rim = new THREE.Mesh(shared.geometries.highlightRim, rimMat);
    rim.position.y = 0.045;
    unit.add(rim);

    highlightCurtain = new THREE.Mesh(shared.geometries.highlightCurtain, curtainMat);
    highlightCurtain.position.y = 0.08;
    unit.add(highlightCurtain);
  }

  return { unit, ring, highlightCurtain };
}

export function populateRouteGroup(routeGroup: THREE.Group, routePath: [number, number, number][]): void {
  const rawPts = routePath.map(([x, , z]) => new THREE.Vector3(x, getTerrainHeight(x, z) + 0.34, z));
  const points: THREE.Vector3[] = [];
  for (const pt of rawPts) {
    if (points.length === 0 || points[points.length - 1].distanceTo(pt) > 0.08) {
      points.push(pt);
    }
  }
  if (points.length < 2) return;

  // Dùng CurvePath gồm các đoạn thẳng bám khít tim đường (tránh CatmullRomCurve3 uốn võng lấn ra bãi cỏ ở ngã rẽ)
  const curvePath = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < points.length - 1; i++) {
    curvePath.add(new THREE.LineCurve3(points[i], points[i + 1]));
  }

  const tubeGeo = new THREE.TubeGeometry(curvePath, Math.max(points.length * 10, 40), 0.15, 10, false);
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.1,
    clearcoat: 0.85,
  });

  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  routeGroup.add(tube);

  const nodeGeo = new THREE.SphereGeometry(0.26, 16, 16);
  const nodeMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });

  [points[0], points[points.length - 1]].forEach((pt) => {
    const marker = new THREE.Mesh(nodeGeo, nodeMat);
    marker.position.copy(pt);
    routeGroup.add(marker);
  });
}