import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export interface BaseStructureOptions {
  /** Hệ số phóng to/thu nhỏ (mặc định: 1) */
  scale?: number;
  /** Tọa độ [x, y, z] đặt công trình (mặc định: [0, 0, 0]) */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y tính bằng radian (mặc định: 0) */
  rotationY?: number;
  /** Bật castShadow & receiveShadow (mặc định: true) */
  castShadow?: boolean;
  /** Bật đèn PointLight nhẹ tại các trụ đèn (mặc định: true) */
  includeLights?: boolean;
  /** Hàm lấy cao độ mặt đồi Y(x, z) để từng nhịp hàng rào bám sát địa hình 3D */
  getElevation?: (x: number, z: number) => number;
}

export interface MainGateOptions extends BaseStructureOptions {
  /** Góc mở cánh cổng vào trong tính bằng radian (0 = đóng kín, mặc định: 1.15 ~ 66°) */
  doorOpenAngle?: number;
  /** Hiển thị tấm nền lối đi dưới cổng (mặc định: false để phẳng liền với đường sẵn có) */
  includePathway?: boolean;
}

export interface InnerGateOptions extends BaseStructureOptions {
  /** Hiển thị tấm nền lối đi dưới cổng (mặc định: false để phẳng liền với đường sẵn có) */
  includePathway?: boolean;
}

export interface FenceSegmentOptions {
  /** Chiều dài mỗi nhịp hàng rào chuẩn (mặc định: 3.4) */
  bayLength?: number;
  /** Chiều cao tổng phần tường + chấn song (mặc định: 2.05) */
  height?: number;
  /** Chu kỳ đặt đèn trên trụ: 2 = cách 1 trụ có 1 đèn (mặc định: 2) */
  lanternInterval?: number;
  /** Có đặt trụ đầu tiên không (tắt khi nối sát vào trụ cổng, mặc định: true) */
  includeStartPillar?: boolean;
  /** Có đặt trụ cuối cùng không (tắt khi nối sát vào trụ cổng, mặc định: true) */
  includeEndPillar?: boolean;
  /** Bật đổ bóng (mặc định: true) */
  castShadow?: boolean;
  /** Bật PointLight trên đèn trụ (tắt nếu rải nhiều trụ để tối ưu FPS, mặc định: false) */
  includeLights?: boolean;
  /** Hàm lấy cao độ mặt đồi Y(x, z) để từng nhịp hàng rào bám sát địa hình 3D */
  getElevation?: (x: number, z: number) => number;
}

export interface CircularFenceOptions extends FenceSegmentOptions {
  /** Bán kính vòng tường tròn */
  radius: number;
  /** Góc bắt đầu (radian) */
  startAngle: number;
  /** Góc kết thúc (radian) */
  endAngle: number;
  /** Tâm vòng tròn [x, y, z] (mặc định: [0, 0, 0]) */
  center?: [number, number, number];
}

export interface StructureAttachPoints {
  /** Điểm nối hàng rào bên trái theo tọa độ local */
  left: THREE.Vector3;
  /** Điểm nối hàng rào bên phải theo tọa độ local */
  right: THREE.Vector3;
}

export interface CemeteryStructureUserData {
  attachPoints?: StructureAttachPoints;
  setDoorOpenAngle?: (radians: number) => void;
  update: (elapsedTime: number) => void;
  dispose: () => void;
}

export type CemeteryStructureGroup = THREE.Group & {
  userData: CemeteryStructureUserData;
};

// ============================================================================
// SHARED MATERIAL PALETTE & RESOURCE TRACKER
// ============================================================================

interface SharedToolkit {
  stoneMat: THREE.MeshStandardMaterial;
  stoneTrimMat: THREE.MeshStandardMaterial;
  pathMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  roofRidgeMat: THREE.MeshStandardMaterial;
  bronzeMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  lanternGlowMat: THREE.MeshStandardMaterial;
  lights: THREE.PointLight[];
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  applyShadow: (mesh: THREE.Mesh) => THREE.Mesh;
  disposeAll: () => void;
}

