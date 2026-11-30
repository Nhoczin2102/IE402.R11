import * as THREE from 'three';
import { InfrastructureItem, RoadSegmentItem } from '../../../services/cemeteryApi';
import { getTerrainHeight } from './terrainBuilder';
import {
  extractPolygonRing,
  getRingCentroid,
  buildGate3D,
  buildMonument3D,
  buildBuilding3D,
  buildFence3D,
  buildParkingLot3D,
} from './infrastructureStructures';
import {
  createTreeAssetPool,
  createAncientBanyanTree,
  createTallParkTree,
} from './cemeteryTrees';
function createExtrudedFootprint(
  ring: [number, number][],
  height: number,
  material: THREE.Material,
  yOffset = -0.2,
  castShadow = true
): THREE.Mesh | null {
  if (ring.length < 3) return null;
  const shape = new THREE.Shape();
  ring.forEach(([x, z], idx) => {
    // Khi xoay -PI/2 quanh trục X: (shapeX, shapeY) -> (x, 0, -shapeY)
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);

  const [cx, cz] = getRingCentroid(ring);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = getTerrainHeight(cx, cz) + yOffset;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}


function buildRoadRibbon(road: RoadSegmentItem, roadMat: THREE.Material): THREE.Group | null {
  const coords = road.geojson?.coordinates;
  if (!coords || coords.length < 2) return null;

  const grp = new THREE.Group();
  const width = Number(road.chieu_rong_duong) || 3.0;
  const isWalkway =
    width < 2.0 ||
    road.loai_duong === 'LOI_DI_BO' ||
    String(road.ma_tuyen_duong || '').startsWith('TD-WALK');

  // Đường chính cao hơn lối đi bộ để tránh z-fighting tại ngã ba
  const baseElevationOffset = isWalkway ? 0.045 : 0.08;
  const thickness = isWalkway ? 0.07 : 0.12;
  const jointGeo = new THREE.CylinderGeometry(width / 2, width / 2, thickness, 20);

  for (let i = 0; i < coords.length - 1; i++) {
    const [x1, z1] = coords[i];
    const [x2, z2] = coords[i + 1];
    const p1 = new THREE.Vector3(x1, getTerrainHeight(x1, z1) + baseElevationOffset, z1);
    const p2 = new THREE.Vector3(x2, getTerrainHeight(x2, z2) + baseElevationOffset, z2);
    const len = p1.distanceTo(p2);
    if (len < 0.05) continue;

    const segMesh = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, len), roadMat);
    segMesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    segMesh.lookAt(p2);
    segMesh.receiveShadow = true;
    grp.add(segMesh);

    const startJoint = new THREE.Mesh(jointGeo, roadMat);
    startJoint.position.copy(p1);
    startJoint.receiveShadow = true;
    grp.add(startJoint);

    if (i === coords.length - 2) {
      const endJoint = new THREE.Mesh(jointGeo, roadMat);
      endJoint.position.copy(p2);
      endJoint.receiveShadow = true;
      grp.add(endJoint);
    }
  }

  return grp;
}

