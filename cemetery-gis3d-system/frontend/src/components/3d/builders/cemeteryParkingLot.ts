import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export type VehicleVariant = 'sedan' | 'suv' | 'hatchback' | 'minivan';

export interface SampleVehicleOptions {
  /** Kiểu xe mẫu (mặc định: 'sedan') */
  variant?: VehicleVariant;
  /** Màu sơn thân xe dạng hex (mặc định chọn từ bảng màu nhã nhặn của dự án) */
  bodyColor?: number;
  /** Tọa độ cục bộ [x, y, z] */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y (radian) */
  rotationY?: number;
  /** Bật đổ bóng (mặc định: true) */
  castShadow?: boolean;
  /** Pool tài nguyên dùng chung */
  sharedPool?: ParkingAssetPool;
}

export interface RectangularParkingLotOptions {
  /** Chiều rộng bãi xe theo trục X (mặc định: 24) */
  width?: number;
  /** Chiều sâu bãi xe theo trục Z (mặc định: 20) */
  depth?: number;
  /** Vị trí tâm bãi xe [x, y, z] (mặc định: [0, 0, 0]) */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y (radian, mặt cửa vào mặc định hướng +Z local) */
  rotationY?: number;
  /** Có dựng dải phân cách bồn hoa & cột đèn giữa bãi không (mặc định: tự bật nếu width >= 20) */
  includeCenterMedian?: boolean;
  /** Có dựng 4 bồn hoa đá ở các góc không (mặc định: true) */
  includeCornerPlanters?: boolean;
  /** Có gắn biển chữ P và trụ tiêu LED ở lối vào không (mặc định: true) */
  includeSignAndBollards?: boolean;
  /** Không tự thêm đường dẫn nhô cao ngoài ranh bãi xe (mặc định: false) */
  includePathway?: boolean;
  /** Tỷ lệ ô có xe đỗ sẵn từ 0..1 (mặc định: 0.55) */
  occupancyRatio?: number;
  /** Chỉ định cứng số lượng xe mẫu (nếu truyền sẽ ưu tiên hơn occupancyRatio) */
  vehicleCount?: number;
  /** Seed cố định để sinh bố cục xe & hoa nhất quán (mặc định: 1) */
  seed?: number;
  /** Cao độ mặt sân trên (mặc định: 0.10m để không z-fighting với đường 0.118m+) */
  padTopY?: number;
  /** Bật đổ bóng (mặc định: true) */
  castShadow?: boolean;
  /** Pool tài nguyên dùng chung */
  sharedPool?: ParkingAssetPool;
}

export interface ParkingLotUserData {
  dispose: () => void;
  stallCount: number;
  parkedCount: number;
  entryLocalPoint: THREE.Vector3;
  setNightMode: (isNight: boolean) => void;
}

export type CemeteryParkingLotGroup = THREE.Group & {
  userData: ParkingLotUserData;
};

export interface ParkingAssetPool {
  materials: {
    asphalt: THREE.MeshStandardMaterial;
    asphaltEdge: THREE.MeshStandardMaterial;
    stone: THREE.MeshStandardMaterial;
    stoneTrim: THREE.MeshStandardMaterial;
    curbStone: THREE.MeshStandardMaterial;
    iron: THREE.MeshStandardMaterial;
    bronze: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    ledWarm: THREE.MeshStandardMaterial;
    whitePaint: THREE.MeshBasicMaterial;
    soil: THREE.MeshStandardMaterial;
    bushDark: THREE.MeshStandardMaterial;
    bushMid: THREE.MeshStandardMaterial;
    bushLight: THREE.MeshStandardMaterial;
    flowerGold: THREE.MeshStandardMaterial;
    flowerCream: THREE.MeshStandardMaterial;
    signFace: THREE.MeshStandardMaterial;
    carGlass: THREE.MeshStandardMaterial;
    carTire: THREE.MeshStandardMaterial;
    carRim: THREE.MeshStandardMaterial;
    carHeadlight: THREE.MeshStandardMaterial;
    carTaillight: THREE.MeshStandardMaterial;
    carBodies: THREE.MeshStandardMaterial[];
  };
  geometries: {
    wheelStop: THREE.BoxGeometry;
    stallLine: THREE.BoxGeometry;
    unitBush: THREE.IcosahedronGeometry;
    flowerHead: THREE.DodecahedronGeometry;
    carWheel: THREE.CylinderGeometry;
    carHub: THREE.CylinderGeometry;
    lampPole: THREE.CylinderGeometry;
    lampArm: THREE.BoxGeometry;
    lampHead: THREE.BoxGeometry;
    lampLens: THREE.BoxGeometry;
    bollardBase: THREE.BoxGeometry;
    bollardBody: THREE.BoxGeometry;
    bollardLed: THREE.BoxGeometry;
    bollardCap: THREE.BoxGeometry;
  };
  textures: {
    parkingSign: THREE.CanvasTexture;
    asphaltMap: THREE.CanvasTexture;
  };
  dispose: () => void;
}

