import * as THREE from 'three';
import { GraveLot } from '../../../types/cemetery';
import { SharedGraveAssets, createLabelTexture } from '../utils/threeHelpers';
import { getTerrainHeight } from './terrainBuilder';

const MONUMENT_CENTER_X = 0;
const MONUMENT_CENTER_Z = -21.5;

// Shared geometries & materials dùng chung cho dấu hiệu "Đặt trước" (tối ưu hiệu năng)
const markerPostGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.65, 10);
const markerCapGeo = new THREE.SphereGeometry(0.085, 12, 12);
const reserveSignPostGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.72, 10);
const reserveSignBoardGeo = new THREE.BoxGeometry(0.88, 0.32, 0.06);

const markerPostMat = new THREE.MeshStandardMaterial({
  color: '#f59e0b',
  roughness: 0.4,
  metalness: 0.25,
});
const markerCapMat = new THREE.MeshStandardMaterial({
  color: '#fef08a',
  emissive: '#f59e0b',
  emissiveIntensity: 0.45,
  roughness: 0.3,
});
const reserveBoardMat = new THREE.MeshStandardMaterial({
  color: '#b45309',
  roughness: 0.5,
  metalness: 0.15,
});

export function buildGraveUnit(
  grave: GraveLot,
  isSelected: boolean,
  showSubsurface: boolean,
  shared: SharedGraveAssets,
  maxAnisotropy: number
): { unit: THREE.Group; ring: THREE.Mesh | null } {
  const unit = new THREE.Group();
  unit.userData.graveData = grave;

  const [gx, , gz] = grave.position;
  const groundY = getTerrainHeight(gx, gz);
  unit.position.set(gx, groundY, gz);

  // Xoay hướng tâm về Tượng Đài (0, -21.5)
  unit.lookAt(MONUMENT_CENTER_X, groundY, MONUMENT_CENTER_Z);

  const status = (grave.trang_thai || '').toLowerCase();
  const hasOwner = Boolean(grave.nguoi_mat?.ho_ten?.trim());

  // Chỉ dựng mộ 3D / cọc đặt trước khi lô thực sự có hồ sơ chủ (nguoi_mat)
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

  const baseMat = isSelected
    ? shared.materials.selectedHighlight
    : isOccupied
      ? shared.materials.occupiedBase
      : isReserved
        ? shared.materials.reservedBase
        : shared.materials.emptyBase;

  const slabMat = isSelected
    ? shared.materials.selectedHighlight
    : shared.materials.occupiedSlab;

  // 1. Nền lô đất & bóng tiếp xúc (luôn có để người dùng click chọn)
  const shadow = new THREE.Mesh(shared.geometries.contactShadow, shared.materials.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  unit.add(shadow);

  const plinth = new THREE.Mesh(shared.geometries.basePlinth, baseMat);
  plinth.position.y = 0.1;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  unit.add(plinth);

  const labelTex = createLabelTexture(grave.ma_lo_dat, maxAnisotropy);
  const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
  const labelMesh = new THREE.Mesh(shared.geometries.labelPlane, labelMat);

  // 2. Phân loại hiển thị theo trạng thái dữ liệu
  if (isOccupied) {
    // ĐÃ AN TÁNG -> Dựng đầy đủ ngôi mộ 3D + bia mộ + bát hương gọn trong 1.50m x 2.20m
    const slab = new THREE.Mesh(shared.geometries.mainSlab, slabMat);
    slab.position.y = 0.37;
    slab.castShadow = true;
    slab.receiveShadow = true;
    unit.add(slab);

    const accent = new THREE.Mesh(shared.geometries.topAccent, shared.materials.headstoneDark);
    accent.position.y = 0.58;
    accent.castShadow = true;
    accent.receiveShadow = true;
    unit.add(accent);

    const headstone = new THREE.Mesh(shared.geometries.headstone, shared.materials.headstoneDark);
    headstone.position.set(0, 0.98, -0.78);
    headstone.castShadow = true;
    headstone.receiveShadow = true;
    unit.add(headstone);

    const trim = new THREE.Mesh(shared.geometries.headstoneTrim, shared.materials.goldTrim);
    trim.position.set(0, 1.47, -0.78);
    trim.castShadow = true;
    unit.add(trim);

    const bowl = new THREE.Mesh(shared.geometries.incenseBowl, shared.materials.incenseMetal);
    bowl.position.set(0, 0.7, -0.4);
    bowl.castShadow = true;
    unit.add(bowl);

    // Nhãn mã lô gắn đứng trên mặt bia mộ
    labelMesh.position.set(0, 1.02, -0.67);
    unit.add(labelMesh);
  } else if (isReserved) {
    // ĐÃ ĐẶT TRƯỚC -> 4 cọc mốc góc nằm gọn trong biên 1.50m x 2.20m
    const cornerCoords: [number, number][] = [
      [-0.58, -0.94],
      [0.58, -0.94],
      [-0.58, 0.94],
      [0.58, 0.94],
    ];

    cornerCoords.forEach(([cx, cz]) => {
      const post = new THREE.Mesh(markerPostGeo, markerPostMat);
      post.position.set(cx, 0.42, cz);
      post.castShadow = true;

      const cap = new THREE.Mesh(markerCapGeo, markerCapMat);
      cap.position.set(cx, 0.76, cz);

      unit.add(post, cap);
    });

    // Biển cắm đầu lô ghi mã lô đặt trước
    const signPost = new THREE.Mesh(reserveSignPostGeo, markerPostMat);
    signPost.position.set(0, 0.45, -0.68);
    signPost.castShadow = true;

    const signBoard = new THREE.Mesh(reserveSignBoardGeo, reserveBoardMat);
    signBoard.position.set(0, 0.75, -0.68);
    signBoard.castShadow = true;

    labelMesh.position.set(0, 0.75, -0.64);
    labelMesh.scale.set(0.85, 0.85, 1);

    unit.add(signPost, signBoard, labelMesh);
  } else {
    // CÒN TRỐNG -> Chỉ để lô đất phẳng với nhãn mã lô nằm trên mặt nền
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

  // 4. Huyệt ngầm (nếu người dùng bật chế độ Trục Z)
  if (showSubsurface) {
    const vault = new THREE.Mesh(shared.geometries.subsurfaceVault, shared.materials.subsurfaceVault);
    vault.position.y = -0.72;
    unit.add(vault);
  }

  return { unit, ring };
}

export function populateRouteGroup(routeGroup: THREE.Group, routePath: [number, number, number][]): void {
  const points = routePath.map(([x, , z]) => new THREE.Vector3(x, getTerrainHeight(x, z) + 0.35, z));
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.max(points.length * 16, 32), 0.16, 12, false);
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.1,
    clearcoat: 0.9,
  });

  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  routeGroup.add(tube);

  const nodeGeo = new THREE.SphereGeometry(0.28, 16, 16);
  const nodeMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });

  [points[0], points[points.length - 1]].forEach((pt) => {
    const marker = new THREE.Mesh(nodeGeo, nodeMat);
    marker.position.copy(pt);
    routeGroup.add(marker);
  });
}