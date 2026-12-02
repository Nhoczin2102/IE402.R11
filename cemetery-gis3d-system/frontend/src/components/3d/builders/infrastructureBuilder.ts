import * as THREE from 'three';
import { InfrastructureItem, RoadSegmentItem } from '../../../services/cemeteryApi';
import { getTerrainHeight } from './terrainBuilder';
import {
  extractPolygonRing,
  getRingCentroid,
  getRingBounds,
  buildGate3D,
  buildMonument3D,
  buildBuilding3D,
  buildFence3D,
} from './infrastructureStructures';
import {
  createTreeAssetPool,
  createAncientBanyanTree,
  createTallParkTree,
} from './cemeteryTrees';
import {
  createParkingAssetPool,
  createVisitorParkingLot,
  createStaffParkingLot,
  createStaffSurroundDecor,
} from './cemeteryParkingLots';
import {
  createRoadAssetPool,
  createRoadRibbon3D,
  createRoadIntersectionOctagon3D,
  detectMajorIntersections,
  classifyRoadKind,
  RoadAvoidZone,
  RoadKind,
  RoadSegmentRef,
} from './cemeteryRoads';
import { createHedgeAssetPool } from './fenceHedge';

interface NormalizedRoad {
  id: string;
  kind: RoadKind;
  width: number;
  points: [number, number][];
  suppressStartCap: boolean;
  suppressEndCap: boolean;
}

interface PlannedParkingLot {
  id: string;
  isGuest: boolean;
  cx: number;
  cz: number;
  scale: number;
  entryWidth: number;
  outerStallsPerRow: number;
  centerStallsPerSide: number;
  localWidth: number;
  localDepth: number;
  rotationY: number;
  worldRectPoly: [number, number][];
}

function buildRotatedRectPoly(
  cx: number,
  cz: number,
  localWidth: number,
  localDepth: number,
  rotationY: number
): [number, number][] {
  const hw = localWidth / 2;
  const hd = localDepth / 2;
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  const corners: [number, number][] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [-hw, -hd],
  ];
  return corners.map(([lx, lz]) => [
    cx + lx * cos + lz * sin,
    cz - lx * sin + lz * cos,
  ]);
}

function planParkingAndSnapRoad(
  id: string,
  ring: [number, number][],
  normalizedRoads: NormalizedRoad[]
): PlannedParkingLot {
  const isGuest = id.includes('GUEST');
  const [rawCx, rawCz] = getRingCentroid(ring);
  const bounds = getRingBounds(ring);

  let bestRoad: NormalizedRoad | null = null;
  let bestEnd: 'start' | 'end' = 'end';
  let bestDist = 28;
  let bestA: [number, number] = [0, rawCz];
  let bestB: [number, number] = [rawCx, rawCz];

  for (const road of normalizedRoads) {
    if (road.kind === 'walkway' || road.kind === 'ring_road' || road.points.length < 2) {
      continue;
    }
    const pts = road.points;
    const candidates: Array<{
      end: 'start' | 'end';
      a: [number, number];
      b: [number, number];
    }> = [
      { end: 'start', a: pts[1], b: pts[0] },
      { end: 'end', a: pts[pts.length - 2], b: pts[pts.length - 1] },
    ];

    for (const cand of candidates) {
      const d = Math.hypot(cand.b[0] - rawCx, cand.b[1] - rawCz);
      const weightedDist = road.kind === 'branch_road' ? d : d + 8;
      if (weightedDist < bestDist) {
        bestDist = weightedDist;
        bestRoad = road;
        bestEnd = cand.end;
        bestA = cand.a;
        bestB = cand.b;
      }
    }
  }

  let dirX = isGuest ? -1 : 1;
  let dirZ = 0;
  if (bestRoad) {
    const vx = bestB[0] - bestA[0];
    const vz = bestB[1] - bestA[1];
    const vLen = Math.hypot(vx, vz);
    if (vLen > 0.2) {
      dirX = vx / vLen;
      dirZ = vz / vLen;
    }
  }

  const roadWidth = bestRoad ? bestRoad.width : isGuest ? 4.0 : 3.2;

  // Cấu hình kích thước mở rộng hợp lý theo quỹ đất thực tế của từng cánh:
  // - Bãi xe KHÁCH (trái): 8 ô/hàng ngoài + 5 ô/bên giữa, scale 1.05 (~27.3m x 22.05m), miệng vào bên +X
  // - Bãi xe NHÂN VIÊN (phải): scale 1.18 (~14.4m dọc đường x 17.9m ngang), miệng vào bên +Z xoay về -X
  const outerStallsPerRow = 8;
  const centerStallsPerSide = 5;
  const scale = isGuest ? 1.05 : 1.18;
  const entryWidth = Number((roadWidth / scale).toFixed(2));

  const rawLotW = isGuest ? Math.max(18, outerStallsPerRow * 2.45 + 6.4) : 15.2;
  const rawLotD = isGuest ? 21.0 : 12.2;
  const localWidth = Number((rawLotW * scale).toFixed(2));
  const localDepth = Number((rawLotD * scale).toFixed(2));

  // Chiều sâu dọc theo hướng đường đi vào:
  // - Visitor lot: lối vào nằm ở cạnh +X => dọc đường là localWidth, rotationY = atan2(dirZ, -dirX)
  // - Staff lot:   lối vào nằm ở cạnh +Z => dọc đường là localDepth, rotationY = atan2(-dirX, -dirZ)
  const spanAlongEntry = isGuest ? localWidth : localDepth;
  const rotationY = isGuest ? Math.atan2(dirZ, -dirX) : Math.atan2(-dirX, -dirZ);

  let cx = rawCx;
  let cz = rawCz;

  if (bestRoad) {
    // Neo miệng lối vào trực tiếp tại đầu nhánh đường `bestB` (tọa độ tuyệt đối, không cộng dồn từ bestA)
    const entryX = bestB[0] - dirX * 0.45;
    const entryZ = bestB[1] - dirZ * 0.45;

    cx = entryX + dirX * (spanAlongEntry / 2);
    cz = entryZ + dirZ * (spanAlongEntry / 2);

    const snappedEnd: [number, number] = [entryX + dirX * 0.32, entryZ + dirZ * 0.32];

    if (bestEnd === 'start') {
      bestRoad.points[0] = snappedEnd;
      bestRoad.suppressStartCap = true;
    } else {
      bestRoad.points[bestRoad.points.length - 1] = snappedEnd;
      bestRoad.suppressEndCap = true;
    }
  }

  const worldRectPoly = buildRotatedRectPoly(cx, cz, localWidth, localDepth, rotationY);

  return {
    id,
    isGuest,
    cx,
    cz,
    scale,
    entryWidth,
    outerStallsPerRow,
    centerStallsPerSide,
    localWidth,
    localDepth,
    rotationY,
    worldRectPoly,
  };
}