function createToolkit(castShadow: boolean): SharedToolkit {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const lights: THREE.PointLight[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      roughness: 0.78,
      metalness: 0.05,
      flatShading: true,
    })
  );

  const stoneTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb7b3aa,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: true,
    })
  );

  const pathMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbc7c2,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd16734,
      roughness: 0.62,
      metalness: 0.08,
      flatShading: true,
    })
  );

  const roofRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb85224,
      roughness: 0.55,
      metalness: 0.12,
      flatShading: true,
    })
  );

  const bronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8733c,
      roughness: 0.35,
      metalness: 0.75,
      flatShading: true,
    })
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0be59,
      emissive: 0x5c3a0a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.68,
      flatShading: true,
    })
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a2f2a,
      roughness: 0.45,
      metalness: 0.72,
    })
  );

  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffb338,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.05,
    })
  );

  const applyShadow = (mesh: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  return {
    stoneMat,
    stoneTrimMat,
    pathMat,
    roofMat,
    roofRidgeMat,
    bronzeMat,
    goldMat,
    ironMat,
    lanternGlowMat,
    lights,
    trackGeo,
    applyShadow,
    disposeAll: (): void => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// INTERNAL ARCHITECTURAL HELPERS
// ============================================================================

/** Tạo hình chóp cụt đáy chữ nhật chuẩn trục X-Z (không bị xéo khi tỷ lệ width != depth) */
function createRectangularFrustumGeometry(
  bottomW: number,
  bottomD: number,
  topW: number,
  topD: number,
  height: number
): THREE.BufferGeometry {
  const bw = bottomW / 2;
  const bd = bottomD / 2;
  const tw = topW / 2;
  const td = topD / 2;
  const h = height;

  const b0: [number, number, number] = [-bw, 0, bd];
  const b1: [number, number, number] = [bw, 0, bd];
  const b2: [number, number, number] = [bw, 0, -bd];
  const b3: [number, number, number] = [-bw, 0, -bd];
  const t0: [number, number, number] = [-tw, h, td];
  const t1: [number, number, number] = [tw, h, td];
  const t2: [number, number, number] = [tw, h, -td];
  const t3: [number, number, number] = [-tw, h, -td];

  const vertices: number[] = [
    // Front (+Z)
    ...b0, ...b1, ...t1, ...b0, ...t1, ...t0,
    // Right (+X)
    ...b1, ...b2, ...t2, ...b1, ...t2, ...t1,
    // Back (-Z)
    ...b2, ...b3, ...t3, ...b2, ...t3, ...t2,
    // Left (-X)
    ...b3, ...b0, ...t0, ...b3, ...t0, ...t3,
    // Top (+Y)
    ...t0, ...t1, ...t2, ...t0, ...t2, ...t3,
    // Bottom (-Y)
    ...b3, ...b2, ...b1, ...b3, ...b1, ...b0,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Tạo mái ngói Việt 2 độ dốc chuẩn đối xứng, gờ chéo và đao góc dính khít 4 góc mái */
function buildVietnameseRoof(
  tk: SharedToolkit,
  width: number,
  depth: number,
  height: number
): THREE.Group {
  const roofGroup = new THREE.Group();

  // Xà đỡ dưới mái
  const underBeamH = 0.22;
  const underBeam = tk.applyShadow(
    new THREE.Mesh(
      tk.trackGeo(new THREE.BoxGeometry(width * 0.78, underBeamH, depth * 0.56)),
      tk.roofRidgeMat
    )
  );
  underBeam.position.y = underBeamH / 2;
  roofGroup.add(underBeam);

  // Tầng mái dưới (vươn rộng, độ dốc thoai thoải)
  const lowerH = height * 0.36;
  const midW = width * 0.84;
  const midD = depth * 0.68;
  const lowerSlope = tk.applyShadow(
    new THREE.Mesh(
      tk.trackGeo(createRectangularFrustumGeometry(width, depth, midW, midD, lowerH)),
      tk.roofMat
    )
  );
  lowerSlope.position.y = underBeamH;
  roofGroup.add(lowerSlope);

  // Tầng mái trên (dốc hơn, thu về bờ nóc dài)
  const upperH = height * 0.64;
  const ridgeW = width * 0.54;
  const ridgeD = 0.24;
  const upperSlope = tk.applyShadow(
    new THREE.Mesh(
      tk.trackGeo(createRectangularFrustumGeometry(midW, midD, ridgeW, ridgeD, upperH)),
      tk.roofMat
    )
  );
  upperSlope.position.y = underBeamH + lowerH;
  roofGroup.add(upperSlope);

  // Diềm mái ngang viền quanh chân mái
  const eaveTrim = tk.applyShadow(
    new THREE.Mesh(
      tk.trackGeo(new THREE.BoxGeometry(width + 0.08, 0.09, depth + 0.08)),
      tk.roofRidgeMat
    )
  );
  eaveTrim.position.y = underBeamH + 0.03;
  roofGroup.add(eaveTrim);

  // Bờ nóc ngang trên đỉnh mái
  const topY = underBeamH + height;
  const ridge = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(ridgeW + 0.14, 0.22, 0.28)), tk.roofRidgeMat)
  );
  ridge.position.y = topY + 0.06;
  roofGroup.add(ridge);

  // 2 kìm nóc cách điệu gắn chặt hai đầu bờ nóc
  ([-1, 1] as const).forEach((side) => {
    const finial = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.24, 0.38, 0.28)), tk.roofRidgeMat)
    );
    finial.position.set(side * (ridgeW / 2 + 0.02), topY + 0.24, 0);
    roofGroup.add(finial);
  });

  // 4 gờ mái chéo (hip ridges) + 4 đao góc gắn khít đúng tọa độ góc mái
  const upVec = new THREE.Vector3(0, 1, 0);
  const cornerSigns: [-1 | 1, -1 | 1][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  cornerSigns.forEach(([sx, sz]) => {
    const pBottom = new THREE.Vector3(sx * (width / 2), underBeamH + 0.05, sz * (depth / 2));
    const pMid = new THREE.Vector3(sx * (midW / 2), underBeamH + lowerH, sz * (midD / 2));
    const pTop = new THREE.Vector3(sx * (ridgeW / 2), topY, sz * (ridgeD / 2));

    // Nối 2 đoạn gờ chéo bám sát bề mặt mái
    [
      [pBottom, pMid],
      [pMid, pTop],
    ].forEach(([a, b]) => {
      const segDir = new THREE.Vector3().subVectors(b, a);
      const segLen = segDir.length();
      const hipBar = tk.applyShadow(
        new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.13, segLen + 0.06, 0.13)), tk.roofRidgeMat)
      );
      hipBar.position.addVectors(a, b).multiplyScalar(0.5);
      hipBar.quaternion.setFromUnitVectors(upVec, segDir.clone().normalize());
      roofGroup.add(hipBar);
    });

    // Đao góc vểnh lên dính liền vào đầu góc mái (không bị tách rời)
    const eaveTip = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.24)), tk.roofRidgeMat)
    );
    eaveTip.position.set(pBottom.x - sx * 0.04, pBottom.y + 0.14, pBottom.z - sz * 0.04);
    eaveTip.rotation.z = sx * -0.32;
    eaveTip.rotation.x = sz * 0.32;
    roofGroup.add(eaveTip);
  });

  return roofGroup;
}