export function createInfrastructureGroup(
  infrastructures: InfrastructureItem[] = [],
  roads: RoadSegmentItem[] = [],
  _maxAnisotropy = 4
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CemeteryInfrastructureGroup';

  // Vật liệu dùng chung để tối ưu draw call & bộ nhớ GPU
  const roadMat = new THREE.MeshStandardMaterial({ color: '#cdb5e1', roughness: 0.88, metalness: 0.05 });
  const walkwayMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85, metalness: 0.05 });
  const parkingMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.92, metalness: 0.05 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.75, metalness: 0.15 });
  const gatePillarMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6, metalness: 0.1 });
  const gateRoofMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5, metalness: 0.2 });

  const monumentStoneMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.25,
  });
  const monumentAccentMat = new THREE.MeshStandardMaterial({
    color: '#a16207',
    roughness: 0.65,
    metalness: 0.3,
    envMapIntensity: 0.35,
  });

  const buildingMats = {
    wall: new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.78, metalness: 0.03 }),
    roof: new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.62, metalness: 0.12 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#3b1808', roughness: 0.55, metalness: 0.14 }),
    stonePlinth: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78, metalness: 0.08 }),
    darkStone: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82, metalness: 0.08 }),
    goldAccent: new THREE.MeshStandardMaterial({
      color: '#b45309',
      roughness: 0.45,
      metalness: 0.65,
      envMapIntensity: 0.45,
    }),
    warmWindow: new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      roughness: 0.28,
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.6,
      roughness: 0.25,
    }),
    shrubGreen: new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.88 }),
  };

  const bushMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.9 });

  // 1. Dựng toàn bộ tuyến đường giao thông & lối đi bộ nội bộ
  for (const road of roads) {
    const isWalkway =
      Number(road.chieu_rong_duong) < 2.0 ||
      road.loai_duong === 'LOI_DI_BO' ||
      String(road.ma_tuyen_duong || '').startsWith('TD-WALK');
    const ribbon = buildRoadRibbon(road, isWalkway ? walkwayMat : roadMat);
    if (ribbon) group.add(ribbon);
  }

  // Thu trước tọa độ các cây đại thụ để bãi giữ xe tự nhường không gian cho rễ & tán cây
  const bigTreePositions: [number, number][] = [];
  for (const inf of infrastructures) {
    if ((inf.ma_ha_tang || '').startsWith('HT-BIGTREE')) {
      const r = extractPolygonRing(inf.geojson);
      if (r.length >= 3) bigTreePositions.push(getRingCentroid(r));
    }
  }

  const treePool = createTreeAssetPool();
  const treeUpdaters: Array<(elapsedTime: number, windStrength?: number) => void> = [];
  let bigTreeIdx = 0;
  let parkTreeIdx = 0;

  // Gom tọa độ 165 bụi cây để dựng bằng 1 InstancedMesh duy nhất
  const bushPositions: [number, number, number][] = [];

  // 2. Dựng 187 đối tượng hạ tầng theo tiền tố ma_ha_tang
  for (const inf of infrastructures) {
    const id = inf.ma_ha_tang || '';
    const height = Number(inf.chieu_cao_3d) || 2.0;
    const ring = extractPolygonRing(inf.geojson);
    if (ring.length < 3) continue;

    if (id.startsWith('HT-BUSH')) {
      const [cx, cz] = getRingCentroid(ring);
      bushPositions.push([cx, getTerrainHeight(cx, cz) + height / 2 - 0.1, cz]);
      continue;
    }

    if (id.startsWith('HT-FENCE')) {
      group.add(buildFence3D(ring, height || 2.4, fenceMat, buildingMats, id));
    } else if (id.startsWith('HT-PARK')) {
      const isGuest = id.includes('GUEST');
      group.add(buildParkingLot3D(ring, isGuest, parkingMat, buildingMats, bigTreePositions));
    } else if (id.startsWith('HT-GATE')) {
      group.add(buildGate3D(ring, height || 6.0, gatePillarMat, gateRoofMat, id));
    } else if (id.startsWith('HT-MON')) {
      group.add(
        buildMonument3D(ring, height || 15.0, monumentStoneMat, monumentAccentMat, buildingMats)
      );
    } else if (id.startsWith('HT-BLD')) {
      const bldTitle = id === 'HT-BLD-2' ? 'NHÀ LƯU TRO CỐT' : 'NHÀ TANG LỄ';
      group.add(buildBuilding3D(ring, height || 7.5, buildingMats, bldTitle, _maxAnisotropy));
    } else if (id.startsWith('HT-BIGTREE')) {
      const [cx, cz] = getRingCentroid(ring);
      bigTreeIdx += 1;
      const banyan = createAncientBanyanTree({
        scale: Number(((height || 14.0) / 8.8).toFixed(2)),
        position: [cx, getTerrainHeight(cx, cz) - 0.05, cz],
        rotationY: bigTreeIdx * 1.15,
        seed: bigTreeIdx * 7 + 3,
        castShadow: true,
        includeAerialRoots: true,
        sharedPool: treePool,
      });
      treeUpdaters.push(banyan.userData.update);
      group.add(banyan);
    } else if (id.startsWith('HT-TREE')) {
      const [cx, cz] = getRingCentroid(ring);
      parkTreeIdx += 1;
      const parkTree = createTallParkTree({
        variant: 'auto',
        scale: Number(((height || 5.5) / 6.0).toFixed(2)),
        position: [cx, getTerrainHeight(cx, cz) - 0.04, cz],
        rotationY: parkTreeIdx * 0.95,
        seed: parkTreeIdx,
        castShadow: true,
        sharedPool: treePool,
      });
      treeUpdaters.push(parkTree.userData.update);
      group.add(parkTree);
    }
  }

  // 3. InstancedMesh cho 165 bụi cây vuông sát tường (60 FPS)
  if (bushPositions.length > 0) {
    const bushGeo = new THREE.BoxGeometry(2.2, 1.2, 2.2);
    const bushInstanced = new THREE.InstancedMesh(bushGeo, bushMat, bushPositions.length);
    const dummy = new THREE.Object3D();

    bushPositions.forEach(([x, y, z], index) => {
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      bushInstanced.setMatrixAt(index, dummy.matrix);
    });

    bushInstanced.instanceMatrix.needsUpdate = true;
    bushInstanced.castShadow = true;
    bushInstanced.receiveShadow = true;
    group.add(bushInstanced);
  }

  group.userData.updateTrees = (elapsedTime: number, windStrength = 1): void => {
    for (let i = 0; i < treeUpdaters.length; i++) {
      treeUpdaters[i](elapsedTime, windStrength);
    }
  };

  return group;
}