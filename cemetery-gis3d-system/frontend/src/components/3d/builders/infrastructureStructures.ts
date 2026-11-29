import * as THREE from 'three';
import { InfrastructureItem } from '../../../services/cemeteryApi';
import { getTerrainHeight } from './terrainBuilder';

export interface BuildingMaterials {
  wall: THREE.Material;
  roof: THREE.Material;
  darkWood: THREE.Material;
  stonePlinth: THREE.Material;
  warmWindow: THREE.Material;
}

export function extractPolygonRing(geojson: InfrastructureItem['geojson']): [number, number][] {
  if (!geojson?.coordinates) return [];
  if (geojson.type === 'MultiPolygon') {
    const coords = geojson.coordinates as number[][][][];
    return (coords[0]?.[0] || []).map((p) => [Number(p[0]), Number(p[1])]);
  }
  if (geojson.type === 'Polygon') {
    const coords = geojson.coordinates as number[][][];
    return (coords[0] || []).map((p) => [Number(p[0]), Number(p[1])]);
  }
  return [];
}

export function getRingCentroid(ring: [number, number][]): [number, number] {
  if (ring.length === 0) return [0, 0];
  const isClosed =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const pts = isClosed ? ring.slice(0, -1) : ring;
  const cx = pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
  const cz = pts.reduce((sum, p) => sum + p[1], 0) / pts.length;
  return [cx, cz];
}

export function getRingBounds(ring: [number, number][]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ };
}

export function buildGate3D(
  ring: [number, number][],
  height: number,
  pillarMat: THREE.Material,
  roofMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const [cx, cz] = getRingCentroid(ring);
  const { width, depth } = getRingBounds(ring);
  const baseY = getTerrainHeight(cx, cz);

  const pillarGeo = new THREE.BoxGeometry(1.1, height, 1.1);
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(cx - width / 2 + 0.8, baseY + height / 2, cz);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(cx + width / 2 - 0.8, baseY + height / 2, cz);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;

  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.8, 1.0, Math.max(depth, 2.4)),
    roofMat
  );
  beam.position.set(cx, baseY + height + 0.3, cz);
  beam.castShadow = true;

  const topRoof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.7, Math.max(depth * 0.8, 1.8)),
    roofMat
  );
  topRoof.position.set(cx, baseY + height + 1.1, cz);
  topRoof.castShadow = true;

  grp.add(leftPillar, rightPillar, beam, topRoof);
  return grp;
}

export function buildMonument3D(
  ring: [number, number][],
  height: number,
  stoneMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const [cx, cz] = getRingCentroid(ring);
  const baseY = getTerrainHeight(cx, cz);

  const basePlaza = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.8, 0.6, 32), stoneMat);
  basePlaza.position.set(cx, baseY + 0.2, cz);
  basePlaza.receiveShadow = true;

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 2.2, 16), stoneMat);
  pedestal.position.set(cx, baseY + 1.5, cz);
  pedestal.castShadow = true;

  const obeliskHeight = Math.max(8, height - 2.8);
  const obelisk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.6, obeliskHeight, 8),
    accentMat
  );
  obelisk.position.set(cx, baseY + 2.6 + obeliskHeight / 2, cz);
  obelisk.castShadow = true;

  grp.add(basePlaza, pedestal, obelisk);
  return grp;
}

