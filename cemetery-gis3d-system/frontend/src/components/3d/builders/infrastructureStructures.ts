import * as THREE from 'three';
import { InfrastructureItem } from '../../../services/cemeteryApi';
import { getTerrainHeight } from './terrainBuilder';

export interface BuildingMaterials {
  wall: THREE.Material;
  roof: THREE.Material;
  darkWood: THREE.Material;
  stonePlinth: THREE.Material;
  darkStone: THREE.Material;
  goldAccent: THREE.Material;
  warmWindow: THREE.Material;
  lanternGlow: THREE.Material;
  shrubGreen: THREE.Material;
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

function createBuildingSignTexture(title: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Nền gỗ gụ sơn son trầm
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#3b1508');
    bgGrad.addColorStop(1, '#230b04');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Khung chỉ vàng đôi
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    // Chữ vàng kim trang trọng
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 42px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), canvas.width / 2, canvas.height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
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
  accentMat: THREE.Material,
  mats?: Pick<BuildingMaterials, 'darkStone' | 'lanternGlow' | 'shrubGreen' | 'roof'>
): THREE.Group {
  const grp = new THREE.Group();
  const [cx, cz] = getRingCentroid(ring);
  const baseY = getTerrainHeight(cx, cz);

  const darkStone = mats?.darkStone || stoneMat;
  const glowMat = mats?.lanternGlow || accentMat;
  const shrubMat = mats?.shrubGreen || stoneMat;
  const roofMat = mats?.roof || accentMat;

  grp.position.set(cx, baseY, cz);

  // 1. Quảng trường tròn 3 bậc tam cấp
  const plaza1 = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.9, 0.28, 36), darkStone);
  plaza1.position.y = 0.14;
  plaza1.receiveShadow = true;

  const plaza2 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.1, 0.24, 36), stoneMat);
  plaza2.position.y = 0.4;
  plaza2.receiveShadow = true;

  const plaza3 = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.22, 32), darkStone);
  plaza3.position.y = 0.63;
  plaza3.receiveShadow = true;

  // Vòng chỉ đồng trang trí trên mặt quảng trường
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.85, 48), accentMat);
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.75;
  grp.add(plaza1, plaza2, plaza3, plazaRing);

  // 2. Bệ tượng đài bát giác giật cấp
  const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 0.9, 8), stoneMat);
  ped1.position.y = 1.19;
  ped1.castShadow = true;
  ped1.receiveShadow = true;

  const pedTrim = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.12, 8), accentMat);
  pedTrim.position.y = 1.66;

  const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.0, 1.35, 8), darkStone);
  ped2.position.y = 2.38;
  ped2.castShadow = true;
  ped2.receiveShadow = true;

  // 4 tấm bia đồng ốp 4 mặt chính của bệ tượng đài
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.12), accentMat);
    plaque.position.set(Math.sin(a) * 2.68, 2.35, Math.cos(a) * 2.68);
    plaque.rotation.y = a;
    grp.add(plaque);
  }
  grp.add(ped1, pedTrim, ped2);

  // 3. Thân tháp tưởng niệm (Obelisk) + 4 gờ nổi + đỉnh búp sen phát sáng ấm
  const obeliskHeight = Math.max(7.5, height - 3.6);
  const obelisk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 1.48, obeliskHeight, 8),
    accentMat
  );
  obelisk.position.y = 3.05 + obeliskHeight / 2;
  obelisk.castShadow = true;

  // 4 gờ đá dọc thân tháp tạo khối kiến trúc
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, obeliskHeight * 0.86, 0.28), stoneMat);
    rib.position.set(Math.sin(a) * 1.02, 3.05 + obeliskHeight * 0.44, Math.cos(a) * 1.02);
    rib.rotation.y = a;
    rib.castShadow = true;
    grp.add(rib);
  }

  // Cổ tháp & búp sen vàng trên đỉnh
  const topY = 3.05 + obeliskHeight;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.58, 0.32, 12), darkStone);
  collar.position.y = topY + 0.14;

  const lotusOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), glowMat);
  lotusOrb.position.y = topY + 0.62;

  const lotusTip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 12), accentMat);
  lotusTip.position.y = topY + 1.12;
  grp.add(obelisk, collar, lotusOrb, lotusTip);

  // 4. 8 trụ đèn đá thấp & 4 bồn hoa đối xứng quanh quảng trường
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    const r = 6.55;
    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.95, 8), stoneMat);
    post.position.set(lx, 0.95, lz);
    post.castShadow = true;

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), glowMat);
    bulb.position.set(lx, 1.54, lz);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(lx, 1.78, lz);
    grp.add(post, bulb, cap);
  }

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const r = 4.95;
    const fx = Math.cos(angle) * r;
    const fz = Math.sin(angle) * r;

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 0.42, 12), darkStone);
    pot.position.set(fx, 0.94, fz);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), shrubMat);
    bush.position.set(fx, 1.32, fz);
    bush.scale.set(1.1, 0.75, 1.1);
    bush.castShadow = true;
    grp.add(pot, bush);
  }

  return grp;
}