/** Tạo trụ đá bậc thang có nẹp chỉ đồng đứng */
function buildSteppedStonePillar(
  tk: SharedToolkit,
  width: number,
  height: number,
  withGoldPanel: boolean
): THREE.Group {
  const pillar = new THREE.Group();

  // Chân đế 2 bậc
  const base1 = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width * 1.38, 0.26, width * 1.38)), tk.stoneTrimMat)
  );
  base1.position.y = 0.13;
  pillar.add(base1);

  const base2 = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width * 1.18, 0.34, width * 1.18)), tk.stoneMat)
  );
  base2.position.y = 0.43;
  pillar.add(base2);

  // Thân trụ chính
  const shaftHeight = Math.max(0.6, height - 0.92);
  const shaft = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width, shaftHeight, width)), tk.stoneMat)
  );
  shaft.position.y = 0.6 + shaftHeight / 2;
  pillar.add(shaft);

  // Nẹp viền vàng đồng trên 2 mặt trước/sau của trụ
  if (withGoldPanel) {
    const frameW = width * 0.62;
    const frameH = shaftHeight * 0.78;
    ([-1, 1] as const).forEach((dir) => {
      const panel = tk.applyShadow(
        new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(frameW, frameH, 0.04)), tk.goldMat)
      );
      panel.position.set(0, 0.6 + shaftHeight / 2, dir * (width / 2 + 0.01));
      pillar.add(panel);

      const inset = tk.applyShadow(
        new THREE.Mesh(
          tk.trackGeo(new THREE.BoxGeometry(frameW - 0.12, frameH - 0.12, 0.05)),
          tk.stoneTrimMat
        )
      );
      inset.position.set(0, 0.6 + shaftHeight / 2, dir * (width / 2 + 0.015));
      pillar.add(inset);
    });
  }

  // Đầu trụ loe nhẹ
  const cap = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width * 1.24, 0.32, width * 1.24)), tk.stoneTrimMat)
  );
  cap.position.y = height - 0.16;
  pillar.add(cap);

  return pillar;
}

/** Tạo đèn đá vuông phát sáng đặt trên đỉnh trụ hoặc lối đi */
function buildStoneLantern(
  tk: SharedToolkit,
  scale: number,
  addPointLight: boolean
): THREE.Group {
  const lantern = new THREE.Group();

  const base = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.52)), tk.stoneTrimMat)
  );
  base.position.y = 0.07;
  lantern.add(base);

  const glowCore = new THREE.Mesh(
    tk.trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.32)),
    tk.lanternGlowMat
  );
  glowCore.position.y = 0.31;
  lantern.add(glowCore);

  // 4 khung góc đèn
  const corners: [number, number][] = [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ];
  corners.forEach(([x, z]) => {
    const post = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.05, 0.36, 0.05)), tk.stoneMat)
    );
    post.position.set(x, 0.31, z);
    lantern.add(post);
  });

  // Mái đèn chóp nhỏ
  const roof = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.ConeGeometry(0.42, 0.24, 4)), tk.stoneMat)
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.6;
  lantern.add(roof);

  if (addPointLight) {
    const light = new THREE.PointLight(0xffb84d, 1.1, 8, 1.8);
    light.position.set(0, 0.35, 0);
    lantern.add(light);
    tk.lights.push(light);
  }

  lantern.scale.setScalar(scale);
  return lantern;
}

