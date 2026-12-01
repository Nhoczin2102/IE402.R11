import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export type VehicleType = 'sedan' | 'suv' | 'hatchback';

export interface ParkingLotBaseOptions {
  /** Hệ số phóng to/thu nhỏ khớp với quy mô nghĩa trang (mặc định: 1) */
  scale?: number;
  /** Tọa độ [x, y, z] tâm bãi đỗ xe (mặc định: [0, 0, 0]) */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y tính bằng radian (mặc định: 0) */
  rotationY?: number;
  /** Cao độ Y mặt nhựa bãi xe để không bị z-fighting với cỏ/đường (mặc định: 0.025) */
  elevationY?: number;
  /** Bề rộng miệng đường vào khớp với con đường lát đá (mặc định: 3.6) */
  entryWidth?: number;
  /** Có đặt sẵn các xe mẫu đậu trong ô không (mặc định: true) */
  includeVehicles?: boolean;
  /** Bật castShadow & receiveShadow (mặc định: true) */
  castShadow?: boolean;
  /** Pool dùng chung vật liệu & hình khối giữa 2 bãi xe */
  sharedPool?: ParkingAssetPool;
}

export interface VisitorParkingOptions extends ParkingLotBaseOptions {
  /** Số ô đậu trên mỗi hàng ngoài (mặc định: 6) */
  outerStallsPerRow?: number;
  /** Số ô đậu trên mỗi bên dải phân cách giữa (mặc định: 3) */
  centerStallsPerSide?: number;
}

export interface StaffParkingOptions extends ParkingLotBaseOptions {
  /** Bật 2 dãy mái che khung thép viền cam cho nhà xe nhân viên (mặc định: true) */
  includeCanopies?: boolean;
}

export interface ParkingLotUserData {
  kind: 'visitor_parking' | 'staff_parking';
  vehiclesGroup: THREE.Group;
  dispose: () => void;
}

export type CemeteryParkingGroup = THREE.Group & {
  userData: ParkingLotUserData;
};

export interface ParkingAssetPool {
  materials: {
    asphalt: THREE.MeshStandardMaterial;
    curbStone: THREE.MeshStandardMaterial;
    curbTrim: THREE.MeshStandardMaterial;
    terracotta: THREE.MeshStandardMaterial;
    lineWhite: THREE.MeshBasicMaterial;
    wheelStop: THREE.MeshStandardMaterial;
    steelDark: THREE.MeshStandardMaterial;
    canopyRoof: THREE.MeshStandardMaterial;
    ledAmber: THREE.MeshStandardMaterial;
    bushDark: THREE.MeshStandardMaterial;
    bushMid: THREE.MeshStandardMaterial;
    bushLight: THREE.MeshStandardMaterial;
    glassDark: THREE.MeshStandardMaterial;
    tireBlack: THREE.MeshStandardMaterial;
    rimSilver: THREE.MeshStandardMaterial;
    headlight: THREE.MeshStandardMaterial;
    taillight: THREE.MeshStandardMaterial;
  };
  geometries: {
    unitBush: THREE.IcosahedronGeometry;
    wheelCyl: THREE.CylinderGeometry;
    rimCyl: THREE.CylinderGeometry;
    scooterWheel: THREE.CylinderGeometry;
  };
  dispose: () => void;
}

// ============================================================================
// SHARED ASSET POOL
// ============================================================================

