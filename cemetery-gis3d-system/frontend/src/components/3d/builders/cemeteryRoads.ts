import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export type RoadKind = 'main_avenue' | 'ring_road' | 'branch_road' | 'walkway';

export interface RoadSegmentRef {
  roadId: string;
  p1: [number, number];
  p2: [number, number];
  width: number;
}

export interface RoadAvoidZone {
  x: number;
  z: number;
  radius: number;
}

export interface RoadIntersectionNode {
  x: number;
  z: number;
  radius: number;
}

export interface RoadSegmentOptions {
  roadId?: string;
  kind: RoadKind;
  width: number;
  points: [number, number][];
  /** Chỉ số thứ tự tuyến để tạo độ lệch vi mô tránh z-fighting tại ngã giao */
  roadIndex?: number;
  /** Danh sách đa giác bãi đỗ xe để tự cắt gọn đầu đường ngay sát mép bãi */
  parkingPolys?: [number, number][][];
  /** Toàn bộ đoạn đường trong mạng lưới để tự động ngắt bó vỉa & đèn tại ngã giao */
  allRoadSegments?: RoadSegmentRef[];
  /** Các nút ngã tư bát giác để tự động ngắt bó vỉa & đèn trước khi chạm mép bát giác */
  intersections?: RoadIntersectionNode[];
  /** Vùng cần né khi đặt đèn trụ lùn (cổng, tượng đài, nhà tang lễ/lưu tro cốt) */
  lampAvoidZones?: RoadAvoidZone[];
  /** Ẩn trụ bo tròn ở đầu mút xuất phát */
  suppressStartCap?: boolean;
  /** Ẩn trụ bo tròn ở đầu mút kết thúc */
  suppressEndCap?: boolean;
  /** Hàm lấy cao độ mặt đất Y(x, z) */
  getElevation?: (x: number, z: number) => number;
  /** Dựng bó vỉa 2 lớp (đá sáng + viền gạch cam đất) dọc mép đường (mặc định: true) */
  includeCurbs?: boolean;
  /** Đặt hàng đèn trụ đá lùn phát sáng ấm dọc 2 bên đường (mặc định: false) */
  includePathLanterns?: boolean;
  /** Khoảng cách nhịp giữa các đèn trụ đá lùn theo mét (mặc định: 6.8) */
  lanternSpacing?: number;
  /** Bật đổ bóng (mặc định: true) */
  castShadow?: boolean;
  /** Pool tài nguyên dùng chung */
  sharedPool?: RoadAssetPool;
}

export interface RoadUserData {
  dispose: () => void;
  setNightMode: (isNight: boolean) => void;
}

export type CemeteryRoadGroup = THREE.Group & {
  userData: RoadUserData;
};