export function buildBuilding3D(
  ring: [number, number][],
  height: number,
  mats: BuildingMaterials
): THREE.Group {
  const grp = new THREE.Group();
  const [cx, cz] = getRingCentroid(ring);
  const { width, depth } = getRingBounds(ring);
  const baseY = getTerrainHeight(cx, cz);

  // Đặt tâm ngôi nhà tại (cx, baseY, cz), thu nhỏ 72% và xoay mặt tiền (+Z) sang trái (-X)
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = -Math.PI / 2;
  grp.scale.set(0.72, 0.72, 0.72);

  // 1. Nền móng giật cấp & bậc tam cấp
  const lowerBase = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.8, 0.35, depth + 2.4),
    mats.stonePlinth
  );
  lowerBase.position.set(0, 0.175, 0.3);
  lowerBase.receiveShadow = true;

  const upperBase = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.9, 0.3, depth + 1.5),
    mats.wall
  );
  upperBase.position.set(0, 0.5, 0.2);
  upperBase.receiveShadow = true;

  const frontZ = depth / 2 + 0.75;
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.45, 0.18, 0.42),
      mats.stonePlinth
    );
    step.position.set(0, 0.1 + s * 0.18, frontZ + (2 - s) * 0.38);
    step.receiveShadow = true;
    grp.add(step);
  }
  grp.add(lowerBase, upperBase);

  // 2. Thân công trình chính & chân tường ốp đá
  const floorY = 0.65;
  const bodyW = Math.max(4, width - 1.4);
  const bodyD = Math.max(4, depth - 1.8);
  const bodyH = Math.max(3.4, height - 2.6);

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), mats.wall);
  mainBody.position.set(0, floorY + bodyH / 2, -0.2);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;

  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.12, 0.9, bodyD + 0.12),
    mats.stonePlinth
  );
  wainscot.position.set(0, floorY + 0.45, -0.2);
  grp.add(mainBody, wainscot);

  // 3. Cửa chính hai cánh & hệ cửa sổ ánh sáng ấm
  const doorW = Math.min(2.6, bodyW * 0.28);
  const doorH = Math.min(2.7, bodyH * 0.72);
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + 0.35, doorH + 0.2, 0.22),
    mats.darkWood
  );
  doorFrame.position.set(0, floorY + doorH / 2, -0.2 + bodyD / 2 + 0.05);

  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(doorW - 0.2, doorH - 0.2, 0.25),
    mats.warmWindow
  );
  doorGlass.position.set(0, floorY + doorH / 2, -0.2 + bodyD / 2 + 0.06);
  grp.add(doorFrame, doorGlass);

  if (bodyW >= 6) {
    const winOffsetX = bodyW * 0.3;
    [-winOffsetX, winOffsetX].forEach((ox) => {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.18), mats.darkWood);
      winFrame.position.set(ox, floorY + bodyH * 0.52, -0.2 + bodyD / 2 + 0.04);

      const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.21), mats.warmWindow);
      winPane.position.set(ox, floorY + bodyH * 0.52, -0.2 + bodyD / 2 + 0.05);
      grp.add(winFrame, winPane);
    });
  }

  // 4. Hàng cột hiên mặt tiền & mặt hậu
  const colRadius = 0.22;
  const colGeo = new THREE.CylinderGeometry(colRadius * 0.88, colRadius, bodyH, 16);
  const colBaseGeo = new THREE.CylinderGeometry(colRadius * 1.35, colRadius * 1.45, 0.32, 16);
  const porchFrontZ = depth / 2 + 0.45;
  const porchBackZ = -depth / 2 - 0.25;
  const colCount = Math.max(4, Math.floor(width / 2.6) + 1);

  for (let i = 0; i < colCount; i++) {
    const t = colCount === 1 ? 0.5 : i / (colCount - 1);
    const colX = -(width + 0.3) / 2 + t * (width + 0.3);

    const fCol = new THREE.Mesh(colGeo, mats.wall);
    fCol.position.set(colX, floorY + bodyH / 2, porchFrontZ);
    fCol.castShadow = true;

    const fBase = new THREE.Mesh(colBaseGeo, mats.stonePlinth);
    fBase.position.set(colX, floorY + 0.16, porchFrontZ);

    const bCol = new THREE.Mesh(colGeo, mats.wall);
    bCol.position.set(colX, floorY + bodyH / 2, porchBackZ);
    bCol.castShadow = true;
    grp.add(fCol, fBase, bCol);
  }

  // 5. Hệ mái chồng diêm 2 tầng
  const roofBaseY = floorY + bodyH;
  const lowerRoofH = 1.25;
  const upperRoofH = 1.15;
  const clerestoryY = roofBaseY + 0.95;

  const eave1 = new THREE.Mesh(new THREE.BoxGeometry(width + 1.5, 0.28, depth + 1.9), mats.darkWood);
  eave1.position.set(0, roofBaseY + 0.14, 0.1);
  eave1.castShadow = true;

  const lowerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(width + 1.5, depth + 1.9) * 0.52, lowerRoofH, 4),
    mats.roof
  );
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.set(0, roofBaseY + 0.28 + lowerRoofH / 2, 0.1);
  lowerRoof.castShadow = true;

  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.62, 0.65, bodyD * 0.62), mats.wall);
  clerestory.position.set(0, clerestoryY + 0.325, 0.05);

  const eave2 = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.76, 0.22, bodyD * 0.76), mats.darkWood);
  eave2.position.set(0, clerestoryY + 0.72, 0.05);

  const upperRoof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(bodyW * 0.76, bodyD * 0.76) * 0.52, upperRoofH, 4),
    mats.roof
  );
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.set(0, clerestoryY + 0.83 + upperRoofH / 2, 0.05);
  upperRoof.castShadow = true;

  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(1.2, width * 0.22), 0.22, 0.35),
    mats.darkWood
  );
  ridgeCap.position.set(0, clerestoryY + 0.83 + upperRoofH * 0.92, 0.05);
  grp.add(eave1, lowerRoof, clerestory, eave2, upperRoof, ridgeCap);

  // 6. Hai trụ đèn đá đối xứng trước sảnh
  [-doorW * 0.85, doorW * 0.85].forEach((lx) => {
    const lanternPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 1.35, 8),
      mats.stonePlinth
    );
    lanternPost.position.set(lx, floorY + 0.675, porchFrontZ + 0.55);
    lanternPost.castShadow = true;

    const lanternHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), mats.warmWindow);
    lanternHead.position.set(lx, floorY + 1.48, porchFrontZ + 0.55);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 4), mats.roof);
    lanternCap.rotation.y = Math.PI / 4;
    lanternCap.position.set(lx, floorY + 1.78, porchFrontZ + 0.55);

    grp.add(lanternPost, lanternHead, lanternCap);
  });

  return grp;
}