export function createParkingAssetPool(): ParkingAssetPool {
  const materials = {
    asphalt: new THREE.MeshStandardMaterial({
      color: 0x262b34,
      roughness: 0.92,
      metalness: 0.04,
    }),
    curbStone: new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    }),
    curbTrim: new THREE.MeshStandardMaterial({
      color: 0xb7b3aa,
      roughness: 0.85,
      metalness: 0.04,
      flatShading: true,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xd16734,
      roughness: 0.62,
      metalness: 0.08,
      flatShading: true,
    }),
    lineWhite: new THREE.MeshBasicMaterial({
      color: 0xe8edf5,
    }),
    wheelStop: new THREE.MeshStandardMaterial({
      color: 0xc2c5ca,
      roughness: 0.86,
      flatShading: true,
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: 0x3b4049,
      roughness: 0.55,
      metalness: 0.58,
      flatShading: true,
    }),
    canopyRoof: new THREE.MeshStandardMaterial({
      color: 0x454a52,
      roughness: 0.68,
      metalness: 0.25,
      flatShading: true,
    }),
    ledAmber: new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffb338,
      emissiveIntensity: 1.65,
      roughness: 0.25,
    }),
    bushDark: new THREE.MeshStandardMaterial({
      color: 0x2c5e31,
      roughness: 0.82,
      flatShading: true,
    }),
    bushMid: new THREE.MeshStandardMaterial({
      color: 0x427c3d,
      roughness: 0.8,
      flatShading: true,
    }),
    bushLight: new THREE.MeshStandardMaterial({
      color: 0x5f9647,
      roughness: 0.78,
      flatShading: true,
    }),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x1b2430,
      roughness: 0.22,
      metalness: 0.65,
    }),
    tireBlack: new THREE.MeshStandardMaterial({
      color: 0x191b1f,
      roughness: 0.9,
    }),
    rimSilver: new THREE.MeshStandardMaterial({
      color: 0xbac2cc,
      roughness: 0.35,
      metalness: 0.7,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffe082,
      emissiveIntensity: 0.9,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xd93838,
      emissive: 0xb82222,
      emissiveIntensity: 0.8,
    }),
  };

  const wheelCyl = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12);
  wheelCyl.rotateZ(Math.PI / 2);

  const rimCyl = new THREE.CylinderGeometry(0.15, 0.15, 0.21, 8);
  rimCyl.rotateZ(Math.PI / 2);

  const scooterWheel = new THREE.CylinderGeometry(0.18, 0.18, 0.09, 10);
  scooterWheel.rotateZ(Math.PI / 2);

  const geometries = {
    unitBush: new THREE.IcosahedronGeometry(1, 1),
    wheelCyl,
    rimCyl,
    scooterWheel,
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
// HELPER: XE Ô TÔ & XE MÁY LOW-POLY, BIỂN 'P', ĐÈN ĐÔI & MŨI TÊN CHỈ HƯỚNG
// ============================================================================

export function createLowPolyCar(
  type: VehicleType,
  colorHex: number,
  pool: ParkingAssetPool,
  castShadow = true,
  localGeos?: THREE.BufferGeometry[],
  localMats?: THREE.Material[]
): THREE.Group {
  const car = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos?.push(g);
    return g;
  };
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.28,
    flatShading: true,
  });
  localMats?.push(bodyMat);

  const sh = (m: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  const bodyW = type === 'suv' ? 1.66 : 1.56;
  const bodyL = type === 'hatchback' ? 3.05 : type === 'suv' ? 3.55 : 3.45;
  const lowerH = type === 'suv' ? 0.56 : 0.46;
  const cabinL = type === 'suv' ? 2.15 : type === 'hatchback' ? 1.75 : 1.65;
  const cabinH = type === 'suv' ? 0.54 : 0.44;
  const cabinZ = type === 'sedan' ? -0.1 : -0.22;

  // Thân dưới
  const lower = sh(new THREE.Mesh(trackG(new THREE.BoxGeometry(bodyW, lowerH, bodyL)), bodyMat));
  lower.position.y = 0.26 + lowerH / 2;
  car.add(lower);

  // Khoang cabin
  const cabin = sh(
    new THREE.Mesh(trackG(new THREE.BoxGeometry(bodyW * 0.84, cabinH, cabinL)), bodyMat)
  );
  cabin.position.set(0, 0.26 + lowerH + cabinH / 2 - 0.02, cabinZ);
  car.add(cabin);

  // Kính chắn gió trước/sau & kính hông
  const frontBackGlass = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(bodyW * 0.78, cabinH * 0.72, cabinL + 0.03)),
    pool.materials.glassDark
  );
  frontBackGlass.position.copy(cabin.position);
  car.add(frontBackGlass);

  const sideGlass = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(bodyW * 0.86, cabinH * 0.68, cabinL * 0.82)),
    pool.materials.glassDark
  );
  sideGlass.position.copy(cabin.position);
  car.add(sideGlass);

  // 4 bánh xe
  const wheelZ = bodyL * 0.31;
  const wheelX = bodyW / 2 - 0.04;
  (
    [
      [-wheelX, wheelZ],
      [wheelX, wheelZ],
      [-wheelX, -wheelZ],
      [wheelX, -wheelZ],
    ] as [number, number][]
  ).forEach(([wx, wz]) => {
    const tire = sh(new THREE.Mesh(pool.geometries.wheelCyl, pool.materials.tireBlack));
    tire.position.set(wx, 0.28, wz);
    car.add(tire);

    const rim = new THREE.Mesh(pool.geometries.rimCyl, pool.materials.rimSilver);
    rim.position.set(wx, 0.28, wz);
    car.add(rim);
  });

  // Đèn pha (+Z) & đèn hậu (-Z)
  const lightGeo = trackG(new THREE.BoxGeometry(0.28, 0.12, 0.05));
  ([-1, 1] as const).forEach((s) => {
    const hl = new THREE.Mesh(lightGeo, pool.materials.headlight);
    hl.position.set(s * (bodyW * 0.33), 0.26 + lowerH * 0.58, bodyL / 2 + 0.01);
    car.add(hl);

    const tl = new THREE.Mesh(lightGeo, pool.materials.taillight);
    tl.position.set(s * (bodyW * 0.33), 0.26 + lowerH * 0.58, -bodyL / 2 - 0.01);
    car.add(tl);
  });

  return car;
}

export function createLowPolyScooter(
  colorHex: number,
  pool: ParkingAssetPool,
  castShadow = true,
  localGeos?: THREE.BufferGeometry[],
  localMats?: THREE.Material[]
): THREE.Group {
  const bike = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos?.push(g);
    return g;
  };
  const paintMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.4,
    metalness: 0.25,
    flatShading: true,
  });
  localMats?.push(paintMat);

  const sh = (m: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  // 2 bánh xe
  [-0.48, 0.48].forEach((wz) => {
    const w = sh(new THREE.Mesh(pool.geometries.scooterWheel, pool.materials.tireBlack));
    w.position.set(0, 0.18, wz);
    bike.add(w);
  });

  // Thân sau + yên xe
  const rearBody = sh(new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.28, 0.72)), paintMat));
  rearBody.position.set(0, 0.42, -0.24);
  bike.add(rearBody);

  const seat = sh(
    new THREE.Mesh(trackG(new THREE.BoxGeometry(0.34, 0.1, 0.64)), pool.materials.tireBlack)
  );
  seat.position.set(0, 0.6, -0.22);
  bike.add(seat);

  // Sàn để chân + yếm đầu xe + ghi đông
  const floor = sh(new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.08, 0.46)), paintMat));
  floor.position.set(0, 0.26, 0.18);
  bike.add(floor);

  const shield = sh(new THREE.Mesh(trackG(new THREE.BoxGeometry(0.34, 0.56, 0.16)), paintMat));
  shield.position.set(0, 0.56, 0.42);
  shield.rotation.x = -0.18;
  bike.add(shield);

  const handleBar = sh(
    new THREE.Mesh(trackG(new THREE.BoxGeometry(0.56, 0.06, 0.06)), pool.materials.steelDark)
  );
  handleBar.position.set(0, 0.84, 0.38);
  bike.add(handleBar);

  return bike;
}