function createWindowAssembly(
  w: number,
  h: number,
  mats: BuildingMaterials
): THREE.Group {
  const win = new THREE.Group();

  // Khung ngoài gỗ nâu
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.22, 0.16), mats.darkWood);
  // Bệ đá dưới cửa sổ
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.12, 0.26), mats.stonePlinth);
  sill.position.set(0, -h / 2 - 0.12, 0.04);
  // Ô kính ánh sáng ấm
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.19), mats.warmWindow);
  // Nan chữ thập chia ô cửa
  const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.22), mats.darkWood);
  const hMullion = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.22), mats.darkWood);
  hMullion.position.y = h * 0.1;

  win.add(frame, sill, pane, vMullion, hMullion);
  return win;
}

function createHangingLantern(mats: BuildingMaterials): THREE.Group {
  const lantern = new THREE.Group();

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), mats.darkWood);
  cord.position.y = -0.21;

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.12, 6), mats.darkWood);
  topCap.position.y = -0.46;

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.44, 6), mats.lanternGlow);
  body.position.y = -0.74;

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.1, 6), mats.darkWood);
  botCap.position.y = -1.0;

  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 6), mats.goldAccent);
  tassel.position.y = -1.16;

  lantern.add(cord, topCap, body, botCap, tassel);
  return lantern;
}

function createBonsaiPlanter(mats: BuildingMaterials): THREE.Group {
  const planter = new THREE.Group();

  const potBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.92), mats.darkStone);
  potBase.position.y = 0.08;
  potBase.receiveShadow = true;

  const potBody = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.62, 0.78), mats.stonePlinth);
  potBody.position.y = 0.47;
  potBody.castShadow = true;
  potBody.receiveShadow = true;

  const potRim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.92), mats.darkStone);
  potRim.position.y = 0.82;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.48, 8), mats.darkWood);
  trunk.position.y = 1.08;

  const bushLow = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), mats.shrubGreen);
  bushLow.position.y = 1.38;
  bushLow.scale.set(1.05, 0.85, 1.05);
  bushLow.castShadow = true;

  const bushTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), mats.shrubGreen);
  bushTop.position.y = 1.82;
  bushTop.castShadow = true;

  planter.add(potBase, potBody, potRim, trunk, bushLow, bushTop);
  return planter;
}