// ============================================================================
// CONSTANTS & DETERMINISTIC PRNG
// ============================================================================

const CAR_PALETTE: readonly number[] = [
  0xd9dde2, // Bạc sáng
  0x253b6e, // Xanh navy trầm
  0x3d434d, // Xám than SUV
  0x227a6c, // Xanh cổ vịt
  0x7c2d36, // Đỏ đô trầm
  0xeceef2, // Trắng ngọc trai
];

function createSeededRandom(seed: number): () => number {
  let state = Math.floor(seed * 2654435761) >>> 0;
  if (state === 0) state = 2026;
  return (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createParkingSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#243447';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#d9d6ce';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 228, 228);

    ctx.strokeStyle = '#f0be59';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 200, 200);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 156px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 128, 136);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#353941';
    ctx.fillRect(0, 0, size, size);
    const rand = createSeededRandom(91);
    for (let i = 0; i < 3800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 1 + rand() * 1.8;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(15,20,28,0.16)';
      ctx.fillRect(x, y, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SHARED ASSET POOL
// ============================================================================

export function createParkingAssetPool(): ParkingAssetPool {
  const parkingSign = createParkingSignTexture();
  const asphaltMap = createAsphaltTexture();

  const carWheel = new THREE.CylinderGeometry(0.31, 0.31, 0.24, 10);
  carWheel.rotateZ(Math.PI / 2);

  const carHub = new THREE.CylinderGeometry(0.16, 0.16, 0.255, 8);
  carHub.rotateZ(Math.PI / 2);

  const materials: ParkingAssetPool['materials'] = {
    asphalt: new THREE.MeshStandardMaterial({
      map: asphaltMap,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
    asphaltEdge: new THREE.MeshStandardMaterial({
      color: 0x454a54,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    }),
    stone: new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    }),
    stoneTrim: new THREE.MeshStandardMaterial({
      color: 0xb7b3aa,
      roughness: 0.82,
      metalness: 0.05,
      flatShading: true,
    }),
    curbStone: new THREE.MeshStandardMaterial({
      color: 0xd0cdc6,
      roughness: 0.85,
      metalness: 0.04,
      flatShading: true,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x3a2f2a,
      roughness: 0.52,
      metalness: 0.62,
      flatShading: true,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0xb8733c,
      roughness: 0.42,
      metalness: 0.72,
      flatShading: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xf0be59,
      emissive: 0x3d2805,
      emissiveIntensity: 0.22,
      roughness: 0.34,
      metalness: 0.78,
      flatShading: true,
    }),
    ledWarm: new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffb338,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.05,
    }),
    whitePaint: new THREE.MeshBasicMaterial({
      color: 0xe8ecf0,
    }),
    soil: new THREE.MeshStandardMaterial({
      color: 0x4b3424,
      roughness: 0.96,
      flatShading: true,
    }),
    bushDark: new THREE.MeshStandardMaterial({
      color: 0x346936,
      roughness: 0.88,
      flatShading: true,
    }),
    bushMid: new THREE.MeshStandardMaterial({
      color: 0x4e8942,
      roughness: 0.86,
      flatShading: true,
    }),
    bushLight: new THREE.MeshStandardMaterial({
      color: 0x6c9f4d,
      roughness: 0.84,
      flatShading: true,
    }),
    flowerGold: new THREE.MeshStandardMaterial({
      color: 0xf4bc33,
      emissive: 0x3a2604,
      emissiveIntensity: 0.16,
      roughness: 0.65,
      flatShading: true,
    }),
    flowerCream: new THREE.MeshStandardMaterial({
      color: 0xf6f0dc,
      roughness: 0.72,
      flatShading: true,
    }),
    signFace: new THREE.MeshStandardMaterial({
      map: parkingSign,
      roughness: 0.42,
      metalness: 0.15,
    }),
    carGlass: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.22,
      metalness: 0.65,
      flatShading: true,
    }),
    carTire: new THREE.MeshStandardMaterial({
      color: 0x22252b,
      roughness: 0.92,
      flatShading: true,
    }),
    carRim: new THREE.MeshStandardMaterial({
      color: 0xbec0c2,
      roughness: 0.45,
      metalness: 0.55,
      flatShading: true,
    }),
    carHeadlight: new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27d,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }),
    carTaillight: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
    carBodies: CAR_PALETTE.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.44,
          metalness: 0.28,
          flatShading: true,
        })
    ),
  };

  const geometries: ParkingAssetPool['geometries'] = {
    wheelStop: new THREE.BoxGeometry(0.18, 0.12, 1.72),
    stallLine: new THREE.BoxGeometry(4.4, 0.016, 0.11),
    unitBush: new THREE.IcosahedronGeometry(0.46, 0),
    flowerHead: new THREE.DodecahedronGeometry(0.085, 0),
    carWheel,
    carHub,
    lampPole: new THREE.CylinderGeometry(0.075, 0.1, 4.1, 8),
    lampArm: new THREE.BoxGeometry(1.5, 0.09, 0.12),
    lampHead: new THREE.BoxGeometry(0.54, 0.1, 0.24),
    lampLens: new THREE.BoxGeometry(0.44, 0.05, 0.18),
    bollardBase: new THREE.BoxGeometry(0.56, 0.18, 0.56),
    bollardBody: new THREE.BoxGeometry(0.4, 0.68, 0.4),
    bollardLed: new THREE.BoxGeometry(0.42, 0.12, 0.42),
    bollardCap: new THREE.BoxGeometry(0.46, 0.1, 0.46),
  };

  return {
    materials,
    geometries,
    textures: { parkingSign, asphaltMap },
    dispose: (): void => {
      Object.values(geometries).forEach((g) => g.dispose());
      parkingSign.dispose();
      asphaltMap.dispose();
      materials.carBodies.forEach((m) => m.dispose());
      Object.entries(materials).forEach(([key, mat]) => {
        if (key !== 'carBodies') {
          (mat as THREE.Material).dispose();
        }
      });
    },
  };
}

