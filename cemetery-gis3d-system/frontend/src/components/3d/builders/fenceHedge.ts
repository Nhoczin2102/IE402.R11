import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export interface HedgeOptions {
  /** Bề rộng bồn cây tính từ chân hàng rào ra ngoài (mặc định: 0.95) */
  depth?: number;
  /** Chiều cao bó vỉa đá viền ngoài (mặc định: 0.22) */
  curbHeight?: number;
  /** Khoảng cách nhịp trụ hàng rào để đặt bụi tỉa tròn khớp trụ (mặc định: 3.4) */
  pillarSpacing?: number;
  /** Thêm viền hoa cúc vàng & hoa kem sát mép bồn (mặc định: true) */
  includeFlowers?: boolean;
  /** Seed tạo độ tự nhiên cho bụi lá & cụm hoa (mặc định: 1) */
  seed?: number;
  /** Bật castShadow & receiveShadow (mặc định: true) */
  castShadow?: boolean;
  /** Pool dùng chung geometry/material khi rải dài suốt nghĩa trang */
  sharedPool?: HedgeAssetPool;
  /** Hướng mặt bó vỉa & hoa: 1 (+Z local) hoặc -1 (-Z local) */
  frontSign?: 1 | -1;
  /** Hàm lấy cao độ mặt đồi Y(x, z) để từng đoạn bồn cây bám sát địa hình 3D */
  getElevation?: (x: number, z: number) => number;
}

export interface CircularHedgeOptions extends HedgeOptions {
  /** Bán kính tâm bồn cây (thường bằng bán kính hàng rào ± offset) */
  radius: number;
  /** Góc bắt đầu (radian) */
  startAngle: number;
  /** Góc kết thúc (radian) */
  endAngle: number;
  /** Tâm vòng tròn [x, y, z] (mặc định: [0, 0, 0]) */
  center?: [number, number, number];
  /** Mặt quay của mép hoa/bó vỉa: 'outside' (hướng ra ngoài vòng) hoặc 'inside' (hướng vào trong) */
  facing?: 'outside' | 'inside';
}

export interface HedgeUserData {
  dispose: () => void;
}

export type CemeteryHedgeGroup = THREE.Group & {
  userData: HedgeUserData;
};

export interface HedgeAssetPool {
  materials: {
    curbStone: THREE.MeshStandardMaterial;
    soil: THREE.MeshStandardMaterial;
    stem: THREE.MeshStandardMaterial;
    bushDark: THREE.MeshStandardMaterial;
    bushMid: THREE.MeshStandardMaterial;
    bushLight: THREE.MeshStandardMaterial;
    flowerGold: THREE.MeshStandardMaterial;
    flowerCream: THREE.MeshStandardMaterial;
    flowerLeaf: THREE.MeshStandardMaterial;
  };
  geometries: {
    unitBush: THREE.IcosahedronGeometry;
    stemCyl: THREE.CylinderGeometry;
    flowerHead: THREE.DodecahedronGeometry;
    flowerLeaf: THREE.ConeGeometry;
  };
  dispose: () => void;
}

// ============================================================================
// DETERMINISTIC PRNG & SHARED POOL
// ============================================================================