/** Tạo trụ cột đá bậc nhỏ có đèn đá đặt trên đỉnh (dùng cho 2 đèn trước mặt cổng) */
function buildLanternBollard(
  tk: SharedToolkit,
  pedestalHeight: number,
  lanternScale: number,
  addPointLight: boolean
): THREE.Group {
  const bollard = new THREE.Group();

  // Chân đế 2 bậc
  const foot1 = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.76, 0.14, 0.76)), tk.stoneTrimMat)
  );
  foot1.position.y = 0.07;
  bollard.add(foot1);

  const foot2 = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.62, 0.14, 0.62)), tk.stoneMat)
  );
  foot2.position.y = 0.21;
  bollard.add(foot2);

  // Thân cột đá ngắn
  const shaftH = Math.max(0.25, pedestalHeight - 0.4);
  const shaft = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.48, shaftH, 0.48)), tk.stoneMat)
  );
  shaft.position.y = 0.28 + shaftH / 2;
  bollard.add(shaft);

  // Vòng chỉ đồng mảnh gần đầu cột
  const collar = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.53, 0.06, 0.53)), tk.bronzeMat)
  );
  collar.position.y = pedestalHeight - 0.17;
  bollard.add(collar);

  // Mũ đầu cột đỡ đèn
  const cap = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.6, 0.12, 0.6)), tk.stoneTrimMat)
  );
  cap.position.y = pedestalHeight - 0.06;
  bollard.add(cap);

  // Đèn đá gắn trên đỉnh cột
  const lantern = buildStoneLantern(tk, lanternScale, addPointLight);
  lantern.position.y = pedestalHeight;
  bollard.add(lantern);

  return bollard;
}

/** Tạo 1 cánh cổng sắt đồng mở xoay quanh bản lề (pivot ở x = 0) */
function buildIronGateLeaf(
  tk: SharedToolkit,
  width: number,
  height: number,
  side: -1 | 1
): THREE.Group {
  const pivot = new THREE.Group();
  const dir = -side; // hướng mở vào tâm khung

  // Khung bao cánh
  const frameThick = 0.08;
  const topBar = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width, frameThick, 0.08)), tk.ironMat)
  );
  topBar.position.set(dir * (width / 2), height - frameThick / 2, 0);
  pivot.add(topBar);

  const midBar = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width, frameThick * 0.8, 0.07)), tk.ironMat)
  );
  midBar.position.set(dir * (width / 2), height * 0.32, 0);
  pivot.add(midBar);

  // Panel đặc phía dưới cánh cổng
  const bottomPanel = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(width - 0.08, height * 0.28, 0.06)), tk.ironMat)
  );
  bottomPanel.position.set(dir * (width / 2), height * 0.16, 0);
  pivot.add(bottomPanel);

  // 2 khung đứng
  [0.04, width - 0.04].forEach((offset) => {
    const stile = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(frameThick, height, 0.08)), tk.ironMat)
    );
    stile.position.set(dir * offset, height / 2, 0);
    pivot.add(stile);
  });

  // Các thanh chấn song đứng
  const barCount = Math.max(4, Math.floor(width / 0.24));
  for (let i = 1; i < barCount; i++) {
    const xPos = dir * ((width / barCount) * i);
    const picket = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.035, height * 0.68, 0.035)), tk.ironMat)
    );
    picket.position.set(xPos, height * 0.65, 0);
    pivot.add(picket);
  }

  // Hoa văn ô vuông đồng ở tâm cánh
  const emblem = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.TorusGeometry(Math.min(width, height) * 0.14, 0.025, 6, 4)), tk.bronzeMat)
  );
  emblem.position.set(dir * (width / 2), height * 0.62, 0);
  pivot.add(emblem);

  return pivot;
}