export function buildBuilding3D(
  ring: [number, number][],
  height: number,
  mats: BuildingMaterials,
  buildingTitle = 'NHÀ TANG LỄ',
  maxAnisotropy = 4
): THREE.Group {
  const grp = new THREE.Group();
  const [cx, cz] = getRingCentroid(ring);
  const { width, depth } = getRingBounds(ring);
  const baseY = getTerrainHeight(cx, cz);

  // Đặt tâm công trình tại (cx, baseY, cz), xoay mặt tiền (+Z) hướng ra Đại Lộ Chính (-X)
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = -Math.PI / 2;
  grp.scale.set(0.72, 0.72, 0.72);

  // 1. Nền móng giật cấp gọn gàng (tránh chạm lối xe nội bộ) & bậc tam cấp + lan can đá
  const lowerW = width + 1.1;
  const lowerD = depth + 2.0;
  const upperW = width + 0.5;
  const upperD = depth + 1.2;

  const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(lowerW, 0.35, lowerD), mats.darkStone);
  lowerBase.position.set(0, 0.175, 0.2);
  lowerBase.receiveShadow = true;

  const upperBase = new THREE.Mesh(new THREE.BoxGeometry(upperW, 0.3, upperD), mats.stonePlinth);
  upperBase.position.set(0, 0.5, 0.15);
  upperBase.receiveShadow = true;
  grp.add(lowerBase, upperBase);

  // Thảm đá dẫn lối chính giữa hành lang tiền sảnh
  const stairW = Math.min(width * 0.42, 4.8);
  const carpetRunner = new THREE.Mesh(new THREE.BoxGeometry(stairW * 0.72, 0.03, 2.4), mats.darkStone);
  carpetRunner.position.set(0, 0.665, 4.1);
  carpetRunner.receiveShadow = true;
  grp.add(carpetRunner);

  // Bậc tam cấp 3 bậc liền mạch từ mặt nền sảnh ra sân
  const upperFrontZ = 0.15 + upperD / 2;
  for (let s = 0; s < 3; s++) {
    const stepH = 0.18 + s * 0.16;
    const stepZ = upperFrontZ + (2 - s) * 0.46 + 0.23;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, 0.48), mats.stonePlinth);
    step.position.set(0, stepH / 2, stepZ);
    step.receiveShadow = true;
    grp.add(step);
  }

  // Tay vịn đá giật cấp + trụ cầu tròn hai bên cầu thang tam cấp
  [-stairW / 2 - 0.18, stairW / 2 + 0.18].forEach((rx) => {
    const cheekWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 1.55), mats.stonePlinth);
    cheekWall.position.set(rx, 0.28, upperFrontZ + 0.72);
    cheekWall.castShadow = true;
    cheekWall.receiveShadow = true;

    const newelPost = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.86, 0.4), mats.darkStone);
    newelPost.position.set(rx, 0.43, upperFrontZ + 1.48);
    newelPost.castShadow = true;

    const newelBall = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), mats.goldAccent);
    newelBall.position.set(rx, 0.96, upperFrontZ + 1.48);

    grp.add(cheekWall, newelPost, newelBall);
  });

  // 2. Thân công trình chính, chân tường ốp đá & phào chỉ đỉnh tường
  const floorY = 0.65;
  const bodyW = Math.max(4, width - 1.4);
  const bodyD = Math.max(4, depth - 1.8);
  const bodyH = Math.max(3.4, height - 2.6);
  const bodyCenterZ = -0.25;
  const frontWallZ = bodyCenterZ + bodyD / 2;

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), mats.wall);
  mainBody.position.set(0, floorY + bodyH / 2, bodyCenterZ);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;

  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.14, 0.95, bodyD + 0.14),
    mats.stonePlinth
  );
  wainscot.position.set(0, floorY + 0.475, bodyCenterZ);

  const wainscotTrim = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.22, 0.1, bodyD + 0.22),
    mats.darkStone
  );
  wainscotTrim.position.set(0, floorY + 0.98, bodyCenterZ);

  const topCornice = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.28, 0.22, bodyD + 0.28),
    mats.darkWood
  );
  topCornice.position.set(0, floorY + bodyH - 0.11, bodyCenterZ);

  grp.add(mainBody, wainscot, wainscotTrim, topCornice);

  // 3. Cửa chính hai cánh chạm đố gỗ & tay nắm đồng vàng
  const doorW = Math.min(2.8, bodyW * 0.28);
  const doorH = Math.min(2.85, bodyH * 0.72);
  const doorZ = frontWallZ + 0.05;

  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + 0.42, doorH + 0.28, 0.22),
    mats.darkWood
  );
  doorFrame.position.set(0, floorY + doorH / 2 + 0.05, doorZ);

  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(doorW - 0.16, doorH - 0.16, 0.25),
    mats.warmWindow
  );
  doorGlass.position.set(0, floorY + doorH / 2, doorZ + 0.01);

  // Thanh chia đôi cánh cửa, thanh ngang trang trí & tay nắm đồng
  const centerStile = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH, 0.28), mats.darkWood);
  centerStile.position.set(0, floorY + doorH / 2, doorZ + 0.02);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.12, 0.28), mats.darkWood);
  midRail.position.set(0, floorY + doorH * 0.42, doorZ + 0.02);

  const topTransom = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.1, 0.28), mats.darkWood);
  topTransom.position.set(0, floorY + doorH * 0.78, doorZ + 0.02);

  [-0.18, 0.18].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), mats.goldAccent);
    handle.position.set(hx, floorY + doorH * 0.42, doorZ + 0.18);
    grp.add(handle);
  });

  grp.add(doorFrame, doorGlass, centerStile, midRail, topTransom);

  // Hệ cửa sổ mặt tiền & 2 mặt hông có đố gỗ, bệ đá
  if (bodyW >= 6) {
    const winOffsetX = bodyW * 0.31;
    [-winOffsetX, winOffsetX].forEach((ox) => {
      const frontWin = createWindowAssembly(1.4, 1.5, mats);
      frontWin.position.set(ox, floorY + bodyH * 0.52, frontWallZ + 0.04);
      grp.add(frontWin);
    });
  }

  // Cửa sổ 2 mặt hông (trái/phải) để góc nhìn 3D xung quanh luôn sắc nét
  [-1, 1].forEach((side) => {
    [-1.4, 1.4].forEach((oz) => {
      const sideWin = createWindowAssembly(1.25, 1.4, mats);
      sideWin.rotation.y = (side * Math.PI) / 2;
      sideWin.position.set(side * (bodyW / 2 + 0.04), floorY + bodyH * 0.52, bodyCenterZ + oz);
      grp.add(sideWin);
    });
  });

  // 4. Hàng cột hiên có đế đá + đầu cột trang trí & lan can con tiện dọc hiên trước
  const colRadius = 0.22;
  const colGeo = new THREE.CylinderGeometry(colRadius * 0.88, colRadius, bodyH, 16);
  const colBaseGeo = new THREE.CylinderGeometry(colRadius * 1.45, colRadius * 1.6, 0.36, 16);
  const colCapGeo = new THREE.BoxGeometry(colRadius * 3.1, 0.24, colRadius * 3.1);
  const porchFrontZ = depth / 2 + 0.35;
  const porchBackZ = -depth / 2 - 0.15;
  const colCount = Math.max(4, Math.floor(width / 2.6) + 1);
  const colXs: number[] = [];

  for (let i = 0; i < colCount; i++) {
    const t = colCount === 1 ? 0.5 : i / (colCount - 1);
    const colX = -(width - 0.1) / 2 + t * (width - 0.1);
    colXs.push(colX);

    const fCol = new THREE.Mesh(colGeo, mats.wall);
    fCol.position.set(colX, floorY + bodyH / 2, porchFrontZ);
    fCol.castShadow = true;

    const fBase = new THREE.Mesh(colBaseGeo, mats.darkStone);
    fBase.position.set(colX, floorY + 0.18, porchFrontZ);

    const fCap = new THREE.Mesh(colCapGeo, mats.darkWood);
    fCap.position.set(colX, floorY + bodyH - 0.12, porchFrontZ);

    const bCol = new THREE.Mesh(colGeo, mats.wall);
    bCol.position.set(colX, floorY + bodyH / 2, porchBackZ);
    bCol.castShadow = true;

    const bBase = new THREE.Mesh(colBaseGeo, mats.darkStone);
    bBase.position.set(colX, floorY + 0.18, porchBackZ);

    grp.add(fCol, fBase, fCap, bCol, bBase);
  }

  // Lan can con tiện dọc hành lang hiên trước (chừa khoảng mở rộng chính giữa lối tam cấp)
  const railEdge = (width - 0.1) / 2;
  const railGapHalf = stairW / 2 + 0.25;
  const sideSpan = railEdge - railGapHalf;
  if (sideSpan > 0.6) {
    [-1, 1].forEach((side) => {
      const midX = side * (railGapHalf + sideSpan / 2);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(sideSpan, 0.1, 0.14), mats.darkStone);
      topRail.position.set(midX, floorY + 0.82, porchFrontZ);

      const botRail = new THREE.Mesh(new THREE.BoxGeometry(sideSpan, 0.1, 0.16), mats.darkStone);
      botRail.position.set(midX, floorY + 0.16, porchFrontZ);
      grp.add(topRail, botRail);

      const balusterCount = Math.max(3, Math.floor(sideSpan / 0.52));
      for (let b = 0; b < balusterCount; b++) {
        const bx = side * (railGapHalf + ((b + 0.5) / balusterCount) * sideSpan);
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.6, 8), mats.stonePlinth);
        baluster.position.set(bx, floorY + 0.49, porchFrontZ);
        grp.add(baluster);
      }
    });
  }

  // 5. Biển hoành phi "NHÀ TANG LỄ" / "NHÀ LƯU TRO CỐT" & 2 đèn lồng lục giác treo hiên
  const roofBaseY = floorY + bodyH;
  const signW = Math.min(4.6, width * 0.42);
  const signH = 1.02;
  const signTex = createBuildingSignTexture(buildingTitle, maxAnisotropy);
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.45,
    metalness: 0.12,
  });

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.24, signH + 0.2, 0.16), mats.darkWood);
  signBack.position.set(0, roofBaseY - 0.42, porchFrontZ + 0.12);
  signBack.castShadow = true;

  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signFaceMat);
  signFace.position.set(0, roofBaseY - 0.42, porchFrontZ + 0.21);
  grp.add(signBack, signFace);

  // Hai đèn lồng lục giác treo đối xứng dưới dầm mái hiên
  const lanternX = Math.min(signW / 2 + 0.95, railEdge - 0.8);
  [-lanternX, lanternX].forEach((lx) => {
    const lantern = createHangingLantern(mats);
    lantern.position.set(lx, roofBaseY - 0.02, porchFrontZ - 0.08);
    grp.add(lantern);
  });

  // 6. Hệ mái chồng diêm 2 tầng cân xứng hình chữ nhật + đấu củng + đầu đao + đỉnh hồ lô vàng
  const lowerRoofH = 1.35;
  const upperRoofH = 1.25;
  const eave1W = width + 1.5;
  const eave1D = depth + 1.8;
  const clerestoryY = roofBaseY + 0.96;

  // Dầm gỗ và viền đấu củng dưới mái tầng 1
  const eave1 = new THREE.Mesh(new THREE.BoxGeometry(eave1W, 0.26, eave1D), mats.darkWood);
  eave1.position.set(0, roofBaseY + 0.13, 0.1);
  eave1.castShadow = true;

  const eaveTrim1 = new THREE.Mesh(
    new THREE.BoxGeometry(eave1W + 0.18, 0.08, eave1D + 0.18),
    mats.goldAccent
  );
  eaveTrim1.position.set(0, roofBaseY + 0.26, 0.1);

  // Mái dốc tầng 1 co giãn chính xác theo tỷ lệ hình chữ nhật eave1W x eave1D
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(1, lowerRoofH, 4), mats.roof);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.scale.set(eave1W / Math.SQRT2, 1, eave1D / Math.SQRT2);
  lowerRoof.position.set(0, roofBaseY + 0.28 + lowerRoofH / 2, 0.1);
  lowerRoof.castShadow = true;

  // Cổ diêm tầng 2 có viền ô thoáng ánh sáng ấm nhẹ
  const clereW = bodyW * 0.64;
  const clereD = bodyD * 0.62;
  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(clereW, 0.72, clereD), mats.wall);
  clerestory.position.set(0, clerestoryY + 0.36, 0.05);

  const clereBand = new THREE.Mesh(
    new THREE.BoxGeometry(clereW + 0.06, 0.22, clereD + 0.06),
    mats.darkWood
  );
  clereBand.position.set(0, clerestoryY + 0.42, 0.05);

  const eave2W = bodyW * 0.8;
  const eave2D = bodyD * 0.78;
  const eave2 = new THREE.Mesh(new THREE.BoxGeometry(eave2W, 0.22, eave2D), mats.darkWood);
  eave2.position.set(0, clerestoryY + 0.78, 0.05);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(1, upperRoofH, 4), mats.roof);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(eave2W / Math.SQRT2, 1, eave2D / Math.SQRT2);
  upperRoof.position.set(0, clerestoryY + 0.88 + upperRoofH / 2, 0.05);
  upperRoof.castShadow = true;

  // Bờ nóc, đầu đao 2 bên và búp sen đồng vàng trên đỉnh mái
  const ridgeY = clerestoryY + 0.88 + upperRoofH * 0.94;
  const ridgeLen = Math.max(2.2, width * 0.28);
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen, 0.24, 0.34), mats.darkWood);
  ridgeCap.position.set(0, ridgeY, 0.05);

  const ridgeGoldLine = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen + 0.1, 0.07, 0.38), mats.goldAccent);
  ridgeGoldLine.position.set(0, ridgeY + 0.12, 0.05);

  [-ridgeLen / 2, ridgeLen / 2].forEach((rx) => {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 4), mats.goldAccent);
    finial.rotation.z = rx < 0 ? 0.35 : -0.35;
    finial.position.set(rx + (rx < 0 ? -0.1 : 0.1), ridgeY + 0.26, 0.05);
    grp.add(finial);
  });

  const centerSpireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 12), mats.goldAccent);
  centerSpireBase.position.set(0, ridgeY + 0.24, 0.05);
  const centerSpireOrb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), mats.goldAccent);
  centerSpireOrb.position.set(0, ridgeY + 0.46, 0.05);
  const centerSpireTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 10), mats.goldAccent);
  centerSpireTip.position.set(0, ridgeY + 0.72, 0.05);

  grp.add(
    eave1,
    eaveTrim1,
    lowerRoof,
    clerestory,
    clereBand,
    eave2,
    upperRoof,
    ridgeCap,
    ridgeGoldLine,
    centerSpireBase,
    centerSpireOrb,
    centerSpireTip
  );

  // 7. Hai trụ đèn đá 2 tầng + 2 chậu tùng bonsai đối xứng hai bên sảnh + đỉnh hương đồng trước thềm
  const planterZ = upperFrontZ + 1.05;
  [-stairW / 2 - 1.25, stairW / 2 + 1.25].forEach((px) => {
    const bonsai = createBonsaiPlanter(mats);
    bonsai.position.set(px, 0, planterZ);
    grp.add(bonsai);
  });

  [-stairW / 2 - 2.35, stairW / 2 + 2.35].forEach((lx) => {
    const lanternPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.56), mats.darkStone);
    lanternPedestal.position.set(lx, 0.12, planterZ - 0.1);

    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.45, 8), mats.stonePlinth);
    lanternPost.position.set(lx, 0.96, planterZ - 0.1);
    lanternPost.castShadow = true;

    const lanternTray = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.54), mats.darkStone);
    lanternTray.position.set(lx, 1.72, planterZ - 0.1);

    const lanternHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), mats.lanternGlow);
    lanternHead.position.set(lx, 1.98, planterZ - 0.1);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), mats.roof);
    lanternCap.rotation.y = Math.PI / 4;
    lanternCap.position.set(lx, 2.34, planterZ - 0.1);

    const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.goldAccent);
    lanternFinial.position.set(lx, 2.52, planterZ - 0.1);

    grp.add(lanternPedestal, lanternPost, lanternTray, lanternHead, lanternCap, lanternFinial);
  });

  // Đỉnh hương đồng nhỏ đặt trang trọng phía trước chân bậc tam cấp (lệch gọn ra sân)
  const urnZ = upperFrontZ + 2.35;
  const urnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.22, 12), mats.darkStone);
  urnBase.position.set(0, 0.11, urnZ);
  urnBase.receiveShadow = true;

  const urnStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.5, 12), mats.goldAccent);
  urnStem.position.set(0, 0.47, urnZ);
  urnStem.castShadow = true;

  const urnBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.46, 16), mats.goldAccent);
  urnBowl.position.set(0, 0.92, urnZ);
  urnBowl.castShadow = true;

  grp.add(urnBase, urnStem, urnBowl);

  return grp;
}
function isPointInPolygon(x: number, z: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function createParkingSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 76px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createParkedCar3D(bodyColor: string, darkMat: THREE.Material, glassMat: THREE.Material): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.35 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.56, 3.9), bodyMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  chassis.receiveShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.5, 2.0), glassMat);
  cabin.position.set(0, 0.96, -0.15);
  cabin.castShadow = true;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.85), bodyMat);
  roof.position.set(0, 1.24, -0.15);

  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.84, 0.28, 1.15],
    [0.84, 0.28, 1.15],
    [-0.84, 0.28, -1.15],
    [0.84, 0.28, -1.15],
  ].forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.position.set(wx, wy, wz);
    car.add(wheel);
  });

  car.add(chassis, cabin, roof);
  return car;
}