export interface RoadAssetPool {
  materials: {
    stoneCurb: THREE.MeshStandardMaterial;
    stoneTrim: THREE.MeshStandardMaterial;
    terracottaTrim: THREE.MeshStandardMaterial;
    graniteBorder: THREE.MeshStandardMaterial;
    lanternFoot: THREE.MeshStandardMaterial;
    ledWarm: THREE.MeshStandardMaterial;
    avenueCap: THREE.MeshStandardMaterial;
    walkwayCap: THREE.MeshStandardMaterial;
    octagonTop: THREE.MeshStandardMaterial;
  };
  geometries: {
    lanternFoot: THREE.BoxGeometry;
    lanternBase: THREE.BoxGeometry;
    lanternGlass: THREE.BoxGeometry;
    lanternCap: THREE.BoxGeometry;
  };
  textures: {
    mainStonePaver: THREE.CanvasTexture;
    branchStonePaver: THREE.CanvasTexture;
    ringStonePaver: THREE.CanvasTexture;
    walkwayPaver: THREE.CanvasTexture;
    octagonMedallion: THREE.CanvasTexture;
  };
  dispose: () => void;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (KHỚP PHONG CÁCH ẢNH MẪU)
// ============================================================================

function createCeremonialPaverTexture(tileCols: number, includeTerracottaEdge: boolean): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 1. Nền đá lát sáng tông xám-oải hương thanh lịch (#dad5e0)
    ctx.fillStyle = '#d9d4df';
    ctx.fillRect(0, 0, w, h);

    // Chiều rộng dải biên mỗi bên
    const outerTerraW = includeTerracottaEdge ? 14 : 0;
    const stoneCurbBandW = includeTerracottaEdge ? 20 : 16;
    const greyChannelW = includeTerracottaEdge ? 28 : 24;
    const sideTotal = outerTerraW + stoneCurbBandW + greyChannelW;
    const innerW = w - sideTotal * 2;

    // 2. Lưới gạch đá vuông đều sắc nét ở lòng đường
    const tileW = innerW / tileCols;
    const tileRows = Math.max(4, Math.round(h / tileW));
    const tileH = h / tileRows;

    for (let r = 0; r < tileRows; r++) {
      for (let c = 0; c < tileCols; c++) {
        const tone = ((r * 5 + c * 11) & 3) * 3;
        ctx.fillStyle = `rgb(${213 + tone}, ${209 + tone}, ${220 + tone})`;
        ctx.fillRect(sideTotal + c * tileW + 2, r * tileH + 2, tileW - 4, tileH - 4);
      }
    }

    // Đường mạch gạch xám mảnh
    ctx.strokeStyle = 'rgba(116, 120, 134, 0.36)';
    ctx.lineWidth = 2;
    for (let c = 0; c <= tileCols; c++) {
      const x = sideTotal + c * tileW;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let r = 0; r <= tileRows; r++) {
      const y = r * tileH;
      ctx.beginPath();
      ctx.moveTo(sideTotal, y);
      ctx.lineTo(w - sideTotal, y);
      ctx.stroke();
    }

    // 3. Dải đá granite xám trung chạy dọc 2 mép lòng đường
    ctx.fillStyle = '#8b909e';
    ctx.fillRect(outerTerraW + stoneCurbBandW, 0, greyChannelW, h);
    ctx.fillRect(w - outerTerraW - stoneCurbBandW - greyChannelW, 0, greyChannelW, h);

    // Mạch chia viên dọc dải granite xám
    ctx.strokeStyle = 'rgba(65, 70, 82, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(outerTerraW + stoneCurbBandW, y);
      ctx.lineTo(sideTotal, y);
      ctx.moveTo(w - sideTotal, y);
      ctx.lineTo(w - outerTerraW - stoneCurbBandW, y);
      ctx.stroke();
    }

    // 4. Dải đá sáng bó vỉa trong
    ctx.fillStyle = '#e0ddd6';
    ctx.fillRect(outerTerraW, 0, stoneCurbBandW, h);
    ctx.fillRect(w - outerTerraW - stoneCurbBandW, 0, stoneCurbBandW, h);