// ============================================================================
// PROCEDURAL SAMPLE VEHICLES (STYLIZED LOW-POLY)
// ============================================================================

export function createSampleVehicle3D(options: SampleVehicleOptions = {}): THREE.Group {
  const {
    variant = 'sedan',
    bodyColor,
    position = [0, 0, 0],
    rotationY = 0,
    castShadow = true,
    sharedPool,
  } = options;

  const pool = sharedPool ?? createParkingAssetPool();
  const ownsPool = !sharedPool;
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const car = new THREE.Group();
  car.name = `SampleVehicle_${variant}`;
  car.position.set(position[0], position[1], position[2]);
  car.rotation.y = rotationY;

  let bodyMat: THREE.MeshStandardMaterial;
  if (typeof bodyColor === 'number') {
    bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.44,
      metalness: 0.28,
      flatShading: true,
    });
    localMats.push(bodyMat);
  } else {
    const idx = variant === 'sedan' ? 0 : variant === 'suv' ? 2 : variant === 'hatchback' ? 3 : 5;
    bodyMat = pool.materials.carBodies[idx % pool.materials.carBodies.length];
  }

  const specs: Record<
    VehicleVariant,
    {
      len: number;
      wid: number;
      chassisH: number;
      cabinLen: number;
      cabinWid: number;
      cabinH: number;
      cabinZ: number;
      wheelZ: number;
    }
  > = {
    sedan: { len: 4.18, wid: 1.76, chassisH: 0.56, cabinLen: 2.02, cabinWid: 1.54, cabinH: 0.54, cabinZ: -0.14, wheelZ: 1.24 },
    suv: { len: 4.3, wid: 1.86, chassisH: 0.66, cabinLen: 2.65, cabinWid: 1.66, cabinH: 0.64, cabinZ: -0.32, wheelZ: 1.3 },
    hatchback: { len: 3.72, wid: 1.72, chassisH: 0.56, cabinLen: 2.15, cabinWid: 1.52, cabinH: 0.56, cabinZ: -0.26, wheelZ: 1.12 },
    minivan: { len: 4.46, wid: 1.84, chassisH: 0.64, cabinLen: 3.05, cabinWid: 1.68, cabinH: 0.72, cabinZ: -0.18, wheelZ: 1.38 },
  };
  const s = specs[variant];

  const addBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    shadow = castShadow
  ): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d);
    localGeos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  };

  // Gầm tối & cản trước/sau
  addBox(s.wid - 0.08, 0.16, s.len + 0.06, pool.materials.asphaltEdge, 0, 0.28, 0, false);

  // Thân xe chính
  const chassisY = 0.32 + s.chassisH / 2;
  addBox(s.wid, s.chassisH, s.len, bodyMat, 0, chassisY, 0);

  // Khoang kính cabin + nóc xe vát nhẹ
  const cabinBaseY = 0.32 + s.chassisH;
  addBox(s.cabinWid, s.cabinH, s.cabinLen, pool.materials.carGlass, 0, cabinBaseY + s.cabinH / 2 - 0.03, s.cabinZ);
  addBox(s.cabinWid - 0.06, 0.09, s.cabinLen - 0.14, bodyMat, 0, cabinBaseY + s.cabinH - 0.02, s.cabinZ);

  // 2 trụ cột A/C sơn màu thân cho đường nét sắc sảo
  addBox(s.cabinWid + 0.03, s.cabinH * 0.9, 0.14, bodyMat, 0, cabinBaseY + s.cabinH * 0.44, s.cabinZ + s.cabinLen / 2 - 0.08, false);
  addBox(s.cabinWid + 0.03, s.cabinH * 0.9, 0.16, bodyMat, 0, cabinBaseY + s.cabinH * 0.44, s.cabinZ - s.cabinLen / 2 + 0.08, false);

  // Gương chiếu hậu hai bên
  [-1, 1].forEach((side) => {
    addBox(0.16, 0.1, 0.18, bodyMat, side * (s.wid / 2 + 0.06), cabinBaseY + 0.04, s.cabinZ + s.cabinLen / 2 - 0.18, false);
  });

  // Đèn pha phía trước (+Z) & đèn hậu phía sau (-Z)
  const lightY = chassisY + 0.04;
  [-1, 1].forEach((side) => {
    addBox(0.32, 0.14, 0.06, pool.materials.carHeadlight, side * (s.wid * 0.32), lightY, s.len / 2 + 0.01, false);
    addBox(0.34, 0.14, 0.06, pool.materials.carTaillight, side * (s.wid * 0.32), lightY + 0.02, -s.len / 2 - 0.01, false);
  });

  // Lưới tản nhiệt trước
  addBox(s.wid * 0.44, 0.18, 0.06, pool.materials.iron, 0, chassisY - 0.06, s.len / 2 + 0.01, false);

  // 4 bánh xe kèm mâm sáng
  const wheelCoords: [number, number][] = [
    [-s.wid / 2 + 0.02, s.wheelZ],
    [s.wid / 2 - 0.02, s.wheelZ],
    [-s.wid / 2 + 0.02, -s.wheelZ],
    [s.wid / 2 - 0.02, -s.wheelZ],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(pool.geometries.carWheel, pool.materials.carTire);
    tire.position.set(wx, 0.31, wz);
    tire.castShadow = castShadow;
    const hub = new THREE.Mesh(pool.geometries.carHub, pool.materials.carRim);
    hub.position.set(wx, 0.31, wz);
    car.add(tire, hub);
  });

  car.userData = {
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      if (ownsPool) pool.dispose();
    },
  };

  return car;
}