/** Tạo 1 nhịp hàng rào module dài `bayLength` nằm dọc theo trục X từ -bayLength/2 đến +bayLength/2 */
function buildFenceBayMesh(
  tk: SharedToolkit,
  bayLength: number,
  height: number
): THREE.Group {
  const bay = new THREE.Group();
  const baseWallH = height * 0.34;
  const railBottomY = baseWallH + 0.12;
  const railTopY = height - 0.36;
  const picketH = railTopY - railBottomY;

  // Tường đá chân đế thấp
  const baseWall = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(bayLength, baseWallH, 0.34)), tk.stoneMat)
  );
  baseWall.position.y = baseWallH / 2;
  bay.add(baseWall);

  // Gờ đá chân dưới cùng
  const plinth = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(bayLength, 0.16, 0.44)), tk.stoneTrimMat)
  );
  plinth.position.y = 0.08;
  bay.add(plinth);

  // Gờ mũ tường thấp + chỉ đồng mảnh
  const wallLedge = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(bayLength, 0.1, 0.4)), tk.stoneTrimMat)
  );
  wallLedge.position.y = baseWallH + 0.05;
  bay.add(wallLedge);

  // Thanh ngang trên & dưới của khung chấn song
  [railBottomY + 0.08, railTopY - 0.04].forEach((ry) => {
    const rail = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(bayLength, 0.06, 0.08)), tk.ironMat)
    );
    rail.position.y = ry;
    bay.add(rail);
  });

  // Hàng chấn song đứng
  const picketCount = Math.max(6, Math.round(bayLength / 0.24));
  const picketGeo = tk.trackGeo(new THREE.BoxGeometry(0.04, picketH, 0.04));
  for (let i = 1; i < picketCount; i++) {
    const x = -bayLength / 2 + (bayLength / picketCount) * i;
    const picket = tk.applyShadow(new THREE.Mesh(picketGeo, tk.ironMat));
    picket.position.set(x, railBottomY + picketH / 2, 0);
    bay.add(picket);
  }

  // Ô hoa văn đồng ở tâm nhịp rào
  const motifBox = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.06)), tk.ironMat)
  );
  motifBox.position.y = railBottomY + picketH / 2;
  bay.add(motifBox);

  const motifRing = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.TorusGeometry(0.17, 0.025, 6, 16)), tk.bronzeMat)
  );
  motifRing.position.y = railBottomY + picketH / 2;
  bay.add(motifRing);

  // Dầm đá đỡ mái ngói trên cùng
  const topBeam = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(bayLength, 0.12, 0.3)), tk.stoneMat)
  );
  topBeam.position.y = height - 0.26;
  bay.add(topBeam);

  // Mái ngói cam vát 2 chiều che đỉnh hàng rào
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.28, 0);
  roofShape.lineTo(0.28, 0);
  roofShape.lineTo(0.12, 0.24);
  roofShape.lineTo(-0.12, 0.24);
  roofShape.closePath();

  const copingGeo = tk.trackGeo(
    new THREE.ExtrudeGeometry(roofShape, { depth: bayLength, bevelEnabled: false })
  );
  copingGeo.rotateY(Math.PI / 2);
  copingGeo.translate(-bayLength / 2, height - 0.2, 0);
  const coping = tk.applyShadow(new THREE.Mesh(copingGeo, tk.roofMat));
  bay.add(coping);

  return bay;
}

/** Tạo 1 trụ hàng rào độc lập (tùy chọn gắn đèn đá phát sáng trên đỉnh) */
function buildFencePillarMesh(
  tk: SharedToolkit,
  height: number,
  hasLantern: boolean,
  addPointLight: boolean
): THREE.Group {
  const pillar = buildSteppedStonePillar(tk, 0.56, height + 0.18, false);
  if (hasLantern) {
    const lantern = buildStoneLantern(tk, 1.05, addPointLight);
    lantern.position.y = height + 0.18;
    pillar.add(lantern);
  } else {
    const flatCap = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.54, 0.14, 0.54)), tk.stoneMat)
    );
    flatCap.position.y = height + 0.25;
    pillar.add(flatCap);
  }
  return pillar;
}

// ============================================================================
// 1. CỔNG TRƯỚC — TAM QUAN CHÍNH (CÓ CÁNH CỔNG MỞ)
// ============================================================================