function createParkingSign(
  label: string,
  subtitle: string | undefined,
  bgColor: string,
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  localMats: THREE.Material[],
  localTex: THREE.Texture[],
  castShadow: boolean
): THREE.Group {
  const signGroup = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.75, 8);
  localGeos.push(postGeo);
  const post = new THREE.Mesh(postGeo, pool.materials.steelDark);
  post.position.y = 0.875;
  post.castShadow = castShadow;
  signGroup.add(post);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 232, 296);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 160px Inter, system-ui, sans-serif';
    ctx.fillText(label, 128, subtitle ? 132 : 164);

    if (subtitle) {
      ctx.font = 'bold 30px Inter, system-ui, sans-serif';
      ctx.fillText(subtitle, 128, 252);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  localTex.push(tex);

  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
  localMats.push(faceMat);

  const boardGeo = new THREE.BoxGeometry(0.72, 0.9, 0.06);
  const faceGeo = new THREE.PlaneGeometry(0.68, 0.86);
  localGeos.push(boardGeo, faceGeo);

  const board = new THREE.Mesh(boardGeo, pool.materials.steelDark);
  board.position.y = 1.95;
  board.castShadow = castShadow;
  signGroup.add(board);

  ([-1, 1] as const).forEach((dir) => {
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 1.95, dir * 0.033);
    if (dir === -1) face.rotation.y = Math.PI;
    signGroup.add(face);
  });

  return signGroup;
}

function createPaintedArrow(
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  rotationY: number
): THREE.Group {
  const arrow = new THREE.Group();
  const shaftGeo = new THREE.PlaneGeometry(0.95, 0.16);
  const headShape = new THREE.Shape();
  headShape.moveTo(0.45, 0);
  headShape.lineTo(0, 0.26);
  headShape.lineTo(0, -0.26);
  headShape.closePath();
  const headGeo = new THREE.ShapeGeometry(headShape);
  localGeos.push(shaftGeo, headGeo);

  const shaft = new THREE.Mesh(shaftGeo, pool.materials.lineWhite);
  shaft.rotation.x = -Math.PI / 2;
  shaft.position.x = -0.22;
  arrow.add(shaft);

  const head = new THREE.Mesh(headGeo, pool.materials.lineWhite);
  head.rotation.x = -Math.PI / 2;
  head.position.x = 0.24;
  arrow.add(head);

  arrow.rotation.y = rotationY;
  return arrow;
}

function createDoubleLampPost(
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  castShadow: boolean
): THREE.Group {
  const lamp = new THREE.Group();
  const baseGeo = new THREE.BoxGeometry(0.55, 0.5, 0.55);
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8);
  const armGeo = new THREE.BoxGeometry(0.12, 0.1, 1.55);
  const bulbGeo = new THREE.BoxGeometry(0.14, 0.05, 0.34);
  localGeos.push(baseGeo, poleGeo, armGeo, bulbGeo);

  const base = new THREE.Mesh(baseGeo, pool.materials.curbStone);
  base.position.y = 0.25;
  base.castShadow = castShadow;
  lamp.add(base);

  const pole = new THREE.Mesh(poleGeo, pool.materials.steelDark);
  pole.position.y = 2.4;
  pole.castShadow = castShadow;
  lamp.add(pole);

  const arm = new THREE.Mesh(armGeo, pool.materials.steelDark);
  arm.position.y = 4.25;
  arm.castShadow = castShadow;
  lamp.add(arm);

  ([-1, 1] as const).forEach((s) => {
    const bulb = new THREE.Mesh(bulbGeo, pool.materials.ledAmber);
    bulb.position.set(0, 4.19, s * 0.56);
    lamp.add(bulb);
  });

  return lamp;
}

function createEntryBollard(
  pool: ParkingAssetPool,
  localGeos: THREE.BufferGeometry[],
  castShadow: boolean
): THREE.Group {
  const b = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(0.32, 0.62, 0.32);
  const ledGeo = new THREE.BoxGeometry(0.33, 0.1, 0.33);
  const capGeo = new THREE.BoxGeometry(0.38, 0.1, 0.38);
  localGeos.push(bodyGeo, ledGeo, capGeo);

  const body = new THREE.Mesh(bodyGeo, pool.materials.curbStone);
  body.position.y = 0.31;
  body.castShadow = castShadow;
  b.add(body);

  const led = new THREE.Mesh(ledGeo, pool.materials.ledAmber);
  led.position.y = 0.54;
  b.add(led);

  const cap = new THREE.Mesh(capGeo, pool.materials.curbTrim);
  cap.position.y = 0.67;
  cap.castShadow = castShadow;
  b.add(cap);

  return b;
}

// ============================================================================
// 1. NHÀ XE KHÁCH — LỐI VÀO TỪ ĐƯỜNG + ĐẬU 2 BÊN HÔNG & 2 BÊN DẢI RANH GIỮA
// ============================================================================