function createSeededRandom(seed: number): () => number {
  let state = Math.floor(seed * 2654435761) >>> 0;
  if (state === 0) state = 2026;
  return (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createHedgeAssetPool(): HedgeAssetPool {
  const materials = {
    curbStone: new THREE.MeshStandardMaterial({
      color: 0xd0cdc6,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    }),
    soil: new THREE.MeshStandardMaterial({
      color: 0x4b3424,
      roughness: 0.96,
      metalness: 0.01,
    }),
    stem: new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      roughness: 0.92,
      flatShading: true,
    }),
    bushDark: new THREE.MeshStandardMaterial({
      color: 0x2a5a30,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    }),
    bushMid: new THREE.MeshStandardMaterial({
      color: 0x3f783b,
      roughness: 0.8,
      metalness: 0.02,
      flatShading: true,
    }),
    bushLight: new THREE.MeshStandardMaterial({
      color: 0x5c9145,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    }),
    flowerGold: new THREE.MeshStandardMaterial({
      color: 0xf4bc33,
      emissive: 0x402804,
      emissiveIntensity: 0.2,
      roughness: 0.65,
      flatShading: true,
    }),
    flowerCream: new THREE.MeshStandardMaterial({
      color: 0xf6f0dc,
      roughness: 0.72,
      flatShading: true,
    }),
    flowerLeaf: new THREE.MeshStandardMaterial({
      color: 0x346b34,
      roughness: 0.85,
      flatShading: true,
    }),
  };

  const geometries = {
    unitBush: new THREE.IcosahedronGeometry(1, 1),
    stemCyl: new THREE.CylinderGeometry(0.045, 0.06, 0.24, 5),
    flowerHead: new THREE.DodecahedronGeometry(0.055, 0),
    flowerLeaf: new THREE.ConeGeometry(0.04, 0.14, 4),
  };

  return {
    materials,
    geometries,
    dispose: (): void => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// INTERNAL BUILDER CHO 1 ĐOẠN BỒN CÂY + HOA CHẠY DỌC TRỤC X (từ 0 đến length)
// ============================================================================

function populateLinearHedgeStrip(
  targetGroup: THREE.Group,
  length: number,
  options: Required<Omit<HedgeOptions, 'sharedPool' | 'frontSign' | 'getElevation'>>,
  pool: HedgeAssetPool,
  localGeos: THREE.BufferGeometry[],
  rand: () => number,
  frontSign: 1 | -1 = 1
): void {
  const { depth, curbHeight, pillarSpacing, includeFlowers, castShadow } = options;
  const { materials: mat, geometries: geo } = pool;
  const bushPalette = [mat.bushDark, mat.bushMid, mat.bushLight];

  const applyShadow = (mesh: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  // 1. Nền đất nâu chạy suốt chiều dài bồn
  const soilGeo = new THREE.BoxGeometry(length, curbHeight * 0.78, depth - 0.14);
  localGeos.push(soilGeo);
  const soil = applyShadow(new THREE.Mesh(soilGeo, mat.soil));
  soil.position.set(length / 2, (curbHeight * 0.78) / 2, 0);
  targetGroup.add(soil);

  // 2. Hàng gạch bó vỉa đá xám chia đốt đều chạy dọc mép ngoài
  const blockTargetLen = 0.56;
  const blockCount = Math.max(1, Math.round(length / blockTargetLen));
  const blockLen = length / blockCount;
  const curbBlockGeo = new THREE.BoxGeometry(blockLen - 0.025, curbHeight, 0.14);
  localGeos.push(curbBlockGeo);

  const curbZ = frontSign * (depth / 2 - 0.07);
  for (let i = 0; i < blockCount; i++) {
    const block = applyShadow(new THREE.Mesh(curbBlockGeo, mat.curbStone));
    block.position.set(blockLen * (i + 0.5), curbHeight / 2, curbZ);
    targetGroup.add(block);
  }

  // 2 viên đá bịt đầu hai bên bồn
  const endCapGeo = new THREE.BoxGeometry(0.12, curbHeight, depth);
  localGeos.push(endCapGeo);
  [0.06, length - 0.06].forEach((ex) => {
    const cap = applyShadow(new THREE.Mesh(endCapGeo, mat.curbStone));
    cap.position.set(ex, curbHeight / 2, 0);
    targetGroup.add(cap);
  });

  // 3. Dải bụi cây đa giác 3 sắc xanh gối nhau liên tục phía trong (sát chân hàng rào)
  const bushStep = 0.58;
  const bushCount = Math.max(2, Math.round(length / bushStep));
  const actualBushStep = length / bushCount;
  const bushZ = -frontSign * (depth * 0.15);

  for (let i = 0; i < bushCount; i++) {
    const xPos = actualBushStep * (i + 0.5);
    // Kiểm tra xem có gần vị trí trụ hàng rào không để nâng dáng bụi tỉa tròn nổi bật hơn
    const distToPillar =
      pillarSpacing > 0
        ? Math.min(xPos % pillarSpacing, pillarSpacing - (xPos % pillarSpacing))
        : 999;
    const isPillarAccent = distToPillar < actualBushStep * 0.55;

    const baseR = isPillarAccent ? 0.42 : 0.31 + rand() * 0.08;
    const scaleY = isPillarAccent ? 0.46 : 0.3 + rand() * 0.09;
    const yPos = curbHeight * 0.72 + scaleY * 0.72;

    if (isPillarAccent) {
      const stem = applyShadow(new THREE.Mesh(geo.stemCyl, mat.stem));
      stem.position.set(xPos, curbHeight * 0.72 + 0.08, bushZ);
      targetGroup.add(stem);
    }

    const bush = applyShadow(
      new THREE.Mesh(geo.unitBush, bushPalette[(i + (isPillarAccent ? 1 : 0)) % bushPalette.length])
    );
    bush.position.set(xPos, yPos, bushZ + (rand() - 0.5) * 0.08);
    bush.scale.set(baseR * 1.12, scaleY, baseR * 0.96);
    bush.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    targetGroup.add(bush);
  }

  // 4. Hàng cụm hoa cúc vàng & hoa kem mini sát mép bó vỉa phía trước
  if (includeFlowers) {
    const flowerStep = 0.42;
    const clusterCount = Math.max(2, Math.floor((length - 0.2) / flowerStep));
    const actualFStep = (length - 0.24) / clusterCount;
    const flowerZ = frontSign * (depth * 0.24);

    for (let i = 0; i < clusterCount; i++) {
      const cx = 0.12 + actualFStep * (i + 0.5);
      const isGold = i % 2 === 0;
      const petalMat = isGold ? mat.flowerGold : mat.flowerCream;

      // 3 bông nhỏ + 2 lá mầm cho mỗi cụm hoa
      for (let f = 0; f < 3; f++) {
        const fx = cx + (rand() - 0.5) * 0.18;
        const fz = flowerZ + (rand() - 0.5) * 0.12;
        const fh = curbHeight * 0.78 + 0.09 + rand() * 0.08;

        const leaf = new THREE.Mesh(geo.flowerLeaf, mat.flowerLeaf);
        leaf.position.set(fx, curbHeight * 0.78 + 0.04, fz);
        leaf.rotation.z = (rand() - 0.5) * 0.5;
        targetGroup.add(leaf);

        const head = new THREE.Mesh(geo.flowerHead, petalMat);
        head.position.set(fx, fh, fz);
        head.scale.set(1.1, 0.55, 1.1);
        head.rotation.set(rand(), rand(), rand());
        targetGroup.add(head);
      }
    }
  }
}

// ============================================================================
// 1. RẢI BỤI CÂY & HOA VIỀN THEO ĐOẠN THẲNG (KHỚP VỚI createStraightFence)
// ============================================================================

export function createStraightHedge(
  start: [number, number, number],
  end: [number, number, number],
  options: HedgeOptions = {}
): CemeteryHedgeGroup {
  const resolved: Required<Omit<HedgeOptions, 'sharedPool' | 'frontSign' | 'getElevation'>> = {
    depth: options.depth ?? 0.95,
    curbHeight: options.curbHeight ?? 0.22,
    pillarSpacing: options.pillarSpacing ?? 3.4,
    includeFlowers: options.includeFlowers ?? true,
    seed: options.seed ?? 1,
    castShadow: options.castShadow ?? true,
  };
  const frontSign: 1 | -1 = options.frontSign ?? 1;
  const getElevation = options.getElevation;

  const ownsPool = !options.sharedPool;
  const pool = options.sharedPool ?? createHedgeAssetPool();
  const localGeos: THREE.BufferGeometry[] = [];
  const rand = createSeededRandom(resolved.seed);

  const group = new THREE.Group() as CemeteryHedgeGroup;
  group.name = 'StraightFenceHedge';

  const pStart = new THREE.Vector3(start[0], start[1], start[2]);
  const pEnd = new THREE.Vector3(end[0], end[1], end[2]);
  const delta = new THREE.Vector3().subVectors(pEnd, pStart);
  const totalDist = delta.length();

  if (totalDist > 0.3) {
    group.position.copy(pStart);
    group.rotation.y = Math.atan2(-delta.z, delta.x);

    if (getElevation) {
      const segCount = Math.max(1, Math.round(totalDist / resolved.pillarSpacing));
      const segLen = totalDist / segCount;
      const dirX = delta.x / totalDist;
      const dirZ = delta.z / totalDist;
      for (let i = 0; i < segCount; i++) {
        const distMid = segLen * (i + 0.5);
        const wx = pStart.x + dirX * distMid;
        const wz = pStart.z + dirZ * distMid;
        const segGrp = new THREE.Group();
        segGrp.position.set(segLen * i, getElevation(wx, wz) - pStart.y - 0.08, 0);
        populateLinearHedgeStrip(segGrp, segLen + 0.06, resolved, pool, localGeos, rand, frontSign);
        group.add(segGrp);
      }
    } else {
      populateLinearHedgeStrip(group, totalDist, resolved, pool, localGeos, rand, frontSign);
    }
  }

  group.userData = {
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}

// ============================================================================
// 2. RẢI BỤI CÂY & HOA VIỀN THEO VÒNG TRÒN (KHỚP VỚI createCircularFence)
// ============================================================================

export function createCircularHedge(
  options: CircularHedgeOptions
): CemeteryHedgeGroup {
  const {
    radius,
    startAngle,
    endAngle,
    center = [0, 0, 0],
    facing = 'outside',
  } = options;

  const resolved: Required<Omit<HedgeOptions, 'sharedPool' | 'frontSign' | 'getElevation'>> = {
    depth: options.depth ?? 0.95,
    curbHeight: options.curbHeight ?? 0.22,
    pillarSpacing: options.pillarSpacing ?? 3.4,
    includeFlowers: options.includeFlowers ?? true,
    seed: options.seed ?? 1,
    castShadow: options.castShadow ?? true,
  };
  const getElevation = options.getElevation;

  const ownsPool = !options.sharedPool;
  const pool = options.sharedPool ?? createHedgeAssetPool();
  const localGeos: THREE.BufferGeometry[] = [];
  const rand = createSeededRandom(resolved.seed + 31);

  const group = new THREE.Group() as CemeteryHedgeGroup;
  group.name = 'CircularFenceHedge';
  group.position.set(center[0], center[1], center[2]);

  const arcSpan = endAngle - startAngle;
  const arcLength = Math.abs(arcSpan) * radius;

  if (arcLength > 0.3) {
    const segCount = Math.max(1, Math.round(arcLength / resolved.pillarSpacing));
    const stepAngle = arcSpan / segCount;
    const chordLen = 2 * radius * Math.sin(Math.abs(stepAngle) / 2);
    const frontSign: 1 | -1 = facing === 'outside' ? 1 : -1;

    for (let i = 0; i < segCount; i++) {
      const a1 = startAngle + stepAngle * i;
      const a2 = startAngle + stepAngle * (i + 1);
      const midA = (a1 + a2) / 2;
      const midR = radius * Math.cos(stepAngle / 2);

      const bx = Math.cos(midA) * midR;
      const bz = Math.sin(midA) * midR;
      const by = getElevation ? getElevation(center[0] + bx, center[2] + bz) - center[1] - 0.08 : 0;
      const segGroup = new THREE.Group();
      segGroup.position.set(bx, by, bz);
      segGroup.rotation.y = -midA + Math.PI / 2;

      const innerStrip = new THREE.Group();
      innerStrip.position.x = -chordLen / 2;
      populateLinearHedgeStrip(
        innerStrip,
        chordLen + 0.06,
        resolved,
        pool,
        localGeos,
        rand,
        frontSign
      );
      segGroup.add(innerStrip);
      group.add(segGroup);
    }
  }

  group.userData = {
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}