export function createMainEntranceGate(
  options: MainGateOptions = {}
): CemeteryStructureGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    castShadow = true,
    includeLights = true,
    doorOpenAngle = 1.15,
    includePathway = false,
  } = options;

  const tk = createToolkit(castShadow);
  const group = new THREE.Group() as CemeteryStructureGroup;
  group.name = 'MainEntranceGate_TamQuan';

  const mainSpan = 4.6; // Khoảng thông thủy lối chính
  const sideSpan = 2.4; // Khoảng thông thủy mỗi lối phụ
  const mainPillarH = 4.8;
  const sidePillarH = 3.4;

  // 2 trụ chính giữa
  ([-1, 1] as const).forEach((side) => {
    const mainPillar = buildSteppedStonePillar(tk, 0.82, mainPillarH, true);
    mainPillar.position.set(side * (mainSpan / 2), 0, 0);
    group.add(mainPillar);

    // 2 trụ phụ ngoài cùng
    const outerX = side * (mainSpan / 2 + sideSpan);
    const sidePillar = buildSteppedStonePillar(tk, 0.68, sidePillarH, false);
    sidePillar.position.set(outerX, 0, 0);
    group.add(sidePillar);

    // Cột đèn đá bậc nhỏ đặt hai bên mặt trước lối vào
    const entryBollard = buildLanternBollard(tk, 0.95, 0.92, includeLights);
    entryBollard.position.set(outerX, 0, 1.25);
    group.add(entryBollard);
  });

  // Dầm ngang chính + bảng hoành phi viền vàng đồng
  const mainBeam = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(mainSpan + 0.4, 0.92, 0.72)), tk.stoneMat)
  );
  mainBeam.position.y = mainPillarH - 0.56;
  group.add(mainBeam);

  ([-1, 1] as const).forEach((dir) => {
    const plaqueFrame = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(3.2, 0.62, 0.08)), tk.bronzeMat)
    );
    plaqueFrame.position.set(0, mainPillarH - 0.56, dir * 0.37);
    group.add(plaqueFrame);

    const plaqueFace = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(2.96, 0.46, 0.09)), tk.goldMat)
    );
    plaqueFace.position.set(0, mainPillarH - 0.56, dir * 0.38);
    group.add(plaqueFace);
  });

  // Con sơn góc trang trí dưới dầm chính
  ([-1, 1] as const).forEach((side) => {
    const bracket = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.14)), tk.goldMat)
    );
    bracket.position.set(side * (mainSpan / 2 - 0.64), mainPillarH - 1.24, 0);
    group.add(bracket);
  });

  // Mái ngói chính bề thế ở giữa
  const mainRoof = buildVietnameseRoof(tk, mainSpan + 2.6, 2.75, 1.65);
  mainRoof.position.y = mainPillarH - 0.06;
  group.add(mainRoof);

  // Dầm phụ + mái ngói phụ 2 bên
  ([-1, 1] as const).forEach((side) => {
    const centerX = side * (mainSpan / 2 + sideSpan / 2);
    const sideBeam = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(sideSpan, 0.54, 0.56)), tk.stoneMat)
    );
    sideBeam.position.set(centerX, sidePillarH - 0.38, 0);
    group.add(sideBeam);

    const sideRoof = buildVietnameseRoof(tk, sideSpan + 1.55, 2.1, 1.15);
    sideRoof.position.set(centerX, sidePillarH - 0.06, 0);
    group.add(sideRoof);
  });

  // Cánh cổng sắt đồng mở vào trong (2 cánh chính + 2 cánh phụ)
  const leftMainDoor = buildIronGateLeaf(tk, mainSpan / 2 - 0.46, 3.05, -1);
  leftMainDoor.position.set(-mainSpan / 2 + 0.42, 0.08, 0);
  group.add(leftMainDoor);

  const rightMainDoor = buildIronGateLeaf(tk, mainSpan / 2 - 0.46, 3.05, 1);
  rightMainDoor.position.set(mainSpan / 2 - 0.42, 0.08, 0);
  group.add(rightMainDoor);

  const leftSideDoor = buildIronGateLeaf(tk, sideSpan - 0.78, 2.25, -1);
  leftSideDoor.position.set(-mainSpan / 2 - sideSpan + 0.36, 0.08, 0);
  group.add(leftSideDoor);

  const rightSideDoor = buildIronGateLeaf(tk, sideSpan - 0.78, 2.25, 1);
  rightSideDoor.position.set(mainSpan / 2 + sideSpan - 0.36, 0.08, 0);
  group.add(rightSideDoor);

  const setDoorOpenAngle = (radians: number): void => {
    const clamped = Math.max(0, Math.min(Math.PI * 0.78, radians));
    leftMainDoor.rotation.y = clamped;
    rightMainDoor.rotation.y = -clamped;
    leftSideDoor.rotation.y = clamped * 0.85;
    rightSideDoor.rotation.y = -clamped * 0.85;
  };
  setDoorOpenAngle(doorOpenAngle);

  // Đường nền lối vào trước-sau (không tràn ngang gây vướng hàng rào)
  if (includePathway) {
    const pathSlab = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(mainSpan + sideSpan * 2 + 0.4, 0.08, 3.4)), tk.pathMat)
    );
    pathSlab.position.y = 0.04;
    group.add(pathSlab);
  }

  const outerAttachX = mainSpan / 2 + sideSpan + 0.34;
  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    attachPoints: {
      left: new THREE.Vector3(-outerAttachX, 0, 0),
      right: new THREE.Vector3(outerAttachX, 0, 0),
    },
    setDoorOpenAngle,
    update: (elapsedTime: number): void => {
      tk.lanternGlowMat.emissiveIntensity = 1.5 + Math.sin(elapsedTime * 2.0) * 0.15;
    },
    dispose: tk.disposeAll,
  };

  return group;
}