export function createVisitorParkingLot(
  options: VisitorParkingOptions = {}
): CemeteryParkingGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    elevationY = 0.025,
    entryWidth = 3.8,
    includeVehicles = true,
    castShadow = true,
    sharedPool,
    outerStallsPerRow = 6,
    centerStallsPerSide = 3,
  } = options;

  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createParkingAssetPool();
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTex: THREE.Texture[] = [];

  const group = new THREE.Group() as CemeteryParkingGroup;
  group.name = 'VisitorParkingLot';

  const stallW = 2.45;
  const stallD = 4.0;
  const lotW = Math.max(18, outerStallsPerRow * stallW + 6.4);
  const lotD = 21.0; // Đủ rộng cho 2 hàng ngoài + 2 làn chạy vòng + 2 hàng giữa đấu lưng
  const halfW = lotW / 2;
  const halfD = lotD / 2;

  const sh = (m: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  // 1. Mặt nhựa tối hình chữ nhật (có chân đế chìm 0.42m bám sát mặt đồi không bị hở mép)
  const asphaltGeo = new THREE.BoxGeometry(lotW, 0.44, lotD);
  localGeos.push(asphaltGeo);
  const asphalt = new THREE.Mesh(asphaltGeo, pool.materials.asphalt);
  asphalt.position.y = elevationY - 0.21;
  asphalt.receiveShadow = castShadow;
  group.add(asphalt);

  // 2. Bó vỉa đá xám gọn bao quanh (mở thoáng lối vào bên cạnh +X)
  const curbH = 0.22;
  const curbT = 0.36;
  const addCurb = (w: number, d: number, x: number, z: number): void => {
    const g = new THREE.BoxGeometry(w, curbH, d);
    localGeos.push(g);
    const mesh = sh(new THREE.Mesh(g, pool.materials.curbStone));
    mesh.position.set(x, curbH / 2, z);
    group.add(mesh);
  };

  // Cạnh trên (-Z), dưới (+Z), trái (-X)
  addCurb(lotW + curbT * 2, curbT, 0, -halfD - curbT / 2);
  addCurb(lotW + curbT * 2, curbT, 0, halfD + curbT / 2);
  addCurb(curbT, lotD, -halfW - curbT / 2, 0);

  // Cạnh phải (+X) chừa miệng lối vào đúng `entryWidth` + 2 đoạn tường lùn bo lối vào
  const sideWingLen = Math.max(1.2, (lotD - entryWidth) / 2);
  ([-1, 1] as const).forEach((s) => {
    addCurb(curbT, sideWingLen, halfW + curbT / 2, s * (entryWidth / 2 + sideWingLen / 2));

    // Tường lùn mở rộng nhẹ hai bên miệng lối vào nối con đường lát đá
    const wingWallGeo = new THREE.BoxGeometry(1.15, 0.42, 0.28);
    localGeos.push(wingWallGeo);
    const wing = sh(new THREE.Mesh(wingWallGeo, pool.materials.curbStone));
    wing.position.set(halfW + 0.62, 0.21, s * (entryWidth / 2 + 0.18));
    group.add(wing);

    const bollard = createEntryBollard(pool, localGeos, castShadow);
    bollard.position.set(halfW + 1.18, 0, s * (entryWidth / 2 + 0.18));
    group.add(bollard);
  });

  // Biển chữ P xanh nổi bật ngay góc lối vào
  const signP = createParkingSign('P', 'XE KHÁCH', '#1f5fb8', pool, localGeos, localMats, localTex, castShadow);
  signP.position.set(halfW + 0.55, 0, -entryWidth / 2 - 1.15);
  signP.rotation.y = Math.PI / 2;
  group.add(signP);

  // 3. 4 bồn bụi cây thấp ở 4 góc bãi cho sinh động (nằm gọn ngoài vùng quay đầu xe)
  const bushPalette = [pool.materials.bushDark, pool.materials.bushMid, pool.materials.bushLight];
  const cornerPadGeo = new THREE.BoxGeometry(1.45, 0.2, 3.6);
  localGeos.push(cornerPadGeo);
  (
    [
      [-halfW + 0.78, -halfD + 1.85],
      [halfW - 0.78, -halfD + 1.85],
      [-halfW + 0.78, halfD - 1.85],
      [halfW - 0.78, halfD - 1.85],
    ] as [number, number][]
  ).forEach(([cx, cz], cIdx) => {
    const pad = sh(new THREE.Mesh(cornerPadGeo, pool.materials.curbStone));
    pad.position.set(cx, 0.1, cz);
    group.add(pad);

    for (let b = -1; b <= 1; b++) {
      const bush = sh(
        new THREE.Mesh(pool.geometries.unitBush, bushPalette[(cIdx + b + 3) % 3])
      );
      bush.position.set(cx, 0.45, cz + b * 0.95);
      bush.scale.set(0.42, 0.36, 0.42);
      group.add(bush);
    }
  });

  // 4. Dải phân cách giữa bãi (có bụi xanh + 2 đèn đôi) — cho phép đậu xe 2 bên hông dải ranh này
  const centerLen = centerStallsPerSide * stallW + 1.4;
  const dividerGeo = new THREE.BoxGeometry(centerLen, 0.24, 0.95);
  localGeos.push(dividerGeo);
  const divider = sh(new THREE.Mesh(dividerGeo, pool.materials.curbStone));
  divider.position.set(-0.6, 0.12, 0);
  group.add(divider);

  // Bụi xanh nhỏ dọc dải phân cách giữa
  const midBushCount = Math.max(4, Math.floor(centerLen / 1.1));
  for (let i = 0; i < midBushCount; i++) {
    const bx = -0.6 - centerLen / 2 + 0.75 + (i / (midBushCount - 1)) * (centerLen - 1.5);
    const bush = sh(new THREE.Mesh(pool.geometries.unitBush, bushPalette[i % 3]));
    bush.position.set(bx, 0.44, 0);
    bush.scale.set(0.32, 0.28, 0.32);
    group.add(bush);
  }

  // 2 cột đèn đôi đặt 2 đầu dải phân cách giữa
  ([-1, 1] as const).forEach((s) => {
    const lamp = createDoubleLampPost(pool, localGeos, castShadow);
    lamp.position.set(-0.6 + s * (centerLen / 2 - 0.45), 0.2, 0);
    group.add(lamp);
  });

  // 5. Kẻ vạch ô đậu xe & gờ chặn bánh xe cho cả 4 HÀNG
  const lineY = elevationY + 0.018;
  const stopGeo = new THREE.BoxGeometry(1.45, 0.11, 0.16);
  localGeos.push(stopGeo);

  const addStallRow = (
    count: number,
    centerX: number,
    zBack: number,
    facingDir: 1 | -1
  ): [number, number][] => {
    const slots: [number, number][] = [];
    const totalW = count * stallW;
    const startX = centerX - totalW / 2;

    const lineGeo = new THREE.PlaneGeometry(0.08, stallD);
    localGeos.push(lineGeo);

    for (let i = 0; i <= count; i++) {
      const lx = startX + i * stallW;
      const line = new THREE.Mesh(lineGeo, pool.materials.lineWhite);
      line.rotation.x = -Math.PI / 2;
      line.position.set(lx, lineY, zBack + facingDir * (stallD / 2));
      group.add(line);
    }

    for (let i = 0; i < count; i++) {
      const sx = startX + (i + 0.5) * stallW;
      const stop = sh(new THREE.Mesh(stopGeo, pool.materials.wheelStop));
      stop.position.set(sx, elevationY + 0.06, zBack + facingDir * 0.55);
      group.add(stop);
      slots.push([sx, zBack + facingDir * (stallD * 0.52)]);
    }

    return slots;
  };

  // 2 hàng ngoài cùng (trên -Z và dưới +Z)
  const topOuterSlots = addStallRow(outerStallsPerRow, 0, -halfD + 0.15, 1);
  const bottomOuterSlots = addStallRow(outerStallsPerRow, 0, halfD - 0.15, -1);

  // 2 hàng đậu 2 bên hông dải phân cách giữa (đấu lưng vào z = 0)
  const centerTopSlots = addStallRow(centerStallsPerSide, -0.6, -0.52, -1);
  const centerBottomSlots = addStallRow(centerStallsPerSide, -0.6, 0.52, 1);

  // Mũi tên chỉ hướng chạy vòng tròn quanh cụm giữa
  const arrows: [number, number, number][] = [
    [halfW - 2.1, -2.5, Math.PI / 2],
    [2.2, -5.5, Math.PI],
    [-3.2, -5.5, Math.PI],
    [-halfW + 2.2, 0, -Math.PI / 2],
    [-3.2, 5.5, 0],
    [2.2, 5.5, 0],
    [halfW - 2.1, 2.5, Math.PI / 2],
  ];
  arrows.forEach(([ax, az, rot]) => {
    const arr = createPaintedArrow(pool, localGeos, rot);
    arr.position.set(ax, lineY, az);
    group.add(arr);
  });

  // 6. Rải xe mẫu đậu cả ở hàng ngoài và 2 bên hông dải phân cách giữa
  const vehiclesGroup = new THREE.Group();
  vehiclesGroup.name = 'VisitorVehicles';
  if (includeVehicles) {
    const sampleFleet: { slot: [number, number] | undefined; rotY: number; type: VehicleType; color: number }[] = [
      { slot: centerTopSlots[0], rotY: 0, type: 'suv', color: 0x8b2635 },
      { slot: centerTopSlots[2], rotY: 0, type: 'sedan', color: 0xd0d4dc },
      { slot: centerBottomSlots[0], rotY: Math.PI, type: 'suv', color: 0xe9ecf2 },
      { slot: centerBottomSlots[1], rotY: Math.PI, type: 'sedan', color: 0x3b4252 },
      { slot: centerBottomSlots[2], rotY: Math.PI, type: 'hatchback', color: 0x188473 },
      { slot: topOuterSlots[1], rotY: 0, type: 'sedan', color: 0x263859 },
      { slot: bottomOuterSlots[4], rotY: Math.PI, type: 'hatchback', color: 0x2f5d8a },
    ];

    sampleFleet.forEach((v) => {
      if (!v.slot) return;
      const car = createLowPolyCar(v.type, v.color, pool, castShadow, localGeos, localMats);
      car.position.set(v.slot[0], elevationY + 0.01, v.slot[1]);
      car.rotation.y = v.rotY;
      vehiclesGroup.add(car);
    });
  }
  group.add(vehiclesGroup);

  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    kind: 'visitor_parking',
    vehiclesGroup,
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      localTex.forEach((t) => t.dispose());
      if (ownsPool) pool.dispose();
    },
  };

  return group;
}