// ============================================================================
// HELPER BUILDERS: PLANTERS, LAMPS, BOLLARDS, ARROWS
// ============================================================================

function addPlanterBox(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  rand: () => number,
  castShadow: boolean
): void {
  const h = 0.28;
  const curbGeo = new THREE.BoxGeometry(w, h, d);
  const rimGeo = new THREE.BoxGeometry(w + 0.08, 0.07, d + 0.08);
  const soilGeo = new THREE.BoxGeometry(Math.max(0.2, w - 0.28), 0.1, Math.max(0.2, d - 0.28));
  localGeos.push(curbGeo, rimGeo, soilGeo);

  const curb = new THREE.Mesh(curbGeo, pool.materials.curbStone);
  curb.position.set(x, y + h / 2, z);
  curb.castShadow = castShadow;
  curb.receiveShadow = true;

  const rim = new THREE.Mesh(rimGeo, pool.materials.stone);
  rim.position.set(x, y + h + 0.02, z);
  rim.receiveShadow = true;

  const soil = new THREE.Mesh(soilGeo, pool.materials.soil);
  soil.position.set(x, y + h - 0.03, z);
  soil.receiveShadow = true;
  parent.add(curb, rim, soil);

  // Bụi cây xanh đa giác + hoa cúc vàng & hoa kem đồng bộ bảng màu
  const bushMats = [pool.materials.bushDark, pool.materials.bushMid, pool.materials.bushLight];
  const longAlongX = w >= d;
  const span = (longAlongX ? w : d) - 0.85;
  const count = Math.max(1, Math.floor(span / 1.15) + 1);

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const bx = x + (longAlongX ? t * span : (rand() - 0.5) * 0.14);
    const bz = z + (longAlongX ? (rand() - 0.5) * 0.14 : t * span);
    const sc = 0.72 + rand() * 0.42;

    const bush = new THREE.Mesh(pool.geometries.unitBush, bushMats[i % bushMats.length]);
    bush.position.set(bx, y + h + 0.24 * sc, bz);
    bush.scale.set(sc * 1.05, sc * 0.88, sc * 1.05);
    bush.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
    bush.castShadow = castShadow;
    bush.receiveShadow = true;
    parent.add(bush);

    // Điểm xuyết 3 bông hoa nhỏ quanh chân mỗi bụi
    for (let f = 0; f < 3; f++) {
      const ang = rand() * Math.PI * 2;
      const r = 0.24 + rand() * 0.2;
      const flower = new THREE.Mesh(
        pool.geometries.flowerHead,
        (i + f) % 2 === 0 ? pool.materials.flowerGold : pool.materials.flowerCream
      );
      flower.position.set(
        bx + Math.cos(ang) * Math.min(r, (w - 0.4) * 0.4),
        y + h + 0.07,
        bz + Math.sin(ang) * Math.min(r, (d - 0.4) * 0.4)
      );
      parent.add(flower);
    }
  }
}