// ============================================================================
// 2. CỔNG SAU — VÒM NGHI MÔN (CHỈ LỐI VÀO TRƯỚC-SAU, HAI BÊN GỌN ĐỂ GẮN HÀNG RÀO)
// ============================================================================

export function createInnerCeremonialGate(
  options: InnerGateOptions = {}
): CemeteryStructureGroup {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    castShadow = true,
    includeLights = true,
    includePathway = false,
  } = options;

  const tk = createToolkit(castShadow);
  const group = new THREE.Group() as CemeteryStructureGroup;
  group.name = 'InnerCeremonialGate_NghiMon';

  const span = 4.4;
  const pillarH = 4.65;

  // 2 trụ đá thanh thoát có chỉ vàng đồng (không làm cánh/bục nhô ra 2 bên hông)
  ([-1, 1] as const).forEach((side) => {
    const pillar = buildSteppedStonePillar(tk, 0.78, pillarH, true);
    pillar.position.set(side * (span / 2), 0, 0);
    group.add(pillar);

    // Cột đèn đá bậc nhỏ đặt trước chân trụ (nằm gọn phía trước, không vướng hàng rào hai bên)
    const entryBollard = buildLanternBollard(tk, 0.82, 0.82, includeLights);
    entryBollard.position.set(side * (span / 2), 0, 1.15);
    group.add(entryBollard);
  });

  // Dầm ngang + khung phù hiệu Hoa Sen vàng ở tâm (đồng bộ với Đài Tưởng Niệm)
  const crossBeam = tk.applyShadow(
    new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(span + 0.2, 0.86, 0.66)), tk.stoneMat)
  );
  crossBeam.position.y = pillarH - 0.54;
  group.add(crossBeam);

  ([-1, 1] as const).forEach((dir) => {
    const trimFrame = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(2.9, 0.56, 0.06)), tk.goldMat)
    );
    trimFrame.position.set(0, pillarH - 0.54, dir * 0.34);
    group.add(trimFrame);

    const innerPanel = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(2.74, 0.42, 0.07)), tk.stoneTrimMat)
    );
    innerPanel.position.set(0, pillarH - 0.54, dir * 0.35);
    group.add(innerPanel);

    // Phù hiệu tròn Hoa Sen vàng nổi giữa dầm
    const medallion = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.09, 16)), tk.goldMat)
    );
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, pillarH - 0.54, dir * 0.38);
    group.add(medallion);
  });

  // Con sơn góc dưới dầm
  ([-1, 1] as const).forEach((side) => {
    const bracket = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.14)), tk.goldMat)
    );
    bracket.position.set(side * (span / 2 - 0.6), pillarH - 1.18, 0);
    group.add(bracket);
  });

  // Mái ngói cam 1 tầng thanh thoát
  const roof = buildVietnameseRoof(tk, span + 2.4, 2.55, 1.55);
  roof.position.y = pillarH - 0.06;
  group.add(roof);

  // Chỉ giữ đường nền trước-sau đúng bề rộng cổng (hai bên hông trống sạch để gắn hàng rào)
  if (includePathway) {
    const frontBackPath = tk.applyShadow(
      new THREE.Mesh(tk.trackGeo(new THREE.BoxGeometry(span - 0.6, 0.08, 4.4)), tk.pathMat)
    );
    frontBackPath.position.y = 0.04;
    group.add(frontBackPath);
  }

  const attachX = span / 2 + 0.39;
  group.scale.setScalar(scale);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    attachPoints: {
      left: new THREE.Vector3(-attachX, 0, 0),
      right: new THREE.Vector3(attachX, 0, 0),
    },
    update: (elapsedTime: number): void => {
      tk.lanternGlowMat.emissiveIntensity = 1.5 + Math.sin(elapsedTime * 2.0) * 0.15;
    },
    dispose: tk.disposeAll,
  };

  return group;
}

// ============================================================================
// 3. HỆ HÀNG RÀO MODULE — RẢI THẲNG & RẢI CONG THEO VÒNG TRÒN
// ============================================================================