// ============================================================================
// 2. NHÀ XE NHÂN VIÊN — MÁI CHE KHUNG THÉP VIỀN CAM + TƯỜNG NHÔ NHỎ LỐI VÀO
// ============================================================================

export function createStaffParkingLot(
  options: StaffParkingOptions = {}
): CemeteryParkingGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    elevationY = 0.025,
    entryWidth = 3.6,
    includeVehicles = true,
    includeCanopies = true,
    castShadow = true,
    sharedPool,
  } = options;

  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createParkingAssetPool();
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTex: THREE.Texture[] = [];

  const group = new THREE.Group() as CemeteryParkingGroup;
  group.name = 'StaffParkingLot';

  const lotW = 15.2;
  const lotD = 12.2;
  const halfW = lotW / 2;
  const halfD = lotD / 2;

  const sh = (m: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  // 1. Mặt nhựa tối hình chữ nhật (có chân đế chìm 0.42m bám sát mặt đồi không bị hở mép)
  const asphaltGeo = new THREE.BoxGeometry(lotW, 0.44, lotD);
  localGeos.push(asphaltGeo);
  const asphalt = new THREE.Mesh(asphaltGeo, pool.materials.asphalt);
  asphalt.position.y = elevationY - 0.21;
  asphalt.receiveShadow = castShadow;
  group.add(asphalt);

  // 2. Bó vỉa đá xám 3 cạnh (trên, trái, phải)
  const curbH = 0.22;
  const curbT = 0.34;
  const addCurb = (w: number, d: number, x: number, z: number): void => {
    const g = new THREE.BoxGeometry(w, curbH, d);
    localGeos.push(g);
    const m = sh(new THREE.Mesh(g, pool.materials.curbStone));
    m.position.set(x, curbH / 2, z);
    group.add(m);
  };

  addCurb(lotW + curbT * 2, curbT, 0, -halfD - curbT / 2);
  addCurb(curbT, lotD, -halfW - curbT / 2, 0);
  addCurb(curbT, lotD, halfW + curbT / 2, 0);

  // 3. Mặt trước (+Z): Lối vào vừa đủ cho con đường đi vô + 2 TƯỜNG NHÔ NHỎ MŨ NGÓI CAM CHẮN 2 BÊN HÔNG
  const frontWallLen = Math.max(1.5, (lotW - entryWidth) / 2);
  const wallH = 0.72;
  ([-1, 1] as const).forEach((s) => {
    const wallCenterX = s * (entryWidth / 2 + frontWallLen / 2);

    const wallGeo = new THREE.BoxGeometry(frontWallLen, wallH, 0.36);
    const copingGeo = new THREE.BoxGeometry(frontWallLen + 0.08, 0.12, 0.46);
    const endPillarGeo = new THREE.BoxGeometry(0.46, wallH + 0.16, 0.46);
    const endCapGeo = new THREE.BoxGeometry(0.54, 0.12, 0.54);
    localGeos.push(wallGeo, copingGeo, endPillarGeo, endCapGeo);

    const wall = sh(new THREE.Mesh(wallGeo, pool.materials.curbStone));
    wall.position.set(wallCenterX, wallH / 2, halfD + 0.18);
    group.add(wall);

    const coping = sh(new THREE.Mesh(copingGeo, pool.materials.terracotta));
    coping.position.set(wallCenterX, wallH + 0.06, halfD + 0.18);
    group.add(coping);

    // Trụ đầu tường ngay sát mép lối vào & đầu ngoài tường
    [s * (entryWidth / 2 + 0.22), s * (halfW + 0.16)].forEach((px) => {
      const pil = sh(new THREE.Mesh(endPillarGeo, pool.materials.curbStone));
      pil.position.set(px, (wallH + 0.16) / 2, halfD + 0.18);
      group.add(pil);

      const cap = sh(new THREE.Mesh(endCapGeo, pool.materials.terracotta));
      cap.position.set(px, wallH + 0.22, halfD + 0.18);
      group.add(cap);
    });

    // Đèn cột lùn nhỏ hai bên miệng đường vào
    const bollard = createEntryBollard(pool, localGeos, castShadow);
    bollard.position.set(s * (entryWidth / 2 + 0.45), 0, halfD + 0.78);
    group.add(bollard);
  });

  // Biển P Nhà xe NV
  const signStaff = createParkingSign('P', 'NHÀ XE NV', '#232832', pool, localGeos, localMats, localTex, castShadow);
  signStaff.position.set(-entryWidth / 2 - 0.85, 0, halfD - 0.35);
  group.add(signStaff);

  // 4. Kẻ ô đậu xe 2 bên trái (-X) & phải (+X), làn chạy giữa thông thoáng
  const lineY = elevationY + 0.018;
  const stallW = 2.6;
  const stallD = 3.9;
  const stopGeo = new THREE.BoxGeometry(0.16, 0.11, 1.45);
  localGeos.push(stopGeo);

  // Trái (-X): 3 ô ô tô nhân viên
  const leftSlots: [number, number][] = [];
  const leftStartZ = -3.9;
  const hLineGeo = new THREE.PlaneGeometry(stallD, 0.08);
  localGeos.push(hLineGeo);

  for (let i = 0; i <= 3; i++) {
    const lz = leftStartZ + i * stallW;
    const line = new THREE.Mesh(hLineGeo, pool.materials.lineWhite);
    line.rotation.x = -Math.PI / 2;
    line.position.set(-halfW + stallD / 2 + 0.65, lineY, lz);
    group.add(line);
  }
  for (let i = 0; i < 3; i++) {
    const sz = leftStartZ + (i + 0.5) * stallW;
    const stop = sh(new THREE.Mesh(stopGeo, pool.materials.wheelStop));
    stop.position.set(-halfW + 1.15, elevationY + 0.06, sz);
    group.add(stop);
    leftSlots.push([-halfW + 0.65 + stallD * 0.52, sz]);
  }

  // Phải (+X): 1 ô ô tô phía trên + khu đỗ xe máy nhân viên phía dưới
  const rightCarZ = -2.6;
  [-3.9, -1.3, 1.3].forEach((lz) => {
    const line = new THREE.Mesh(hLineGeo, pool.materials.lineWhite);
    line.rotation.x = -Math.PI / 2;
    line.position.set(halfW - stallD / 2 - 0.65, lineY, lz);
    group.add(line);
  });
  const rStop = sh(new THREE.Mesh(stopGeo, pool.materials.wheelStop));
  rStop.position.set(halfW - 1.15, elevationY + 0.06, rightCarZ);
  group.add(rStop);

  // Vạch ô xe máy (4 ô nhỏ gọn ở góc phải dưới)
  const motoLineGeo = new THREE.PlaneGeometry(2.1, 0.06);
  localGeos.push(motoLineGeo);
  for (let i = 0; i <= 4; i++) {
    const mz = 1.45 + i * 0.85;
    const ml = new THREE.Mesh(motoLineGeo, pool.materials.lineWhite);
    ml.rotation.x = -Math.PI / 2;
    ml.position.set(halfW - 1.9, lineY, mz);
    group.add(ml);
  }

  // Mũi tên vào/ra trên làn giữa rộng rãi
  (
    [
      [0.95, 2.5, Math.PI / 2],
      [0.95, -2.0, Math.PI / 2],
      [-0.95, -2.0, -Math.PI / 2],
      [-0.95, 2.5, -Math.PI / 2],
    ] as [number, number, number][]
  ).forEach(([ax, az, rot]) => {
    const arr = createPaintedArrow(pool, localGeos, rot);
    arr.position.set(ax, lineY, az);
    group.add(arr);
  });

  // 5. 2 dãy MÁI CHE KHUNG THÉP VIỀN CAM hiện đại (che 2 bên trái & phải)
  if (includeCanopies) {
    const canopyLen = 9.4;
    const canopyW = 4.35;
    const roofGeo = new THREE.BoxGeometry(canopyW, 0.12, canopyLen);
    const trimLongGeo = new THREE.BoxGeometry(0.14, 0.16, canopyLen + 0.14);
    const trimShortGeo = new THREE.BoxGeometry(canopyW + 0.14, 0.16, 0.14);
    const postGeo = new THREE.BoxGeometry(0.16, 3.0, 0.16);
    const braceGeo = new THREE.BoxGeometry(1.1, 0.12, 0.12);
    const ledStripGeo = new THREE.BoxGeometry(0.08, 0.05, canopyLen - 1.2);
    localGeos.push(roofGeo, trimLongGeo, trimShortGeo, postGeo, braceGeo, ledStripGeo);

    ([-1, 1] as const).forEach((side) => {
      const canopy = new THREE.Group();
      const postX = side * (halfW - 0.52);

      // 3 cột thép chống phía ngoài sát mép bãi
      [-3.9, 0, 3.9].forEach((pz) => {
        const post = sh(new THREE.Mesh(postGeo, pool.materials.steelDark));
        post.position.set(postX, 1.5, pz);
        canopy.add(post);

        const brace = sh(new THREE.Mesh(braceGeo, pool.materials.steelDark));
        brace.position.set(postX - side * 0.48, 2.75, pz);
        brace.rotation.z = side * 0.42;
        canopy.add(brace);
      });

      // Mái nghiêng nhẹ thoát nước ra ngoài
      const roofGroup = new THREE.Group();
      roofGroup.position.set(side * (halfW - canopyW / 2 - 0.35), 3.18, 0);
      roofGroup.rotation.z = side * -0.1;

      const roofPanel = sh(new THREE.Mesh(roofGeo, pool.materials.canopyRoof));
      roofGroup.add(roofPanel);

      // Viền cam đồng bộ kiến trúc nghĩa trang
      ([-1, 1] as const).forEach((s2) => {
        const tl = sh(new THREE.Mesh(trimLongGeo, pool.materials.terracotta));
        tl.position.x = s2 * (canopyW / 2);
        roofGroup.add(tl);

        const ts = sh(new THREE.Mesh(trimShortGeo, pool.materials.terracotta));
        ts.position.z = s2 * (canopyLen / 2);
        roofGroup.add(ts);
      });

      // Dải LED vàng ấm chiếu sáng nhẹ dưới mái che
      const ledStrip = new THREE.Mesh(ledStripGeo, pool.materials.ledAmber);
      ledStrip.position.y = -0.09;
      roofGroup.add(ledStrip);

      canopy.add(roofGroup);
      group.add(canopy);
    });
  }

  // Bụi xanh trang trí chạy dọc mép ngoài sau cột mái che
  const bushPalette = [pool.materials.bushDark, pool.materials.bushMid, pool.materials.bushLight];
  ([-1, 1] as const).forEach((side, sIdx) => {
    for (let i = 0; i < 6; i++) {
      const bz = -4.0 + i * 1.6;
      const bush = sh(new THREE.Mesh(pool.geometries.unitBush, bushPalette[(i + sIdx) % 3]));
      bush.position.set(side * (halfW - 0.15), 0.32, bz);
      bush.scale.set(0.32, 0.3, 0.32);
      group.add(bush);
    }
  });

  // 6. Rải xe ô tô & xe máy mẫu cho nhân viên
  const vehiclesGroup = new THREE.Group();
  vehiclesGroup.name = 'StaffVehicles';
  if (includeVehicles) {
    const staffCars: { pos: [number, number]; rotY: number; type: VehicleType; color: number }[] = [
      { pos: leftSlots[0], rotY: Math.PI / 2, type: 'hatchback', color: 0xcbd0d8 },
      { pos: leftSlots[1], rotY: Math.PI / 2, type: 'sedan', color: 0x1e8a78 },
      { pos: leftSlots[2], rotY: Math.PI / 2, type: 'sedan', color: 0xf1f4f8 },
      { pos: [halfW - 0.65 - stallD * 0.52, rightCarZ], rotY: -Math.PI / 2, type: 'suv', color: 0x5c6674 },
    ];
    staffCars.forEach((sc) => {
      const car = createLowPolyCar(sc.type, sc.color, pool, castShadow, localGeos, localMats);
      car.position.set(sc.pos[0], elevationY + 0.01, sc.pos[1]);
      car.rotation.y = sc.rotY;
      vehiclesGroup.add(car);
    });

    // 4 xe máy nhân viên đậu ngay ngắn trong khu xe máy bên phải
    const scooterColors = [0x3c9a92, 0xd8a83c, 0xb83a3a, 0x6ba2b8];
    scooterColors.forEach((col, idx) => {
      const scooter = createLowPolyScooter(col, pool, castShadow, localGeos, localMats);
      scooter.position.set(halfW - 1.9, elevationY + 0.01, 1.88 + idx * 0.85);
      scooter.rotation.y = -Math.PI / 2;
      vehiclesGroup.add(scooter);
    });
  }
  group.add(vehiclesGroup);

  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    kind: 'staff_parking',
    vehiclesGroup,
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      localTex.forEach((t) => t.dispose());
      if (ownsPool) pool.dispose();
    },
  };

  return group;
}