    // 5. Đường nẹp gạch cam đất mảnh ngoài cùng đồng bộ mái ngói Việt (0xb85224)
    if (includeTerracottaEdge) {
      ctx.fillStyle = '#b85224';
      ctx.fillRect(0, 0, outerTerraW, h);
      ctx.fillRect(w - outerTerraW, 0, outerTerraW, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createWalkwayStoneTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#c8c4d0';
    ctx.fillRect(0, 0, w, h);

    // Viền xám granite mảnh 2 bên
    const border = 22;
    ctx.fillStyle = '#8b909e';
    ctx.fillRect(0, 0, border, h);
    ctx.fillRect(w - border, 0, border, h);

    // Gạch ô vuông sáng giữa lối đi
    const cols = 2;
    const rows = 4;
    const cw = (w - border * 2) / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tone = ((r * 3 + c * 7) & 3) * 3;
        ctx.fillStyle = `rgb(${208 + tone}, ${205 + tone}, ${216 + tone})`;
        ctx.fillRect(border + c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createOctagonMedallionTexture(): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawOctagon = (radius: number, fillStyle: string, strokeStyle?: string, lineW = 2): void => {
    if (!ctx) return;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      // Khớp 1-1 với đỉnh của CylinderGeometry(r, r, h, 8)
      const angle = (k * Math.PI) / 4;
      const x = cx + radius * Math.sin(angle);
      const y = cy - radius * Math.cos(angle);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }
  };

  if (ctx) {
    ctx.fillStyle = '#b85224';
    ctx.fillRect(0, 0, size, size);

    // Các vòng bát giác đồng tâm khớp đúng ảnh mẫu:
    // 1. Viền cam đất ngoài cùng -> 2. Khung đá sáng -> 3. Vành granite xám -> 4. Sân lát đá sáng -> 5. Tâm bát giác đôi
    drawOctagon(255, '#b85224');
    drawOctagon(240, '#e2dfd9', 'rgba(95, 86, 80, 0.35)', 2);
    drawOctagon(216, '#8b909e', 'rgba(65, 70, 82, 0.35)', 2);
    drawOctagon(186, '#dcd7e3', 'rgba(116, 120, 134, 0.4)', 2);

    // Đường mạch chia 8 tia hướng tâm trên vòng đá sáng
    ctx.strokeStyle = 'rgba(116, 120, 134, 0.42)';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + 124 * Math.sin(angle), cy - 124 * Math.cos(angle));
      ctx.lineTo(cx + 186 * Math.sin(angle), cy - 186 * Math.cos(angle));
      ctx.stroke();
    }

    drawOctagon(124, '#959aa8', 'rgba(72, 76, 88, 0.45)', 3);
    drawOctagon(104, '#e3e0e8', 'rgba(125, 130, 144, 0.4)', 2);
    drawOctagon(64, '#d3cedb', '#8b909e', 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SHARED ASSET POOL
// ============================================================================

export function createRoadAssetPool(): RoadAssetPool {
  const mainStonePaver = createCeremonialPaverTexture(4, true);
  const branchStonePaver = createCeremonialPaverTexture(3, true);
  const ringStonePaver = createCeremonialPaverTexture(4, false);
  const walkwayPaver = createWalkwayStoneTexture();
  const octagonMedallion = createOctagonMedallionTexture();

  const materials: RoadAssetPool['materials'] = {
    stoneCurb: new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    }),
    stoneTrim: new THREE.MeshStandardMaterial({
      color: 0xb7b3aa,
      roughness: 0.82,
      metalness: 0.05,
      flatShading: true,
    }),
    terracottaTrim: new THREE.MeshStandardMaterial({
      color: 0xb85224,
      roughness: 0.72,
      metalness: 0.08,
      flatShading: true,
    }),
    graniteBorder: new THREE.MeshStandardMaterial({
      color: 0x8b909e,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: true,
    }),
    lanternFoot: new THREE.MeshStandardMaterial({
      color: 0x3a2f2a,
      roughness: 0.65,
      metalness: 0.35,
      flatShading: true,
    }),
    ledWarm: new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffb338,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.05,
    }),
    avenueCap: new THREE.MeshStandardMaterial({
      color: 0xd9d4df,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    }),
    walkwayCap: new THREE.MeshStandardMaterial({
      color: 0xc8c4d0,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
    octagonTop: new THREE.MeshStandardMaterial({
      map: octagonMedallion,
      roughness: 0.8,
      metalness: 0.04,
      flatShading: true,
    }),
  };

  const geometries: RoadAssetPool['geometries'] = {
    lanternFoot: new THREE.BoxGeometry(0.56, 0.14, 0.56),
    lanternBase: new THREE.BoxGeometry(0.42, 0.38, 0.42),
    lanternGlass: new THREE.BoxGeometry(0.32, 0.24, 0.32),
    lanternCap: new THREE.BoxGeometry(0.46, 0.1, 0.46),
  };

  return {
    materials,
    geometries,
    textures: {
      mainStonePaver,
      branchStonePaver,
      ringStonePaver,
      walkwayPaver,
      octagonMedallion,
    },
    dispose: (): void => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      mainStonePaver.dispose();
      branchStonePaver.dispose();
      ringStonePaver.dispose();
      walkwayPaver.dispose();
      octagonMedallion.dispose();
    },
  };
}