export function buildParkingLot3D(
  ring: [number, number][],
  isGuest: boolean,
  parkingMat: THREE.Material,
  mats: Pick<BuildingMaterials, 'stonePlinth' | 'darkStone' | 'lanternGlow'>
): THREE.Group {
  const grp = new THREE.Group();
  if (ring.length < 3) return grp;

  const [cx, cz] = getRingCentroid(ring);
  const bounds = getRingBounds(ring);
  const baseY = getTerrainHeight(cx, cz);

  // 1. Mặt sân bê tông nhựa bám sát ranh đa giác
  const shape = new THREE.Shape();
  ring.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  const padGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, parkingMat);
  pad.position.y = baseY - 0.02;
  pad.receiveShadow = true;
  grp.add(pad);

  // 2. Kẻ vạch ô đỗ xe & gờ chặn bánh (chỉ đặt các ô nằm trọn trong đa giác)
  const lineMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
  const wheelStopMat = mats.stonePlinth;
  const surfaceY = baseY + 0.15;
  const validStalls: [number, number][] = [];

  const rowStepZ = 9.6;
  const colStepX = 2.85;
  for (let z = Math.ceil(bounds.minZ + 4.5); z <= bounds.maxZ - 4.5; z += rowStepZ) {
    for (let x = Math.ceil(bounds.minX + 2.5); x <= bounds.maxX - 2.5; x += colStepX) {
      const ok =
        isPointInPolygon(x, z, ring) &&
        isPointInPolygon(x - 1.2, z - 2.2, ring) &&
        isPointInPolygon(x + 1.2, z - 2.2, ring) &&
        isPointInPolygon(x - 1.2, z + 2.2, ring) &&
        isPointInPolygon(x + 1.2, z + 2.2, ring);
      if (!ok) continue;

      validStalls.push([x, z]);

      // Vạch kẻ dọc phân ô
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 4.4), lineMat);
      stripe.position.set(x - colStepX / 2, surfaceY, z);
      grp.add(stripe);

      // Gờ chặn bánh xe bê tông
      const stop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.18), wheelStopMat);
      stop.position.set(x, surfaceY + 0.05, z - 1.85);
      grp.add(stop);
    }
  }

  // 3. Đặt mẫu xe hơi 3D vào một vài ô đỗ cho sinh động
  const carColors = ['#cbd5e1', '#334155', '#1d4ed8', '#7f1d1d', '#0f766e'];
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.6 });
  const maxCars = isGuest ? 6 : 3;
  const stride = Math.max(1, Math.floor(validStalls.length / maxCars));
  for (let i = 0; i < validStalls.length && i / stride < maxCars; i += stride) {
    const [sx, sz] = validStalls[i];
    const car = createParkedCar3D(carColors[(i / stride) % carColors.length], mats.darkStone, glassMat);
    car.position.set(sx, surfaceY, sz + 0.15);
    car.rotation.y = (i % 2 === 0 ? 0 : Math.PI) + ((i % 3) - 1) * 0.03;
    grp.add(car);
  }

  // 4. Biển báo "P" & 2 cột đèn chiếu sáng bãi xe
  const signX = isGuest ? bounds.maxX - 1.2 : bounds.minX + 1.2;
  const signZ = 34.0;
  if (isPointInPolygon(signX, signZ, ring)) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), mats.darkStone);
    post.position.set(signX, baseY + 1.6, signZ);
    post.castShadow = true;

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.1),
      new THREE.MeshStandardMaterial({ map: createParkingSignTexture(), roughness: 0.4 })
    );
    signBoard.position.set(signX, baseY + 3.2, signZ);
    signBoard.rotation.y = isGuest ? Math.PI / 2 : -Math.PI / 2;
    grp.add(post, signBoard);
  }

  // 2 cột đèn bãi xe
  [bounds.minZ + 12, bounds.maxZ - 10].forEach((lz) => {
    const lx = cx;
    if (!isPointInPolygon(lx, lz, ring)) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.2, 8), mats.darkStone);
    pole.position.set(lx, baseY + 2.6, lz);
    pole.castShadow = true;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.35), mats.lanternGlow);
    head.position.set(lx, baseY + 5.25, lz);
    grp.add(pole, head);
  });

  return grp;
}