function addDoubleLampOnPedestal(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  castShadow: boolean,
  rotate90 = false
): void {
  const lampGroup = new THREE.Group();
  lampGroup.position.set(x, y, z);
  if (rotate90) lampGroup.rotation.y = Math.PI / 2;

  // Bệ trụ đá vuông 2 bậc nâng đèn (quy chuẩn không đặt đèn bệt sát đất)
  const pedBaseGeo = new THREE.BoxGeometry(0.92, 0.22, 0.92);
  const pedShaftGeo = new THREE.BoxGeometry(0.68, 0.78, 0.68);
  const pedCapGeo = new THREE.BoxGeometry(0.84, 0.14, 0.84);
  localGeos.push(pedBaseGeo, pedShaftGeo, pedCapGeo);

  const pedBase = new THREE.Mesh(pedBaseGeo, pool.materials.stoneTrim);
  pedBase.position.y = 0.11;
  pedBase.castShadow = castShadow;
  pedBase.receiveShadow = true;

  const pedShaft = new THREE.Mesh(pedShaftGeo, pool.materials.stone);
  pedShaft.position.y = 0.22 + 0.39;
  pedShaft.castShadow = castShadow;
  pedShaft.receiveShadow = true;

  const pedCap = new THREE.Mesh(pedCapGeo, pool.materials.stoneTrim);
  pedCap.position.y = 1.07;
  pedCap.castShadow = castShadow;
  pedCap.receiveShadow = true;

  const pole = new THREE.Mesh(pool.geometries.lampPole, pool.materials.iron);
  pole.position.y = 1.14 + 2.05;
  pole.castShadow = castShadow;

  const arm = new THREE.Mesh(pool.geometries.lampArm, pool.materials.iron);
  arm.position.y = 5.18;
  arm.castShadow = castShadow;

  [-0.64, 0.64].forEach((hx) => {
    const head = new THREE.Mesh(pool.geometries.lampHead, pool.materials.iron);
    head.position.set(hx, 5.2, 0);
    const lens = new THREE.Mesh(pool.geometries.lampLens, pool.materials.ledWarm);
    lens.position.set(hx, 5.14, 0);
    lampGroup.add(head, lens);
  });

  lampGroup.add(pedBase, pedShaft, pedCap, pole, arm);
  parent.add(lampGroup);
}

function addEntryBollard(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  pool: ParkingAssetPool,
  castShadow: boolean
): void {
  const bBase = new THREE.Mesh(pool.geometries.bollardBase, pool.materials.stoneTrim);
  bBase.position.set(x, y + 0.09, z);
  bBase.castShadow = castShadow;
  bBase.receiveShadow = true;

  const bBody = new THREE.Mesh(pool.geometries.bollardBody, pool.materials.stone);
  bBody.position.set(x, y + 0.18 + 0.34, z);
  bBody.castShadow = castShadow;
  bBody.receiveShadow = true;

  const bLed = new THREE.Mesh(pool.geometries.bollardLed, pool.materials.ledWarm);
  bLed.position.set(x, y + 0.72, z);

  const bCap = new THREE.Mesh(pool.geometries.bollardCap, pool.materials.stoneTrim);
  bCap.position.set(x, y + 0.89, z);
  bCap.castShadow = castShadow;

  parent.add(bBase, bBody, bLed, bCap);
}

function addLaneArrow(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  dirZ: 1 | -1,
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[]
): void {
  const stemGeo = new THREE.BoxGeometry(0.18, 0.016, 1.05);
  const headShape = new THREE.Shape();
  headShape.moveTo(0, 0.42);
  headShape.lineTo(-0.34, -0.18);
  headShape.lineTo(0.34, -0.18);
  headShape.closePath();
  const headGeo = new THREE.ExtrudeGeometry(headShape, { depth: 0.016, bevelEnabled: false });
  headGeo.rotateX(-Math.PI / 2);
  localGeos.push(stemGeo, headGeo);

  const arrow = new THREE.Group();
  arrow.position.set(x, y, z);
  if (dirZ === 1) arrow.rotation.y = Math.PI;

  const stem = new THREE.Mesh(stemGeo, pool.materials.whitePaint);
  stem.position.set(0, 0.008, 0.25);

  const head = new THREE.Mesh(headGeo, pool.materials.whitePaint);
  head.position.set(0, 0, -0.45);

  arrow.add(stem, head);
  parent.add(arrow);
}