// ============================================================================
// GEOMETRY & INTERSECTION HELPERS
// ============================================================================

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

function isPointInAnyPolygon(x: number, z: number, polys: [number, number][][]): boolean {
  for (let i = 0; i < polys.length; i++) {
    if (isPointInPolygon(x, z, polys[i])) return true;
  }
  return false;
}

function clipSegmentEndpoint(
  pOut: [number, number],
  pIn: [number, number],
  polys: [number, number][][]
): [number, number] {
  let lo = 0;
  let hi = 1;
  for (let iter = 0; iter < 18; iter++) {
    const mid = (lo + hi) * 0.5;
    const mx = pOut[0] + (pIn[0] - pOut[0]) * mid;
    const mz = pOut[1] + (pIn[1] - pOut[1]) * mid;
    if (isPointInAnyPolygon(mx, mz, polys)) hi = mid;
    else lo = mid;
  }
  return [pOut[0] + (pIn[0] - pOut[0]) * lo, pOut[1] + (pIn[1] - pOut[1]) * lo];
}

function distPointToSegment2D(
  px: number,
  pz: number,
  a: [number, number],
  b: [number, number]
): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-9) return Math.hypot(px - a[0], pz - a[1]);
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / lenSq));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}

function intersectSegments2D(
  a1: [number, number],
  a2: [number, number],
  b1: [number, number],
  b2: [number, number]
): [number, number] | null {
  const x1 = a1[0];
  const z1 = a1[1];
  const x2 = a2[0];
  const z2 = a2[1];
  const x3 = b1[0];
  const z3 = b1[1];
  const x4 = b2[0];
  const z4 = b2[1];

  const denom = (x1 - x2) * (z3 - z4) - (z1 - z2) * (x3 - x4);
  if (Math.abs(denom) < 1e-6) return null;

  const t = ((x1 - x3) * (z3 - z4) - (z1 - z3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (z1 - z3) - (z1 - z2) * (x1 - x3)) / denom;
  if (t >= -0.05 && t <= 1.05 && u >= -0.05 && u <= 1.05) {
    return [x1 + t * (x2 - x1), z1 + t * (z2 - z1)];
  }
  return null;
}

/**
 * Tự động tìm các nút ngã tư chính giữa Đại lộ chính và Đường nhánh để đặt Quảng trường Bát giác
 */
export function detectMajorIntersections(
  roads: Array<{ kind: RoadKind; width: number; points: [number, number][] }>
): RoadIntersectionNode[] {
  const result: RoadIntersectionNode[] = [];

  for (let i = 0; i < roads.length; i++) {
    const r1 = roads[i];
    if (r1.kind !== 'main_avenue') continue;
    for (let j = 0; j < roads.length; j++) {
      const r2 = roads[j];
      if (r2.kind !== 'branch_road') continue;

      for (let a = 0; a < r1.points.length - 1; a++) {
        for (let b = 0; b < r2.points.length - 1; b++) {
          const hit = intersectSegments2D(
            r1.points[a],
            r1.points[a + 1],
            r2.points[b],
            r2.points[b + 1]
          );
          if (!hit) continue;
          const exists = result.some((n) => Math.hypot(n.x - hit[0], n.z - hit[1]) < 3.5);
          if (!exists) {
            const radius = Math.max(4.0, Math.min(5.2, Math.max(r1.width, r2.width) * 0.85));
            result.push({ x: hit[0], z: hit[1], radius });
          }
        }
      }
    }
  }

  return result;
}

function computeClearCurbIntervals(
  p1: [number, number],
  p2: [number, number],
  roadW: number,
  curbW: number,
  side: -1 | 1,
  otherSegments: RoadSegmentRef[],
  parkingPolys: [number, number][][],
  intersections: RoadIntersectionNode[],
  trimStart: number,
  trimEnd: number
): [number, number][] {
  const dx = p2[0] - p1[0];
  const dz = p2[1] - p1[1];
  const len = Math.hypot(dx, dz);
  if (len - trimStart - trimEnd < 0.5) return [];

  const ux = dx / len;
  const uz = dz / len;
  const rx = uz;
  const rz = -ux;
  const curbOffset = roadW / 2 + curbW / 2;

  const sMin = trimStart;
  const sMax = len - trimEnd;
  const span = sMax - sMin;
  const steps = Math.max(2, Math.ceil(span / 0.25));

  const intervals: [number, number][] = [];
  let curStart: number | null = null;

  for (let i = 0; i <= steps; i++) {
    const s = sMin + (span * i) / steps;
    const cx = p1[0] + ux * s + rx * (side * curbOffset);
    const cz = p1[1] + uz * s + rz * (side * curbOffset);

    let blocked = isPointInAnyPolygon(cx, cz, parkingPolys);
    if (!blocked) {
      for (let k = 0; k < intersections.length; k++) {
        const node = intersections[k];
        if (Math.hypot(cx - node.x, cz - node.z) < node.radius * 0.96) {
          blocked = true;
          break;
        }
      }
    }
    if (!blocked) {
      for (let k = 0; k < otherSegments.length; k++) {
        const seg = otherSegments[k];
        if (distPointToSegment2D(cx, cz, seg.p1, seg.p2) < seg.width / 2 + 0.34) {
          blocked = true;
          break;
        }
      }
    }

    if (!blocked && curStart === null) {
      curStart = s;
    } else if (blocked && curStart !== null) {
      if (s - curStart >= 0.55) intervals.push([curStart, s]);
      curStart = null;
    }
  }

  if (curStart !== null && sMax - curStart >= 0.55) {
    intervals.push([curStart, sMax]);
  }
  return intervals;
}

// ============================================================================
// LOW STONE PEDESTAL PATH LANTERN & OCTAGONAL INTERSECTION PLAZA
// ============================================================================

function createLowPathLantern(pool: RoadAssetPool, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();

  // Đế đá tối + thân trụ đá sáng nâng lồng đèn lên khỏi mặt đất
  const foot = new THREE.Mesh(pool.geometries.lanternFoot, pool.materials.lanternFoot);
  foot.position.y = 0.07;
  foot.castShadow = castShadow;
  foot.receiveShadow = true;

  const base = new THREE.Mesh(pool.geometries.lanternBase, pool.materials.stoneCurb);
  base.position.y = 0.14 + 0.19;
  base.castShadow = castShadow;
  base.receiveShadow = true;

  const glass = new THREE.Mesh(pool.geometries.lanternGlass, pool.materials.ledWarm);
  glass.position.y = 0.52 + 0.12;

  const cap = new THREE.Mesh(pool.geometries.lanternCap, pool.materials.lanternFoot);
  cap.position.y = 0.76 + 0.05;
  cap.castShadow = castShadow;

  g.add(foot, base, glass, cap);
  return g;
}

export function createRoadIntersectionOctagon3D(
  node: RoadIntersectionNode,
  getElevation: (x: number, z: number) => number,
  sharedPool?: RoadAssetPool,
  castShadow = true
): CemeteryRoadGroup {
  const pool = sharedPool ?? createRoadAssetPool();
  const ownsPool = !sharedPool;
  const localGeos: THREE.BufferGeometry[] = [];

  const group = new THREE.Group() as CemeteryRoadGroup;
  group.name = 'CemeteryRoadOctagonIntersection';
  const groundY = getElevation(node.x, node.z);
  group.position.set(node.x, groundY, node.z);

  const thickness = 0.12;
  const topY = 0.142; // Cao hơn Đại lộ chính (0.136m) 6mm -> sạch tuyệt đối, không z-fighting

  // Khối bát giác xoay PI/8 để 4 cạnh thẳng song song hoàn toàn với trục X và Z
  const octGeo = new THREE.CylinderGeometry(node.radius, node.radius + 0.08, thickness, 8);
  localGeos.push(octGeo);
  const octMats: THREE.Material[] = [
    pool.materials.terracottaTrim,
    pool.materials.octagonTop,
    pool.materials.graniteBorder,
  ];
  const octMesh = new THREE.Mesh(octGeo, octMats);
  octMesh.position.y = topY - thickness / 2;
  octMesh.rotation.y = Math.PI / 8;
  octMesh.receiveShadow = true;
  group.add(octMesh);

  // 4 đèn trụ đá lùn đặt đối xứng tại 4 góc chéo 45° quanh bát giác ngã tư
  const lanternDist = node.radius + 0.52;
  const diagAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  diagAngles.forEach((ang) => {
    const lantern = createLowPathLantern(pool, castShadow);
    lantern.position.set(Math.cos(ang) * lanternDist, 0.02, Math.sin(ang) * lanternDist);
    group.add(lantern);
  });

  group.userData = {
    setNightMode: (isNight: boolean): void => {
      pool.materials.ledWarm.emissiveIntensity = isNight ? 1.65 : 0.45;
    },
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) pool.dispose();
    },
  };

  return group;
}