export function buildFence3D(
  ring: [number, number][],
  height: number,
  wallMat: THREE.Material,
  mats: Pick<BuildingMaterials, 'darkStone' | 'roof' | 'lanternGlow'>
): THREE.Group {
  const grp = new THREE.Group();
  if (ring.length < 3) return grp;

  const [cx, cz] = getRingCentroid(ring);
  const baseY = getTerrainHeight(cx, cz);

  const shape = new THREE.Shape();
  ring.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });

  // 1. Thân tường chính
  const wallGeo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  wallGeo.rotateX(-Math.PI / 2);
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = baseY - 0.2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);

  // 2. Mũ tường ngói/đá chụp trên đỉnh tường
  const capGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
  capGeo.rotateX(-Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, mats.roof);
  cap.position.y = baseY + height - 0.2;
  cap.castShadow = true;
  grp.add(cap);

  // 3. Hàng trụ cột đá + đèn cầu ánh sáng ấm dọc theo chiều dài tường (mỗi 12m)
  let accDist = 0;
  const pillarGeo = new THREE.BoxGeometry(1.15, height + 0.55, 1.15);
  const pillarCapGeo = new THREE.ConeGeometry(0.88, 0.32, 4);
  pillarCapGeo.rotateY(Math.PI / 4);
  const lampGeo = new THREE.SphereGeometry(0.2, 10, 10);

  // Chỉ duyệt nửa đầu danh sách đỉnh (mặt ngoài tường) để tránh đặt trùng 2 bên mép tường
  const limit = Math.max(2, Math.floor(ring.length / 2));
  for (let i = 0; i < limit - 1; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[i + 1];
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    accDist += segLen;

    if (i === 0 || accDist >= 12) {
      accDist = 0;
      const py = getTerrainHeight(x1, z1);

      const pillar = new THREE.Mesh(pillarGeo, mats.darkStone);
      pillar.position.set(x1, py + (height + 0.55) / 2 - 0.2, z1);
      pillar.castShadow = true;
      pillar.receiveShadow = true;

      const pCap = new THREE.Mesh(pillarCapGeo, mats.roof);
      pCap.position.set(x1, py + height + 0.5, z1);

      const lamp = new THREE.Mesh(lampGeo, mats.lanternGlow);
      lamp.position.set(x1, py + height + 0.78, z1);

      grp.add(pillar, pCap, lamp);
    }
  }

  return grp;
}