// ============================================================================
// MAIN EXPORT: RECTANGULAR PARKING LOT
// ============================================================================

export function createRectangularParkingLot(
  options: RectangularParkingLotOptions = {}
): CemeteryParkingLotGroup {
  const {
    width = 24,
    depth = 20,
    position = [0, 0, 0],
    rotationY = 0,
    includeCenterMedian,
    includeCornerPlanters = true,
    includeSignAndBollards = true,
    includePathway = false,
    occupancyRatio = 0.55,
    vehicleCount,
    seed = 1,
    padTopY = 0.1,
    castShadow = true,
    sharedPool,
  } = options;

  const pool = sharedPool ?? createParkingAssetPool();
  const ownsPool = !sharedPool;
  const localGeos: THREE.BufferGeometry[] = [];
  const vehicleDisposers: Array<() => void> = [];
  const rand = createSeededRandom(seed);

  const group = new THREE.Group() as CemeteryParkingLotGroup;
  group.name = 'CemeteryRectangularParkingLot';
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  const halfW = width / 2;
  const halfD = depth / 2;
  const curbW = 0.52;
  const curbH = 0.22;
  const padThickness = 0.12;
  const surfaceY = padTopY;

  const useMedian = includeCenterMedian ?? width >= 20;
  const stallDepth = 4.6;
  const stallWidth = 2.65;
  const medianW = useMedian ? 1.55 : 0;
  const innerW = width - curbW * 2;
  const laneW = useMedian
    ? Math.max(3.6, (innerW - stallDepth * 2 - medianW) / 2)
    : Math.max(4.4, innerW - stallDepth * 2);

  // 1. Mặt sân nhựa hình chữ nhật gọn gàng + viền bo đá xung quanh
  const padGeo = new THREE.BoxGeometry(width - 0.1, padThickness, depth - 0.1);
  localGeos.push(padGeo);
  const pad = new THREE.Mesh(padGeo, pool.materials.asphalt);
  pad.position.set(0, padTopY - padThickness / 2, 0);
  pad.receiveShadow = true;
  group.add(pad);

  // Tùy chọn nối đường ngắn trước cổng bãi (mặc định tắt để không đè đường sẵn có)
  if (includePathway) {
    const apronGeo = new THREE.BoxGeometry(laneW * (useMedian ? 2 : 1) + medianW, padThickness - 0.01, 2.0);
    localGeos.push(apronGeo);
    const apron = new THREE.Mesh(apronGeo, pool.materials.asphalt);
    apron.position.set(0, padTopY - padThickness / 2 - 0.005, halfD + 1.0);
    apron.receiveShadow = true;
    group.add(apron);
  }

  // 2. Hệ bó vỉa đá sáng 4 mặt (chừa lối ra vào phía +Z)
  const addCurb = (w: number, d: number, x: number, z: number): void => {
    const g = new THREE.BoxGeometry(w, curbH, d);
    const capG = new THREE.BoxGeometry(w + 0.04, 0.05, d + 0.04);
    localGeos.push(g, capG);
    const m = new THREE.Mesh(g, pool.materials.curbStone);
    m.position.set(x, surfaceY + curbH / 2, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    const cap = new THREE.Mesh(capG, pool.materials.stone);
    cap.position.set(x, surfaceY + curbH + 0.02, z);
    cap.receiveShadow = true;
    group.add(m, cap);
  };

  // Bó vỉa sau (-Z), trái (-X), phải (+X)
  addCurb(width, curbW, 0, -halfD + curbW / 2);
  addCurb(curbW, depth, -halfW + curbW / 2, 0);
  addCurb(curbW, depth, halfW - curbW / 2, 0);

  // Bó vỉa trước (+Z) tách đôi tạo cửa ra vào rộng thoáng
  const entryHalfGap = useMedian ? Math.min(halfW - stallDepth - 0.4, medianW / 2 + laneW - 0.25) : Math.min(laneW / 2 + 0.4, halfW - 3.6);
  const frontWingW = Math.max(1.2, halfW - entryHalfGap);
  addCurb(frontWingW, curbW, -halfW + frontWingW / 2, halfD - curbW / 2);
  addCurb(frontWingW, curbW, halfW - frontWingW / 2, halfD - curbW / 2);

  // 3. Bồn hoa đá 4 góc (chừa khoảng thoáng cho xe vào bãi & quay đầu)
  const planterD = includeCornerPlanters ? 2.15 : 0;
  const planterW = Math.min(stallDepth - 0.25, Math.max(2.6, frontWingW - curbW - 0.2));
  if (includeCornerPlanters) {
    const px = halfW - curbW - planterW / 2 - 0.08;
    const frontPz = halfD - curbW - planterD / 2 - 0.08;
    const backPz = -halfD + curbW + planterD / 2 + 0.08;
    addPlanterBox(group, -px, surfaceY, frontPz, planterW, planterD, pool, localGeos, rand, castShadow);
    addPlanterBox(group, px, surfaceY, frontPz, planterW, planterD, pool, localGeos, rand, castShadow);
    addPlanterBox(group, -px, surfaceY, backPz, planterW, planterD, pool, localGeos, rand, castShadow);
    addPlanterBox(group, px, surfaceY, backPz, planterW, planterD, pool, localGeos, rand, castShadow);
  }

  // 4. Dải phân cách bồn hoa giữa bãi & cột đèn đôi trên bệ đá vuông
  const backTurnAisle = useMedian ? 4.0 : 2.2;
  const medianStartZ = halfD - 3.1;
  const medianEndZ = -halfD + curbW + backTurnAisle;
  const medianLen = Math.max(3.6, medianStartZ - medianEndZ);
  const medianCenterZ = (medianStartZ + medianEndZ) / 2;

  if (useMedian) {
    addPlanterBox(
      group,
      0,
      surfaceY,
      medianCenterZ,
      medianW,
      medianLen,
      pool,
      localGeos,
      rand,
      castShadow
    );

    // 2 cột đèn đôi đặt trên trụ đá vuông tại 2 đầu dải phân cách
    const lampOffset = Math.max(1.4, medianLen / 2 - 1.0);
    addDoubleLampOnPedestal(group, 0, surfaceY, medianCenterZ - lampOffset, pool, localGeos, castShadow);
    addDoubleLampOnPedestal(group, 0, surfaceY, medianCenterZ + lampOffset, pool, localGeos, castShadow);
  } else {
    // Bãi nhỏ không dải phân cách: đặt 2 cột đèn trụ đá sát 2 mép hông
    addDoubleLampOnPedestal(group, -halfW + curbW + 0.55, surfaceY, 0, pool, localGeos, castShadow, true);
    addDoubleLampOnPedestal(group, halfW - curbW - 0.55, surfaceY, 0, pool, localGeos, castShadow, true);
  }

  // 5. Biển chữ "P" trên bệ đá + 2 trụ tiêu đá có vòng LED ấm hai bên lối vào
  if (includeSignAndBollards) {
    const bollardZ = halfD - curbW / 2;
    addEntryBollard(group, -entryHalfGap - 0.15, surfaceY, bollardZ, pool, castShadow);
    addEntryBollard(group, entryHalfGap + 0.15, surfaceY, bollardZ, pool, castShadow);

    // Biển báo P đặt cạnh trụ tiêu bên trái lối vào
    const signX = -entryHalfGap - 1.05;
    const signZ = bollardZ - 0.15;
    const pedG = new THREE.BoxGeometry(0.56, 0.52, 0.56);
    const poleG = new THREE.CylinderGeometry(0.055, 0.065, 2.05, 8);
    const boardG = new THREE.BoxGeometry(0.88, 0.88, 0.09);
    const frameG = new THREE.BoxGeometry(0.96, 0.96, 0.06);
    localGeos.push(pedG, poleG, boardG, frameG);

    const signPed = new THREE.Mesh(pedG, pool.materials.stone);
    signPed.position.set(signX, surfaceY + 0.26, signZ);
    signPed.castShadow = castShadow;
    signPed.receiveShadow = true;

    const signPole = new THREE.Mesh(poleG, pool.materials.iron);
    signPole.position.set(signX, surfaceY + 0.52 + 1.025, signZ);
    signPole.castShadow = castShadow;

    const signFrame = new THREE.Mesh(frameG, pool.materials.iron);
    signFrame.position.set(signX, surfaceY + 2.7, signZ);
    signFrame.castShadow = castShadow;

    const signBoard = new THREE.Mesh(boardG, pool.materials.signFace);
    signBoard.position.set(signX, surfaceY + 2.7, signZ + 0.025);

    group.add(signPed, signPole, signFrame, signBoard);
  }

  // 6. Kẻ vạch ô đỗ xe, gờ chặn bánh đá sáng & mũi tên chỉ hướng làn
  const stallsMinZ = -halfD + curbW + planterD + 0.45;
  const stallsMaxZ = halfD - curbW - planterD - 0.45;
  const usableSpanZ = Math.max(stallWidth, stallsMaxZ - stallsMinZ);
  const stallsPerSide = Math.max(1, Math.floor(usableSpanZ / stallWidth));
  const actualSpanZ = stallsPerSide * stallWidth;
  const startZ = (stallsMinZ + stallsMaxZ) / 2 - actualSpanZ / 2;

  const leftRowX = -halfW + curbW + stallDepth / 2 + 0.08;
  const rightRowX = halfW - curbW - stallDepth / 2 - 0.08;

  interface StallSlot {
    x: number;
    z: number;
    facingRotY: number;
  }
  const allStalls: StallSlot[] = [];

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const isLeft = sideIdx === 0;
    const rowX = isLeft ? leftRowX : rightRowX;
    const wheelStopX = isLeft ? rowX - stallDepth / 2 + 0.62 : rowX + stallDepth / 2 - 0.62;

    // Vạch phân chia các ô đỗ (N+1 vạch cho N ô)
    for (let i = 0; i <= stallsPerSide; i++) {
      const lz = startZ + i * stallWidth;
      const line = new THREE.Mesh(pool.geometries.stallLine, pool.materials.whitePaint);
      line.position.set(rowX, surfaceY + 0.012, lz);
      group.add(line);
    }

    // Gờ chặn bánh & ghi nhận tâm từng ô đỗ
    for (let i = 0; i < stallsPerSide; i++) {
      const sz = startZ + (i + 0.5) * stallWidth;
      const stop = new THREE.Mesh(pool.geometries.wheelStop, pool.materials.stone);
      stop.position.set(wheelStopX, surfaceY + 0.06, sz);
      stop.castShadow = castShadow;
      stop.receiveShadow = true;
      group.add(stop);

      allStalls.push({
        x: rowX + (isLeft ? 0.16 : -0.16),
        z: sz,
        // Xe đậu vuông góc, mũi xe hướng ra làn chạy giữa
        facingRotY: isLeft ? Math.PI / 2 : -Math.PI / 2,
      });
    }
  }

  // Mũi tên chỉ hướng trên làn chạy
  if (useMedian) {
    const leftLaneX = -(medianW / 2 + laneW / 2);
    const rightLaneX = medianW / 2 + laneW / 2;
    [-2.4, 3.2].forEach((az) => {
      if (az > -halfD + 3.2 && az < halfD - 2.2) {
        addLaneArrow(group, rightLaneX, surfaceY + 0.01, az, -1, pool, localGeos);
        addLaneArrow(group, leftLaneX, surfaceY + 0.01, az, 1, pool, localGeos);
      }
    });
  } else {
    addLaneArrow(group, 0, surfaceY + 0.01, 2.2, -1, pool, localGeos);
    addLaneArrow(group, 0, surfaceY + 0.01, -2.2, -1, pool, localGeos);
  }

  // 7. Xếp các xe mẫu low-poly vào ô đỗ (ngẫu nhiên có kiểm soát theo seed)
  const targetParked =
    typeof vehicleCount === 'number'
      ? Math.max(0, Math.min(allStalls.length, Math.floor(vehicleCount)))
      : Math.round(allStalls.length * THREE.MathUtils.clamp(occupancyRatio, 0, 1));

  const indices = allStalls.map((_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const variants: VehicleVariant[] = ['sedan', 'suv', 'hatchback', 'minivan'];
  for (let k = 0; k < targetParked; k++) {
    const slot = allStalls[indices[k]];
    const variant = variants[k % variants.length];
    const colorHex = CAR_PALETTE[Math.floor(rand() * CAR_PALETTE.length)];
    const jitterRot = (rand() - 0.5) * 0.05;
    const reverseIn = rand() > 0.72 ? Math.PI : 0;

    const vehicle = createSampleVehicle3D({
      variant,
      bodyColor: colorHex,
      position: [slot.x, surfaceY, slot.z],
      rotationY: slot.facingRotY + reverseIn + jitterRot,
      castShadow,
      sharedPool: pool,
    });
    const disposeFn = (vehicle.userData as { dispose?: () => void }).dispose;
    if (disposeFn) vehicleDisposers.push(disposeFn);
    group.add(vehicle);
  }

  group.userData = {
    stallCount: allStalls.length,
    parkedCount: targetParked,
    entryLocalPoint: new THREE.Vector3(0, surfaceY, halfD),
    setNightMode: (isNight: boolean): void => {
      pool.materials.ledWarm.emissiveIntensity = isNight ? 1.65 : 0.45;
      pool.materials.carHeadlight.emissiveIntensity = isNight ? 0.85 : 0.2;
      pool.materials.carTaillight.emissiveIntensity = isNight ? 0.65 : 0.2;
    },
    dispose: (): void => {
      vehicleDisposers.forEach((fn) => fn());
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}