// ============================================================================
// MAIN EXPORT: ROAD RIBBON 3D
// ============================================================================

export function createRoadRibbon3D(options: RoadSegmentOptions): CemeteryRoadGroup {
  const {
    roadId = '',
    kind,
    width,
    points,
    roadIndex = 0,
    parkingPolys = [],
    allRoadSegments = [],
    intersections = [],
    lampAvoidZones = [],
    suppressStartCap = false,
    suppressEndCap = false,
    getElevation = (): number => 0,
    includeCurbs = true,
    includePathLanterns = false,
    lanternSpacing = 6.8,
    castShadow = true,
    sharedPool,
  } = options;

  const pool = sharedPool ?? createRoadAssetPool();
  const ownsPool = !sharedPool;
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTexs: THREE.Texture[] = [];

  const group = new THREE.Group() as CemeteryRoadGroup;
  group.name = `CemeteryRoad_${kind}_${roadIndex}`;

  if (points.length < 2) {
    group.userData = {
      setNightMode: (): void => undefined,
      dispose: (): void => {
        if (ownsPool) pool.dispose();
      },
    };
    return group;
  }

  const isWalkway = kind === 'walkway';
  const isMainAvenue = kind === 'main_avenue';
  const isRingRoad = kind === 'ring_road';
  const isBranchRoad = kind === 'branch_road';
  const hasTerracottaTrim = isMainAvenue || isBranchRoad;

  // Phân tầng cao độ chống z-fighting:
  // Cỏ (0.000) < Lối đi bộ (0.082) < Bãi xe (0.106) < Đường nhánh (0.118) < Đường vòng (0.126) < Đại lộ chính (0.136) < Bát giác ngã tư (0.142)
  const microOffset = (roadIndex % 16) * 0.0004;
  const topY = isWalkway
    ? 0.082 + microOffset
    : isMainAvenue
      ? 0.136
      : isRingRoad
        ? 0.126 + microOffset
        : 0.118 + microOffset;

  const thickness = isWalkway ? 0.07 : 0.11;
  const centerOffset = topY - thickness / 2;
  const curbW = 0.2;
  const curbH = 0.055;
  const terraW = 0.14;
  const halfW = width / 2;

  const otherSegments = allRoadSegments.filter((seg) => seg.roadId !== roadId);

  const jointGeo = new THREE.CylinderGeometry(halfW, halfW, thickness - 0.004, 20);
  localGeos.push(jointGeo);
  const capMat = isWalkway ? pool.materials.walkwayCap : pool.materials.avenueCap;

  for (let i = 0; i < points.length - 1; i++) {
    let x1 = points[i][0];
    let z1 = points[i][1];
    let x2 = points[i + 1][0];
    let z2 = points[i + 1][1];

    const isFirstSeg = i === 0;
    const isLastSeg = i === points.length - 2;

    const in1 = isPointInAnyPolygon(x1, z1, parkingPolys);
    const in2 = isPointInAnyPolygon(x2, z2, parkingPolys);
    if (in1 && in2) continue;

    let startClipped = isFirstSeg && suppressStartCap;
    let endClipped = isLastSeg && suppressEndCap;
    if (in1 && !in2 && !startClipped) {
      [x1, z1] = clipSegmentEndpoint([x2, z2], [x1, z1], parkingPolys);
      startClipped = true;
    } else if (!in1 && in2 && !endClipped) {
      [x2, z2] = clipSegmentEndpoint([x1, z1], [x2, z2], parkingPolys);
      endClipped = true;
    }

    const y1 = getElevation(x1, z1);
    const y2 = getElevation(x2, z2);
    const p1 = new THREE.Vector3(x1, y1 + centerOffset, z1);
    const p2 = new THREE.Vector3(x2, y2 + centerOffset, z2);
    const len = p1.distanceTo(p2);
    if (len < 0.08) continue;

    const baseTex = isWalkway
      ? pool.textures.walkwayPaver
      : isMainAvenue
        ? pool.textures.mainStonePaver
        : isRingRoad
          ? pool.textures.ringStonePaver
          : pool.textures.branchStonePaver;
    const segTex = baseTex.clone();
    segTex.needsUpdate = true;
    const tileLen = isWalkway ? 2.2 : isBranchRoad ? 4.0 : 5.0;
    segTex.repeat.set(1, Math.max(1, len / tileLen));
    localTexs.push(segTex);

    const topMat = new THREE.MeshStandardMaterial({
      map: segTex,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    });
    localMats.push(topMat);

    const sideMat = hasTerracottaTrim ? pool.materials.terracottaTrim : pool.materials.graniteBorder;
    const segMaterials: THREE.Material[] = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

    const segGroup = new THREE.Group();
    segGroup.position.copy(p1).add(p2).multiplyScalar(0.5);
    segGroup.lookAt(p2);

    const segGeo = new THREE.BoxGeometry(width, thickness, len);
    localGeos.push(segGeo);
    const segMesh = new THREE.Mesh(segGeo, segMaterials);
    segMesh.receiveShadow = true;
    segGroup.add(segMesh);

    const ux = (x2 - x1) / len;
    const uz = (z2 - z1) / len;
    const rx = uz;
    const rz = -ux;

    // Bó vỉa đá sáng + nẹp gạch cam đất mảnh ngoài cùng (tự ngắt sạch tại ngã tư & bát giác)
    if (includeCurbs && hasTerracottaTrim && len > 1.2) {
      const trimStart = startClipped ? 0.35 : 0.1;
      const trimEnd = endClipped ? 0.35 : 0.1;

      ([-1, 1] as const).forEach((side) => {
        const intervals = computeClearCurbIntervals(
          [x1, z1],
          [x2, z2],
          width,
          curbW + terraW,
          side,
          otherSegments,
          parkingPolys,
          intersections,
          trimStart,
          trimEnd
        );

        intervals.forEach(([s0, s1]) => {
          const pieceLen = s1 - s0;
          const midS = (s0 + s1) * 0.5;
          const localZ = midS - len * 0.5;

          const stoneCurbGeo = new THREE.BoxGeometry(curbW, curbH, pieceLen);
          const terraTrimGeo = new THREE.BoxGeometry(terraW, curbH - 0.012, pieceLen);
          localGeos.push(stoneCurbGeo, terraTrimGeo);

          const stoneCurb = new THREE.Mesh(stoneCurbGeo, pool.materials.stoneCurb);
          stoneCurb.position.set(
            side * (halfW + curbW / 2 - 0.04),
            thickness / 2 + curbH / 2 - 0.018,
            localZ
          );
          stoneCurb.castShadow = castShadow;
          stoneCurb.receiveShadow = true;

          const terraTrim = new THREE.Mesh(terraTrimGeo, pool.materials.terracottaTrim);
          terraTrim.position.set(
            side * (halfW + curbW + terraW / 2 - 0.05),
            thickness / 2 + (curbH - 0.012) / 2 - 0.022,
            localZ
          );
          terraTrim.receiveShadow = true;

          segGroup.add(stoneCurb, terraTrim);
        });
      });
    }

    // Hàng đèn trụ đá lùn phát sáng ấm đặt ngoài viền cam đất dọc 2 bên đường
    if (includePathLanterns && hasTerracottaTrim && len >= 4.0) {
      const count = Math.max(1, Math.floor((len - 2.6) / lanternSpacing) + 1);
      const usableSpan = Math.max(0, len - 3.2);
      const offsetXMag = halfW + curbW + terraW + 0.55;

      const isBlockedForLantern = (wx: number, wz: number): boolean => {
        if (isPointInAnyPolygon(wx, wz, parkingPolys)) return true;
        for (let k = 0; k < intersections.length; k++) {
          const node = intersections[k];
          if (Math.hypot(wx - node.x, wz - node.z) < node.radius + 1.15) return true;
        }
        for (let k = 0; k < otherSegments.length; k++) {
          const seg = otherSegments[k];
          if (distPointToSegment2D(wx, wz, seg.p1, seg.p2) < seg.width / 2 + 1.15) return true;
        }
        for (let k = 0; k < lampAvoidZones.length; k++) {
          const zone = lampAvoidZones[k];
          if (Math.hypot(wx - zone.x, wz - zone.z) < zone.radius) return true;
        }
        return false;
      };

      for (let k = 0; k < count; k++) {
        const lz = count === 1 ? 0 : (k / (count - 1) - 0.5) * usableSpan;
        const sPos = lz + len * 0.5;

        ([-1, 1] as const).forEach((side) => {
          const offsetX = side * offsetXMag;
          const wx = x1 + ux * sPos + rx * offsetX;
          const wz = z1 + uz * sPos + rz * offsetX;
          if (!isBlockedForLantern(wx, wz)) {
            const lantern = createLowPathLantern(pool, castShadow);
            lantern.position.set(offsetX, -centerOffset + 0.02, lz);
            segGroup.add(lantern);
          }
        });
      }
    }

    group.add(segGroup);

    // Khớp trụ bo tròn giữa các đoạn cong (ẩn tại bãi đỗ xe hoặc khi nằm trong bát giác)
    const startNearOctagon = intersections.some(
      (n) => Math.hypot(x1 - n.x, z1 - n.z) < n.radius
    );
    const endNearOctagon = intersections.some(
      (n) => Math.hypot(x2 - n.x, z2 - n.z) < n.radius
    );

    const startCapHitsParking =
      startClipped ||
      startNearOctagon ||
      isPointInAnyPolygon(x1 - ux * halfW, z1 - uz * halfW, parkingPolys);
    const endCapHitsParking =
      endClipped ||
      endNearOctagon ||
      isPointInAnyPolygon(x2 + ux * halfW, z2 + uz * halfW, parkingPolys);

    if (!startCapHitsParking) {
      const startJoint = new THREE.Mesh(jointGeo, capMat);
      startJoint.position.copy(p1);
      startJoint.receiveShadow = true;
      group.add(startJoint);
    }

    if (isLastSeg && !endCapHitsParking) {
      const endJoint = new THREE.Mesh(jointGeo, capMat);
      endJoint.position.copy(p2);
      endJoint.receiveShadow = true;
      group.add(endJoint);
    }
  }

  group.userData = {
    setNightMode: (isNight: boolean): void => {
      pool.materials.ledWarm.emissiveIntensity = isNight ? 1.65 : 0.45;
    },
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      localTexs.forEach((t) => t.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}

export function classifyRoadKind(
  id: string,
  loaiDuong: string,
  width: number
): RoadKind {
  const upperId = id.toUpperCase();
  if (width < 2.0 || loaiDuong === 'LOI_DI_BO' || upperId.startsWith('TD-WALK')) {
    return 'walkway';
  }
  if (width >= 5.0 || upperId.includes('MAIN') || loaiDuong === 'TRUC_CHINH') {
    return 'main_avenue';
  }
  if (upperId.includes('RING')) {
    return 'ring_road';
  }
  return 'branch_road';
}