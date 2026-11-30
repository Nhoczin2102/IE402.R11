import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

/**
 * 4 kiểu dáng cây cảnh quan khác nhau rõ rệt:
 * - 'oval'      : Tán tròn lệch tự nhiên (cây lá rộng công viên)
 * - 'tiered'    : Tán xếp 3 tầng ngang (dáng Bàng Đài Loan)
 * - 'twin_fork' : Thân chẻ chạc chữ Y 2 ngọn lệch nhau
 * - 'cypress'   : Dáng Tùng Bách / Hoàng Nam vươn thẳng trang nghiêm
 * - 'auto'      : Tự động phân bổ đa dạng 4 kiểu dựa theo `seed`
 */
export type ParkTreeVariant = 'oval' | 'tiered' | 'twin_fork' | 'auto';

export interface TreeOptions {
  /** Hệ số phóng to/thu nhỏ khớp với cảnh 3D (mặc định: 1) */
  scale?: number;
  /** Tọa độ [x, y, z] đặt gốc cây (mặc định: [0, 0, 0]) */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y tính bằng radian (mặc định: 0) */
  rotationY?: number;
  /** Số nguyên tạo biến thể hình dáng cành/tán tự nhiên (mặc định: 1) */
  seed?: number;
  /** Bật castShadow & receiveShadow (mặc định: true) */
  castShadow?: boolean;
  /** Pool dùng chung vật liệu & hình khối cơ bản khi trồng nhiều cây */
  sharedPool?: TreeAssetPool;
}

export interface AncientTreeOptions extends TreeOptions {
  /** Bật rễ phụ buông rủ đặc trưng cây đa/bồ đề lâu năm (mặc định: true) */
  includeAerialRoots?: boolean;
}

export interface ParkTreeOptions extends TreeOptions {
  /** Chọn kiểu dáng cụ thể hoặc để 'auto' để tự động đa dạng hóa theo seed */
  variant?: ParkTreeVariant;
}

export interface TreeUserData {
  kind: 'ancient_banyan' | 'tall_park';
  variant?: Exclude<ParkTreeVariant, 'auto'>;
  canopyGroup: THREE.Group;
  /** Gọi trong vòng lặp animate() để tán cây đung đưa nhẹ theo gió */
  update: (elapsedTime: number, windStrength?: number) => void;
  dispose: () => void;
}

export type CemeteryTreeGroup = THREE.Group & {
  userData: TreeUserData;
};

export interface TreeAssetPool {
  materials: {
    barkDark: THREE.MeshStandardMaterial;
    barkMid: THREE.MeshStandardMaterial;
    foliageDeep: THREE.MeshStandardMaterial;
    foliageMid: THREE.MeshStandardMaterial;
    foliageOlive: THREE.MeshStandardMaterial;
    parkLeafDark: THREE.MeshStandardMaterial;
    parkLeafMid: THREE.MeshStandardMaterial;
    parkLeafLight: THREE.MeshStandardMaterial;
    cypressDark: THREE.MeshStandardMaterial;
    cypressMid: THREE.MeshStandardMaterial;
  };
  geometries: {
    unitCanopy: THREE.IcosahedronGeometry;
  };
  dispose: () => void;
}

// ============================================================================
// DETERMINISTIC PRNG
// ============================================================================