// ============================================================================
// 3. TIỂU CẢNH TRANG TRÍ KHOẢNG TRỐNG XUNG QUANH BÃI GIỮ XE NHÂN VIÊN
// ============================================================================

export function createStaffSurroundDecor(
  position: [number, number, number],
  rotationY = 0,
  sharedPool?: ParkingAssetPool,
  castShadow = true
): CemeteryParkingGroup {
  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createParkingAssetPool();
  const localGeos: THREE.BufferGeometry[] = [];

  const group = new THREE.Group() as CemeteryParkingGroup;
  group.name = 'StaffSurroundGardenDecor';

  const sh = (m: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  };

  // Sân lát đá tròn nhỏ + bồn cây tâm
  const padGeo = new THREE.CylinderGeometry(3.1, 3.25, 0.28, 24);
  const planterRingGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.34, 16);
  const soilGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.26, 16);
  const benchSeatGeo = new THREE.BoxGeometry(1.7, 0.1, 0.5);
  const benchBackGeo = new THREE.BoxGeometry(1.7, 0.38, 0.08);
  const benchLegGeo = new THREE.BoxGeometry(0.14, 0.42, 0.44);
  localGeos.push(padGeo, planterRingGeo, soilGeo, benchSeatGeo, benchBackGeo, benchLegGeo);

  const pad = sh(new THREE.Mesh(padGeo, pool.materials.curbTrim));
  pad.position.y = -0.06;
  group.add(pad);

  const planterRing = sh(new THREE.Mesh(planterRingGeo, pool.materials.curbStone));
  planterRing.position.y = 0.22;
  group.add(planterRing);

  const bushPalette = [pool.materials.bushDark, pool.materials.bushMid, pool.materials.bushLight];
  const centerBush = sh(new THREE.Mesh(pool.geometries.unitBush, bushPalette[1]));
  centerBush.position.set(0, 0.68, 0);
  centerBush.scale.set(0.75, 0.68, 0.75);
  group.add(centerBush);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const sub = sh(new THREE.Mesh(pool.geometries.unitBush, bushPalette[i % 3]));
    sub.position.set(Math.cos(a) * 0.62, 0.48, Math.sin(a) * 0.62);
    sub.scale.set(0.38, 0.34, 0.38);
    group.add(sub);
  }

  // 2 ghế đá nghỉ chân đặt đối xứng 2 bên bồn hoa
  ([-1, 1] as const).forEach((side) => {
    const bench = new THREE.Group();
    bench.position.set(side * 2.15, 0.08, 0);
    bench.rotation.y = side * (Math.PI / 2);

    const seat = sh(new THREE.Mesh(benchSeatGeo, pool.materials.curbStone));
    seat.position.y = 0.42;
    bench.add(seat);

    const back = sh(new THREE.Mesh(benchBackGeo, pool.materials.terracotta));
    back.position.set(0, 0.65, -0.2);
    back.rotation.x = -0.14;
    bench.add(back);

    ([-0.62, 0.62] as const).forEach((lx) => {
      const leg = sh(new THREE.Mesh(benchLegGeo, pool.materials.steelDark));
      leg.position.set(lx, 0.21, 0);
      bench.add(leg);
    });

    group.add(bench);
  });

  // 2 cột đèn vườn lùn chiếu sáng nhẹ
  ([-1, 1] as const).forEach((side) => {
    const bollard = createEntryBollard(pool, localGeos, castShadow);
    bollard.position.set(0, 0.06, side * 2.45);
    group.add(bollard);
  });

  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    kind: 'staff_parking',
    vehiclesGroup: new THREE.Group(),
    dispose: (): void => {
      localGeos.forEach((g) => g.dispose());
      if (ownsPool) pool.dispose();
    },
  };

  return group;
}