/** Tạo đoạn hàng rào thẳng nối tự động từ điểm `start` đến điểm `end` */
export function createStraightFence(
  start: [number, number, number],
  end: [number, number, number],
  options: FenceSegmentOptions = {}
): CemeteryStructureGroup {
  const {
    bayLength = 3.4,
    height = 2.05,
    lanternInterval = 2,
    includeStartPillar = true,
    includeEndPillar = true,
    castShadow = true,
    includeLights = false,
    getElevation,
  } = options;

  const tk = createToolkit(castShadow);
  const group = new THREE.Group() as CemeteryStructureGroup;
  group.name = 'StraightFenceSegment';

  const pStart = new THREE.Vector3(start[0], start[1], start[2]);
  const pEnd = new THREE.Vector3(end[0], end[1], end[2]);
  const delta = new THREE.Vector3().subVectors(pEnd, pStart);
  const totalDist = delta.length();

  if (totalDist > 0.2) {
    const bayCount = Math.max(1, Math.round(totalDist / bayLength));
    const actualBayLen = totalDist / bayCount;
    const angleY = Math.atan2(-delta.z, delta.x);

    group.position.copy(pStart);
    group.rotation.y = angleY;

    const dirX = delta.x / totalDist;
    const dirZ = delta.z / totalDist;

    for (let i = 0; i < bayCount; i++) {
      const dist = actualBayLen * (i + 0.5);
      const wx = pStart.x + dirX * dist;
      const wz = pStart.z + dirZ * dist;
      const bay = buildFenceBayMesh(tk, actualBayLen + 0.06, height);
      bay.position.x = dist;
      if (getElevation) {
        bay.position.y = getElevation(wx, wz) - pStart.y - 0.12;
      }
      group.add(bay);
    }

    for (let i = 0; i <= bayCount; i++) {
      if (i === 0 && !includeStartPillar) continue;
      if (i === bayCount && !includeEndPillar) continue;
      const dist = actualBayLen * i;
      const wx = pStart.x + dirX * dist;
      const wz = pStart.z + dirZ * dist;
      const hasLantern = lanternInterval > 0 && i % lanternInterval === 0;
      const pillar = buildFencePillarMesh(tk, height, hasLantern, includeLights && hasLantern);
      pillar.position.x = dist;
      if (getElevation) {
        pillar.position.y = getElevation(wx, wz) - pStart.y - 0.12;
      }
      group.add(pillar);
    }
  }

  group.userData = {
    update: (elapsedTime: number): void => {
      tk.lanternGlowMat.emissiveIntensity = 1.5 + Math.sin(elapsedTime * 2.0) * 0.15;
    },
    dispose: tk.disposeAll,
  };

  return group;
}

/** Tạo cung hàng rào cong chạy theo vòng tường tròn bao quanh khu mộ */
export function createCircularFence(
  options: CircularFenceOptions
): CemeteryStructureGroup {
  const {
    radius,
    startAngle,
    endAngle,
    center = [0, 0, 0],
    bayLength = 3.4,
    height = 2.05,
    lanternInterval = 2,
    includeStartPillar = true,
    includeEndPillar = true,
    castShadow = true,
    includeLights = false,
    getElevation,
  } = options;

  const tk = createToolkit(castShadow);
  const group = new THREE.Group() as CemeteryStructureGroup;
  group.name = 'CircularFenceArc';
  group.position.set(center[0], center[1], center[2]);

  const arcSpan = endAngle - startAngle;
  const arcLength = Math.abs(arcSpan) * radius;

  if (arcLength > 0.2) {
    const bayCount = Math.max(1, Math.round(arcLength / bayLength));
    const stepAngle = arcSpan / bayCount;
    const chordLength = 2 * radius * Math.sin(Math.abs(stepAngle) / 2);

    for (let i = 0; i < bayCount; i++) {
      const a1 = startAngle + stepAngle * i;
      const a2 = startAngle + stepAngle * (i + 1);
      const midA = (a1 + a2) / 2;
      const midR = radius * Math.cos(stepAngle / 2);

      const bx = Math.cos(midA) * midR;
      const bz = Math.sin(midA) * midR;
      const bayY = getElevation ? getElevation(center[0] + bx, center[2] + bz) - center[1] - 0.12 : 0;
      const bay = buildFenceBayMesh(tk, chordLength + 0.1, height);
      bay.position.set(bx, bayY, bz);
      bay.rotation.y = -midA + Math.PI / 2;
      group.add(bay);
    }

    for (let i = 0; i <= bayCount; i++) {
      if (i === 0 && !includeStartPillar) continue;
      if (i === bayCount && !includeEndPillar) continue;
      const a = startAngle + stepAngle * i;
      const px = Math.cos(a) * radius;
      const pz = Math.sin(a) * radius;
      const pillarY = getElevation ? getElevation(center[0] + px, center[2] + pz) - center[1] - 0.12 : 0;
      const hasLantern = lanternInterval > 0 && i % lanternInterval === 0;
      const pillar = buildFencePillarMesh(tk, height, hasLantern, includeLights && hasLantern);
      pillar.position.set(px, pillarY, pz);
      pillar.rotation.y = -a + Math.PI / 2;
      group.add(pillar);
    }
  }

  group.userData = {
    update: (elapsedTime: number): void => {
      tk.lanternGlowMat.emissiveIntensity = 1.5 + Math.sin(elapsedTime * 2.0) * 0.15;
    },
    dispose: tk.disposeAll,
  };

  return group;
}