export function createInfrastructureGroup(
  infrastructures: InfrastructureItem[] = [],
  roads: RoadSegmentItem[] = [],
  _maxAnisotropy = 4
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CemeteryInfrastructureGroup';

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

  // Chuẩn hóa mạng lưới đường
  const normalizedRoads: NormalizedRoad[] = [];
  roads.forEach((road, idx) => {
    const coords = road.geojson?.coordinates;
    if (!coords || coords.length < 2) return;
    const id = String(road.ma_tuyen_duong || `ROAD-${idx}`);
    const width = Number(road.chieu_rong_duong) || 3.0;
    const kind = classifyRoadKind(id, road.loai_duong || '', width);
    normalizedRoads.push({
      id,
      kind,
      width,
      points: coords.map((c) => [c[0], c[1]]),
      suppressStartCap: false,
      suppressEndCap: false,
    });
  });

  // Thu vị trí cổng, tượng đài, nhà tang lễ/lưu tro cốt để đèn trụ lùn tự động né
  const lampAvoidZones: RoadAvoidZone[] = [];
  for (const inf of infrastructures) {
    const id = inf.ma_ha_tang || '';
    if (id.startsWith('HT-GATE') || id.startsWith('HT-MON') || id.startsWith('HT-BLD')) {
      const r = extractPolygonRing(inf.geojson);
      if (r.length >= 3) {
        const [gx, gz] = getRingCentroid(r);
        const bounds = getRingBounds(r);
        const radius = id.startsWith('HT-MON')
          ? 9.2
          : id.startsWith('HT-GATE')
            ? 5.0
            : Math.max(bounds.width, bounds.depth) * 0.42;
        lampAvoidZones.push({ x: gx, z: gz, radius });
      }
    }
  }

  // Bắt khớp các bãi đỗ xe chữ nhật thẳng trục với đầu đường nhánh
  const plannedParkingMap = new Map<string, PlannedParkingLot>();
  const parkingClipPolys: [number, number][][] = [];
  for (const inf of infrastructures) {
    const id = inf.ma_ha_tang || '';
    if (id.startsWith('HT-PARK')) {
      const r = extractPolygonRing(inf.geojson);
      if (r.length >= 3) {
        const planned = planParkingAndSnapRoad(id, r, normalizedRoads);
        plannedParkingMap.set(id, planned);
        parkingClipPolys.push(planned.worldRectPoly);
      }
    }
  }

  // Tự động phát hiện nút ngã tư chính để đặt Quảng trường Bát Giác
  const majorIntersections = detectMajorIntersections(normalizedRoads);

  const allRoadSegments: RoadSegmentRef[] = [];
  for (const road of normalizedRoads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      allRoadSegments.push({
        roadId: road.id,
        p1: road.points[i],
        p2: road.points[i + 1],
        width: road.width,
      });
    }
  }

  const roadPool = createRoadAssetPool();
  const parkingPool = createParkingAssetPool();
  const treePool = createTreeAssetPool();
  const hedgePool = createHedgeAssetPool();

  const disposers: Array<() => void> = [];
  const treeUpdaters: Array<(elapsedTime: number, windStrength?: number) => void> = [];

  // 1. Dựng toàn bộ mạng lưới đường lát đá ô vuông, viền cam đất & đèn trụ đá lùn
  normalizedRoads.forEach((road, idx) => {
    const isMainOrBranch = road.kind === 'main_avenue' || road.kind === 'branch_road';
    const ribbon = createRoadRibbon3D({
      roadId: road.id,
      kind: road.kind,
      width: road.width,
      points: road.points,
      roadIndex: idx,
      parkingPolys: parkingClipPolys,
      allRoadSegments,
      intersections: majorIntersections,
      lampAvoidZones,
      suppressStartCap: road.suppressStartCap,
      suppressEndCap: road.suppressEndCap,
      getElevation: getTerrainHeight,
      includeCurbs: isMainOrBranch,
      includePathLanterns: isMainOrBranch,
      lanternSpacing: 6.8,
      sharedPool: roadPool,
    });
    disposers.push(ribbon.userData.dispose);
    group.add(ribbon);
  });

  // 1b. Dựng Quảng trường Bát Giác đồng tâm tại ngã tư trung tâm
  majorIntersections.forEach((node) => {
    const octPlaza = createRoadIntersectionOctagon3D(node, getTerrainHeight, roadPool, true);
    disposers.push(octPlaza.userData.dispose);
    group.add(octPlaza);
  });

  // 2. Dựng các đối tượng hạ tầng theo tiền tố ma_ha_tang
  let bigTreeIdx = 0;
  let parkTreeIdx = 0;

  for (const inf of infrastructures) {
    const id = inf.ma_ha_tang || '';
    const height = Number(inf.chieu_cao_3d) || 2.0;
    const ring = extractPolygonRing(inf.geojson);
    if (ring.length < 3) continue;

    if (id.startsWith('HT-BUSH')) {
      continue;
    }

    if (id.startsWith('HT-FENCE')) {
      group.add(buildFence3D(ring, height || 2.4, fenceMat, buildingMats, id, hedgePool));
    } else if (id.startsWith('HT-PARK')) {
      const planned = plannedParkingMap.get(id);
      if (planned) {
        const baseY = getTerrainHeight(planned.cx, planned.cz);
        const parkingLot = planned.isGuest
          ? createVisitorParkingLot({
              scale: planned.scale,
              position: [planned.cx, baseY, planned.cz],
              rotationY: planned.rotationY,
              elevationY: 0.11,
              entryWidth: planned.entryWidth,
              outerStallsPerRow: planned.outerStallsPerRow,
              centerStallsPerSide: planned.centerStallsPerSide,
              includeVehicles: true,
              castShadow: true,
              sharedPool: parkingPool,
            })
          : createStaffParkingLot({
              scale: planned.scale,
              position: [planned.cx, baseY, planned.cz],
              rotationY: planned.rotationY,
              elevationY: 0.11,
              entryWidth: planned.entryWidth,
              includeVehicles: true,
              includeCanopies: true,
              castShadow: true,
              sharedPool: parkingPool,
            });
        disposers.push(parkingLot.userData.dispose);
        group.add(parkingLot);

        // Trang trí 2 cụm tiểu cảnh ghế đá + bồn hoa + đèn vườn ở khoảng đất trống Bắc & Nam bãi xe nhân viên
        if (!planned.isGuest) {
          const decorSpots: Array<{ x: number; z: number; rot: number }> = [
            { x: planned.cx - 0.6, z: planned.cz - planned.localWidth / 2 - 4.4, rot: 0 },
            { x: planned.cx - 2.4, z: planned.cz + planned.localWidth / 2 + 4.6, rot: 0.35 },
          ];
          decorSpots.forEach((spot) => {
            const decor = createStaffSurroundDecor(
              [spot.x, getTerrainHeight(spot.x, spot.z), spot.z],
              spot.rot,
              parkingPool,
              true
            );
            disposers.push(decor.userData.dispose);
            group.add(decor);
          });
        }
      }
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
      // Bỏ qua cây nếu nằm lọt bên trong diện tích bãi giữ xe hoặc tiểu cảnh nghỉ chân
      let overlapsParkingOrDecor = false;
      for (const p of plannedParkingMap.values()) {
        const halfX = (p.isGuest ? p.localWidth : p.localDepth) / 2 + 1.6;
        const halfZ = (p.isGuest ? p.localDepth : p.localWidth) / 2 + 1.6;
        if (Math.abs(cx - p.cx) < halfX && Math.abs(cz - p.cz) < halfZ) {
          overlapsParkingOrDecor = true;
          break;
        }
      }
      if (overlapsParkingOrDecor) continue;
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

  group.userData.updateTrees = (elapsedTime: number, windStrength = 1): void => {
    for (let i = 0; i < treeUpdaters.length; i++) {
      treeUpdaters[i](elapsedTime, windStrength);
    }
  };

  group.userData.dispose = (): void => {
    disposers.forEach((fn) => fn());
    roadPool.dispose();
    parkingPool.dispose();
    treePool.dispose();
    hedgePool.dispose();
    fenceMat.dispose();
    gatePillarMat.dispose();
    gateRoofMat.dispose();
    monumentStoneMat.dispose();
    monumentAccentMat.dispose();
    Object.values(buildingMats).forEach((m) => m.dispose());
  };

  return group;
}