function createSeededRandom(seed: number): () => number {
  let state = Math.floor(seed * 2654435761) >>> 0;
  if (state === 0) state = 1337;
  return (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// ============================================================================
// SHARED ASSET POOL
// ============================================================================

export function createTreeAssetPool(): TreeAssetPool {
  const materials = {
    barkDark: new THREE.MeshStandardMaterial({
      color: 0x563927,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
    barkMid: new THREE.MeshStandardMaterial({
      color: 0x6b4730,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    }),
    foliageDeep: new THREE.MeshStandardMaterial({
      color: 0x264e2c,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    }),
    foliageMid: new THREE.MeshStandardMaterial({
      color: 0x3b6e37,
      roughness: 0.8,
      metalness: 0.02,
      flatShading: true,
    }),
    foliageOlive: new THREE.MeshStandardMaterial({
      color: 0x567f3d,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    }),
    parkLeafDark: new THREE.MeshStandardMaterial({
      color: 0x346936,
      roughness: 0.8,
      metalness: 0.02,
      flatShading: true,
    }),
    parkLeafMid: new THREE.MeshStandardMaterial({
      color: 0x4e8942,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    }),
    parkLeafLight: new THREE.MeshStandardMaterial({
      color: 0x6c9f4d,
      roughness: 0.76,
      metalness: 0.02,
      flatShading: true,
    }),
    cypressDark: new THREE.MeshStandardMaterial({
      color: 0x224a34,
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    }),
    cypressMid: new THREE.MeshStandardMaterial({
      color: 0x2e6144,
      roughness: 0.8,
      metalness: 0.02,
      flatShading: true,
    }),
  };

  const geometries = {
    unitCanopy: new THREE.IcosahedronGeometry(1, 1),
  };

  return {
    materials,
    geometries,
    dispose: (): void => {
      geometries.unitCanopy.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function createBranchSegment(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusBottom: number,
  radiusTop: number,
  radialSegments: number,
  material: THREE.Material,
  localGeos: THREE.BufferGeometry[],
  castShadow: boolean
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, radialSegments);
  localGeos.push(geo);

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.addVectors(start, end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP_AXIS, dir.normalize());
  if (castShadow) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return mesh;
}

function addBaseRoots(
  group: THREE.Group,
  count: number,
  reach: number,
  height: number,
  rBot: number,
  barkMat: THREE.Material,
  rand: () => number,
  localGeos: THREE.BufferGeometry[],
  castShadow: boolean
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const rStart = new THREE.Vector3(Math.cos(a) * (rBot * 1.4), height, Math.sin(a) * (rBot * 1.4));
    const rEnd = new THREE.Vector3(Math.cos(a) * reach, 0.03, Math.sin(a) * reach);
    group.add(createBranchSegment(rStart, rEnd, rBot, rBot * 0.32, 4, barkMat, localGeos, castShadow));
  }
}

// ============================================================================
// 1. CÂY ĐẠI THỤ LÂU NĂM (CÂY ĐA / BỒ ĐỀ TÁN RỘNG, RỄ BẠNH & RỄ PHỤ)
// ============================================================================

export function createAncientBanyanTree(
  options: AncientTreeOptions = {}
): CemeteryTreeGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    seed = 1,
    castShadow = true,
    sharedPool,
    includeAerialRoots = true,
  } = options;

  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createTreeAssetPool();
  const rand = createSeededRandom(seed);
  const localGeos: THREE.BufferGeometry[] = [];

  const group = new THREE.Group() as CemeteryTreeGroup;
  group.name = `AncientBanyanTree_${seed}`;

  const barkMat = pool.materials.barkDark;
  const leafPalette = [
    pool.materials.foliageDeep,
    pool.materials.foliageMid,
    pool.materials.foliageOlive,
  ];

  // Thân chính bề thế chia 2 khúc hơi chồng nhau để không hở khớp
  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3((rand() - 0.5) * 0.25, 2.35, (rand() - 0.5) * 0.25);
  const p1Overlap = p1.clone().add(new THREE.Vector3(0, -0.12, 0));
  const p2 = new THREE.Vector3((rand() - 0.5) * 0.35, 4.15, (rand() - 0.5) * 0.35);

  group.add(createBranchSegment(p0, p1, 1.05, 0.72, 7, barkMat, localGeos, castShadow));
  group.add(createBranchSegment(p1Overlap, p2, 0.74, 0.52, 7, barkMat, localGeos, castShadow));

  // 7 rễ bạnh xòe rộng bám đất
  const rootCount = 7;
  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const reach = 2.1 + rand() * 0.85;
    const startH = 1.45 + rand() * 0.55;

    const rStart = new THREE.Vector3(Math.cos(angle) * 0.52, startH, Math.sin(angle) * 0.52);
    const rMid = new THREE.Vector3(Math.cos(angle) * (reach * 0.58), 0.35, Math.sin(angle) * (reach * 0.58));
    const rEnd = new THREE.Vector3(Math.cos(angle) * reach, 0.04, Math.sin(angle) * reach);

    group.add(createBranchSegment(rStart, rMid, 0.34, 0.2, 5, barkMat, localGeos, castShadow));
    group.add(createBranchSegment(rMid, rEnd, 0.2, 0.07, 5, barkMat, localGeos, castShadow));
  }

  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'CanopyGroup';
  group.add(canopyGroup);

  const addFoliageCluster = (
    center: THREE.Vector3,
    sx: number,
    sy: number,
    sz: number,
    colorIdx: number
  ): void => {
    const cluster = new THREE.Mesh(
      pool.geometries.unitCanopy,
      leafPalette[colorIdx % leafPalette.length]
    );
    cluster.position.copy(center);
    cluster.scale.set(sx, sy, sz);
    cluster.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    if (castShadow) {
      cluster.castShadow = true;
      cluster.receiveShadow = true;
    }
    canopyGroup.add(cluster);
  };

  // 5 cành chính tỏa tròn tạo tán dù rộng
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    const limbDist = 2.9 + rand() * 0.9;
    const limbHeight = 5.4 + rand() * 0.95;

    const limbStart = p2.clone().add(new THREE.Vector3(0, -0.45 - rand() * 0.35, 0));
    const limbMid = new THREE.Vector3(
      Math.cos(angle) * (limbDist * 0.55),
      limbStart.y + (limbHeight - limbStart.y) * 0.55,
      Math.sin(angle) * (limbDist * 0.55)
    );
    const limbEnd = new THREE.Vector3(
      Math.cos(angle) * limbDist,
      limbHeight,
      Math.sin(angle) * limbDist
    );

    group.add(createBranchSegment(limbStart, limbMid, 0.36, 0.24, 6, barkMat, localGeos, castShadow));
    group.add(createBranchSegment(limbMid, limbEnd, 0.24, 0.13, 5, barkMat, localGeos, castShadow));

    const rOuter = 1.45 + rand() * 0.35;
    addFoliageCluster(
      limbEnd.clone().add(new THREE.Vector3(0, 0.35, 0)),
      rOuter * 1.25,
      rOuter * 0.72,
      rOuter * 1.2,
      i
    );

    const subAngle = angle + (rand() > 0.5 ? 0.42 : -0.42);
    const subEnd = new THREE.Vector3(
      Math.cos(subAngle) * (limbDist * 0.72),
      limbHeight + 1.05 + rand() * 0.4,
      Math.sin(subAngle) * (limbDist * 0.72)
    );
    group.add(createBranchSegment(limbMid, subEnd, 0.18, 0.09, 5, barkMat, localGeos, castShadow));

    const rMid = 1.35 + rand() * 0.3;
    addFoliageCluster(
      subEnd.clone().add(new THREE.Vector3(0, 0.28, 0)),
      rMid * 1.22,
      rMid * 0.76,
      rMid * 1.18,
      i + 1
    );

    if (includeAerialRoots) {
      const rootTop = limbMid.clone().lerp(limbEnd, 0.35);
      const rootBottom = new THREE.Vector3(
        rootTop.x + (rand() - 0.5) * 0.35,
        0.05,
        rootTop.z + (rand() - 0.5) * 0.35
      );
      group.add(createBranchSegment(rootTop, rootBottom, 0.055, 0.04, 4, barkMat, localGeos, castShadow));
    }
  }

  addFoliageCluster(new THREE.Vector3(0, 7.35, 0), 2.15, 1.32, 2.05, 1);
  addFoliageCluster(new THREE.Vector3(0.75, 6.75, -0.6), 1.55, 0.95, 1.5, 2);

  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  const phaseOffset = rand() * Math.PI * 2;
  group.userData = {
    kind: 'ancient_banyan',
    canopyGroup,
    update: (elapsedTime: number, windStrength = 1): void => {
      canopyGroup.rotation.z = Math.sin(elapsedTime * 1.05 + phaseOffset) * 0.014 * windStrength;
      canopyGroup.rotation.x = Math.cos(elapsedTime * 0.85 + phaseOffset) * 0.01 * windStrength;
    },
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
// 2. CÂY CẢNH QUAN CAO — 4 KIỂU DÁNG KHÁC NHAU (OVAL / TIERED / TWIN_FORK / CYPRESS)
// ============================================================================

const VARIANTS_CYCLE: Exclude<ParkTreeVariant, 'auto'>[] = [
  'oval',
  'tiered',
  'twin_fork',
];

export function createTallParkTree(options: ParkTreeOptions = {}): CemeteryTreeGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    seed = 1,
    castShadow = true,
    sharedPool,
    variant = 'auto',
  } = options;

  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createTreeAssetPool();
  const rand = createSeededRandom(seed + 97);
  const localGeos: THREE.BufferGeometry[] = [];

  const resolvedVariant: Exclude<ParkTreeVariant, 'auto'> =
    variant === 'auto'
      ? VARIANTS_CYCLE[Math.abs(Math.floor(seed)) % VARIANTS_CYCLE.length]
      : variant;

  const group = new THREE.Group() as CemeteryTreeGroup;
  group.name = `TallParkTree_${resolvedVariant}_${seed}`;

  const barkMat = pool.materials.barkMid;
  const leafPalette = [
    pool.materials.parkLeafDark,
    pool.materials.parkLeafMid,
    pool.materials.parkLeafLight,
  ];

  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'CanopyGroup';
  group.add(canopyGroup);

  const addLeafBlob = (
    center: THREE.Vector3,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material
  ): void => {
    const blob = new THREE.Mesh(pool.geometries.unitCanopy, mat);
    blob.position.copy(center);
    blob.scale.set(sx, sy, sz);
    blob.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    if (castShadow) {
      blob.castShadow = true;
      blob.receiveShadow = true;
    }
    canopyGroup.add(blob);
  };

  if (resolvedVariant === 'tiered') {
    // -----------------------------------------------------------------------
    // KIỂU 2: BÀNG ĐÀI LOAN — THÂN THẲNG TÁN XẾP 3 TẦNG NGANG DẸT
    // -----------------------------------------------------------------------
    const topH = 6.2 + rand() * 0.6;
    group.add(
      createBranchSegment(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, topH, 0),
        0.3,
        0.1,
        6,
        barkMat,
        localGeos,
        castShadow
      )
    );
    addBaseRoots(group, 5, 0.65, 0.42, 0.1, barkMat, rand, localGeos, castShadow);

    const tiers = [
      { y: 2.9, r: 1.85, h: 0.46, count: 5 },
      { y: 4.35, r: 1.45, h: 0.42, count: 4 },
      { y: 5.55, r: 0.98, h: 0.38, count: 3 },
    ];

    tiers.forEach((tier, tIdx) => {
      for (let i = 0; i < tier.count; i++) {
        const a = (i / tier.count) * Math.PI * 2 + tIdx * 0.65 + rand() * 0.25;
        const bEnd = new THREE.Vector3(
          Math.cos(a) * (tier.r * 0.62),
          tier.y + 0.12,
          Math.sin(a) * (tier.r * 0.62)
        );
        group.add(
          createBranchSegment(
            new THREE.Vector3(0, tier.y - 0.22, 0),
            bEnd,
            0.08,
            0.04,
            4,
            barkMat,
            localGeos,
            castShadow
          )
        );
        addLeafBlob(
          bEnd.clone().add(new THREE.Vector3(0, 0.18, 0)),
          tier.r * 0.56,
          tier.h,
          tier.r * 0.56,
          leafPalette[(i + tIdx) % leafPalette.length]
        );
      }
      addLeafBlob(
        new THREE.Vector3(0, tier.y + 0.24, 0),
        tier.r * 0.52,
        tier.h * 0.95,
        tier.r * 0.52,
        leafPalette[tIdx % leafPalette.length]
      );
    });
    addLeafBlob(new THREE.Vector3(0, topH + 0.25, 0), 0.72, 0.44, 0.72, leafPalette[2]);
  } else if (resolvedVariant === 'twin_fork') {
    // -----------------------------------------------------------------------
    // KIỂU 3: THÂN CHẠC ĐÔI CHỮ Y — 2 NHÁNH LỚN LỆCH CHIỀU CAO TỰ NHIÊN
    // -----------------------------------------------------------------------
    const forkPos = new THREE.Vector3(0, 1.95 + rand() * 0.35, 0);
    group.add(
      createBranchSegment(
        new THREE.Vector3(0, 0, 0),
        forkPos,
        0.36,
        0.26,
        6,
        barkMat,
        localGeos,
        castShadow
      )
    );
    addBaseRoots(group, 5, 0.76, 0.48, 0.12, barkMat, rand, localGeos, castShadow);

    const baseAngle = rand() * Math.PI * 2;
    const forks = [
      { angle: baseAngle, dist: 1.15, h: 4.85 + rand() * 0.45, scale: 1.05 },
      { angle: baseAngle + Math.PI + (rand() - 0.5) * 0.5, dist: 1.0, h: 3.95 + rand() * 0.35, scale: 0.88 },
    ];

    forks.forEach((f, idx) => {
      const fStart = forkPos.clone().add(new THREE.Vector3(0, -0.1, 0));
      const fEnd = new THREE.Vector3(Math.cos(f.angle) * f.dist, f.h, Math.sin(f.angle) * f.dist);
      group.add(createBranchSegment(fStart, fEnd, 0.22, 0.11, 5, barkMat, localGeos, castShadow));

      // 3 cụm tán bao quanh mỗi ngọn chạc
      addLeafBlob(
        fEnd.clone().add(new THREE.Vector3(0, 0.45, 0)),
        1.15 * f.scale,
        0.92 * f.scale,
        1.1 * f.scale,
        leafPalette[idx % leafPalette.length]
      );
      for (let j = 0; j < 3; j++) {
        const sa = f.angle + (j - 1) * 1.15;
        const pos = fEnd
          .clone()
          .add(new THREE.Vector3(Math.cos(sa) * 0.78 * f.scale, -0.12 + j * 0.14, Math.sin(sa) * 0.78 * f.scale));
        addLeafBlob(
          pos,
          0.84 * f.scale,
          0.72 * f.scale,
          0.82 * f.scale,
          leafPalette[(idx + j + 1) % leafPalette.length]
        );
      }
    });
  } else {
    // -----------------------------------------------------------------------
    // KIỂU 1: TÁN TRÒN LỆCH TỰ NHIÊN (LÁ RỘNG CÔNG VIÊN, LỘ CÀNH RÕ HƠN)
    // -----------------------------------------------------------------------
    const leanX = (rand() - 0.5) * 0.42;
    const leanZ = (rand() - 0.5) * 0.42;
    const p1 = new THREE.Vector3(leanX * 0.4, 2.5, leanZ * 0.4);
    const p2 = new THREE.Vector3(leanX, 4.7, leanZ);

    group.add(createBranchSegment(new THREE.Vector3(0, 0, 0), p1, 0.34, 0.24, 6, barkMat, localGeos, castShadow));
    group.add(
      createBranchSegment(
        p1.clone().add(new THREE.Vector3(0, -0.1, 0)),
        p2,
        0.24,
        0.13,
        6,
        barkMat,
        localGeos,
        castShadow
      )
    );
    addBaseRoots(group, 5, 0.72, 0.45, 0.11, barkMat, rand, localGeos, castShadow);

    const branchCount = 4 + Math.floor(rand() * 2);
    for (let i = 0; i < branchCount; i++) {
      const a = (i / branchCount) * Math.PI * 2 + rand() * 0.5;
      const dist = 1.15 + rand() * 0.45;
      const hStart = 2.7 + (i / branchCount) * 1.4;
      const hEnd = hStart + 1.0 + rand() * 0.55;
      const bStart = new THREE.Vector3(leanX * 0.5, hStart, leanZ * 0.5);
      const bEnd = new THREE.Vector3(leanX + Math.cos(a) * dist, hEnd, leanZ + Math.sin(a) * dist);

      group.add(createBranchSegment(bStart, bEnd, 0.11, 0.055, 5, barkMat, localGeos, castShadow));
      const r = 0.85 + rand() * 0.25;
      addLeafBlob(
        bEnd.clone().add(new THREE.Vector3(0, 0.22, 0)),
        r * 1.12,
        r * 0.84,
        r * 1.08,
        leafPalette[i % leafPalette.length]
      );
    }
    addLeafBlob(new THREE.Vector3(leanX, 5.95, leanZ), 1.15, 0.96, 1.1, leafPalette[1]);
  }

  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  const phaseOffset = rand() * Math.PI * 2;
  group.userData = {
    kind: 'tall_park',
    variant: resolvedVariant,
    canopyGroup,
    update: (elapsedTime: number, windStrength = 1): void => {
      canopyGroup.rotation.z = Math.sin(elapsedTime * 1.5 + phaseOffset) * 0.02 * windStrength;
      canopyGroup.rotation.x = Math.cos(elapsedTime * 1.15 + phaseOffset) * 0.014 * windStrength;
    },
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}