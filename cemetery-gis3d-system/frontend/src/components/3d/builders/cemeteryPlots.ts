import * as THREE from 'three';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

export type PlotStatus = 'available' | 'reserved' | 'occupied';

export interface CemeteryPlotOptions {
  /** Trạng thái lô mộ: 'available' | 'reserved' | 'occupied' */
  status: PlotStatus;
  /** Mã lô hiển thị trên biển (VD: 'A-041', 'A-043', 'A-044') */
  code: string;
  /** Dòng phụ tùy chọn dưới mã lô (VD: tên người mất hoặc 'ĐÃ ĐẶT TRƯỚC') */
  subtitle?: string;
  /** Hệ số phóng to/thu nhỏ khớp tỷ lệ khu mộ (mặc định: 1) */
  scale?: number;
  /** Tọa độ [x, y, z] đặt lô mộ (mặc định: [0, 0, 0]) */
  position?: [number, number, number];
  /** Góc xoay quanh trục Y tính bằng radian (mặc định: 0) */
  rotationY?: number;
  /** Bật castShadow & receiveShadow (mặc định: true) */
  castShadow?: boolean;
  /** Pool dùng chung geometry/material khi render hàng trăm lô mộ để tối ưu FPS */
  sharedPool?: PlotAssetPool;
}

export interface CemeteryPlotUserData {
  status: PlotStatus;
  code: string;
  /** Cập nhật lại nội dung chữ trên biển mà không cần tạo lại mesh */
  setLabel: (code: string, subtitle?: string) => void;
  /** Giải phóng texture biển tên (và pool nếu là pool riêng) */
  dispose: () => void;
}

export type CemeteryPlotGroup = THREE.Group & {
  userData: CemeteryPlotUserData;
};

export interface PlotAssetPool {
  materials: {
    curbStone: THREE.MeshStandardMaterial;
    graniteDark: THREE.MeshStandardMaterial;
    graniteMid: THREE.MeshStandardMaterial;
    graniteLight: THREE.MeshStandardMaterial;
    bronze: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    ledAmber: THREE.MeshStandardMaterial;
  };
  geometries: {
    curb: THREE.BoxGeometry;
    baseTier1: THREE.BoxGeometry;
    baseTier2: THREE.BoxGeometry;
    bronzeTrimBand: THREE.BoxGeometry;
    topCoverSlab: THREE.BoxGeometry;
    steleShelf: THREE.BoxGeometry;
    steleBody: THREE.ExtrudeGeometry;
    lotusPetal: THREE.ExtrudeGeometry;
    urnBody: THREE.LatheGeometry;
    vaseBody: THREE.LatheGeometry;
    bollardShaft: THREE.BoxGeometry;
    bollardLed: THREE.BoxGeometry;
    bollardCap: THREE.CylinderGeometry;
    lecternPost: THREE.BoxGeometry;
    lecternHead: THREE.BoxGeometry;
    availablePad: THREE.BoxGeometry;
  };
  dispose: () => void;
}

// ============================================================================
// SHARED ASSET POOL (TỐI ƯU HIỆU NĂNG CHO 100+ LÔ MỘ TRONG CẢNH GIS 3D)
// ============================================================================

export function createPlotAssetPool(): PlotAssetPool {
  const materials = {
    curbStone: new THREE.MeshStandardMaterial({
      color: 0xcbc7be,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
    graniteDark: new THREE.MeshStandardMaterial({
      color: 0x353941,
      roughness: 0.52,
      metalness: 0.14,
      flatShading: true,
    }),
    graniteMid: new THREE.MeshStandardMaterial({
      color: 0x454a54,
      roughness: 0.56,
      metalness: 0.12,
      flatShading: true,
    }),
    graniteLight: new THREE.MeshStandardMaterial({
      color: 0x3b404a,
      roughness: 0.44,
      metalness: 0.18,
      flatShading: true,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0xb8753e,
      roughness: 0.34,
      metalness: 0.76,
      flatShading: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xebc062,
      emissive: 0x4a2e06,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.74,
      flatShading: true,
    }),
    ledAmber: new THREE.MeshStandardMaterial({
      color: 0xffe29e,
      emissive: 0xffb338,
      emissiveIntensity: 1.65,
      roughness: 0.25,
      metalness: 0.05,
    }),
  };

  // Biên dạng bia đá vát giật cấp (không mái — Mẫu A)
  const steleShape = new THREE.Shape();
  steleShape.moveTo(-0.46, 0);
  steleShape.lineTo(0.46, 0);
  steleShape.lineTo(0.46, 0.92);
  steleShape.lineTo(0.39, 0.99);
  steleShape.lineTo(0.32, 0.99);
  steleShape.lineTo(0.24, 1.07);
  steleShape.lineTo(-0.24, 1.07);
  steleShape.lineTo(-0.32, 0.99);
  steleShape.lineTo(-0.39, 0.99);
  steleShape.lineTo(-0.46, 0.92);
  steleShape.closePath();

  const steleBody = new THREE.ExtrudeGeometry(steleShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 1,
  });
  steleBody.translate(0, 0, -0.07);

  // Cánh hoa sen mini gắn đỉnh bia
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.lineTo(0.035, 0.05);
  petalShape.lineTo(0, 0.12);
  petalShape.lineTo(-0.035, 0.05);
  petalShape.closePath();
  const lotusPetal = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.018,
    bevelEnabled: false,
  });

  // Bát hương đồng (LatheGeometry 8 cạnh sắc nét)
  const urnPoints = [
    new THREE.Vector2(0.09, 0.0),
    new THREE.Vector2(0.11, 0.035),
    new THREE.Vector2(0.085, 0.06),
    new THREE.Vector2(0.145, 0.13),
    new THREE.Vector2(0.135, 0.2),
    new THREE.Vector2(0.105, 0.23),
    new THREE.Vector2(0.125, 0.255),
    new THREE.Vector2(0.095, 0.255),
    new THREE.Vector2(0.085, 0.19),
  ];
  const urnBody = new THREE.LatheGeometry(urnPoints, 8);

  // Lọ hoa đá mini hai bên bia
  const vasePoints = [
    new THREE.Vector2(0.055, 0.0),
    new THREE.Vector2(0.065, 0.03),
    new THREE.Vector2(0.045, 0.065),
    new THREE.Vector2(0.072, 0.15),
    new THREE.Vector2(0.048, 0.22),
    new THREE.Vector2(0.062, 0.26),
    new THREE.Vector2(0.044, 0.26),
  ];
  const vaseBody = new THREE.LatheGeometry(vasePoints, 6);

  const geometries = {
    curb: new THREE.BoxGeometry(1.66, 0.06, 2.46),
    baseTier1: new THREE.BoxGeometry(1.38, 0.16, 2.16),
    baseTier2: new THREE.BoxGeometry(1.14, 0.16, 1.88),
    bronzeTrimBand: new THREE.BoxGeometry(1.2, 0.025, 1.94),
    topCoverSlab: new THREE.BoxGeometry(0.96, 0.08, 1.46),
    steleShelf: new THREE.BoxGeometry(1.22, 0.2, 0.4),
    steleBody,
    lotusPetal,
    urnBody,
    vaseBody,
    bollardShaft: new THREE.BoxGeometry(0.17, 0.46, 0.17),
    bollardLed: new THREE.BoxGeometry(0.176, 0.045, 0.176),
    bollardCap: new THREE.CylinderGeometry(0.095, 0.135, 0.07, 4),
    lecternPost: new THREE.BoxGeometry(0.32, 0.34, 0.16),
    lecternHead: new THREE.BoxGeometry(0.84, 0.48, 0.09),
    availablePad: new THREE.BoxGeometry(1.38, 0.12, 2.16),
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
// DYNAMIC CANVAS TEXTURE CHO BIỂN MÃ LÔ (A-041, A-043, A-044)
// ============================================================================

function createPlaqueCanvasTexture(
  code: string,
  subtitle: string | undefined,
  status: PlotStatus
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Nền đá đen sang trọng
    ctx.fillStyle = status === 'reserved' ? '#1c1813' : '#12151c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Viền đôi vàng đồng
    ctx.strokeStyle = status === 'available' ? '#c8a951' : '#f0c45e';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    ctx.strokeStyle = 'rgba(240, 196, 94, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

    // Chữ mã lô sắc nét, to rõ
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (subtitle && subtitle.trim().length > 0) {
      ctx.font = 'bold 92px Inter, system-ui, sans-serif';
      ctx.fillText(code, canvas.width / 2, 108);

      ctx.fillStyle = '#f3c969';
      ctx.font = '600 38px Inter, system-ui, sans-serif';
      ctx.fillText(subtitle.trim().slice(0, 22), canvas.width / 2, 184);
    } else {
      ctx.font = 'bold 116px Inter, system-ui, sans-serif';
      ctx.fillText(code, canvas.width / 2, canvas.height / 2 + 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// ============================================================================
// HÀM TẠO LÔ MỘ THỐNG NHẤT CHO CẢ 3 TRẠNG THÁI (OCCUPIED / RESERVED / AVAILABLE)
// ============================================================================

export function createCemeteryPlot(options: CemeteryPlotOptions): CemeteryPlotGroup {
  const {
    status,
    code,
    subtitle,
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    castShadow = true,
    sharedPool,
  } = options;

  const ownsPool = !sharedPool;
  const pool = sharedPool ?? createPlotAssetPool();
  const { materials: mat, geometries: geo } = pool;

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  let currentPlaqueTex = createPlaqueCanvasTexture(code, subtitle, status);

  const plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: currentPlaqueTex,
    roughness: 0.32,
    metalness: 0.15,
  });
  localMats.push(plaqueFaceMat);

  const applyShadow = (mesh: THREE.Mesh): THREE.Mesh => {
    if (castShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  const group = new THREE.Group() as CemeteryPlotGroup;
  group.name = `CemeteryPlot_${status}_${code}`;

  // Bỏ lớp nền xám sáng dưới cùng để khối mộ đá tối ngồi trực tiếp lên thảm cỏ

  if (status === 'occupied') {
    // -----------------------------------------------------------------------
    // 1. MẪU MỘ ĐÃ AN TÁNG (BIA ĐÁ VÁT KHÔNG MÁI + BIỂN LỚN HƠN DỄ ĐỌC)
    // -----------------------------------------------------------------------
    const tier1 = applyShadow(new THREE.Mesh(geo.baseTier1, mat.graniteDark));
    tier1.position.y = 0.14;
    group.add(tier1);

    const trimBand = applyShadow(new THREE.Mesh(geo.bronzeTrimBand, mat.bronze));
    trimBand.position.y = 0.23;
    group.add(trimBand);

    const tier2 = applyShadow(new THREE.Mesh(geo.baseTier2, mat.graniteMid));
    tier2.position.y = 0.31;
    group.add(tier2);

    // Nắp đá granite sáng phía trước bia
    const coverSlab = applyShadow(new THREE.Mesh(geo.topCoverSlab, mat.graniteLight));
    coverSlab.position.set(0, 0.43, 0.18);
    group.add(coverSlab);

    // Bệ đỡ bia & 2 lọ hoa phía sau (-Z)
    const shelf = applyShadow(new THREE.Mesh(geo.steleShelf, mat.graniteDark));
    shelf.position.set(0, 0.42, -0.76);
    group.add(shelf);

    // Thân bia đá vát giật cấp (không mái)
    const stele = applyShadow(new THREE.Mesh(geo.steleBody, mat.graniteDark));
    stele.position.set(0, 0.52, -0.78);
    group.add(stele);

    // Nẹp chỉ đồng 2 bên hông bia
    const sideTrimGeo = new THREE.BoxGeometry(0.03, 0.88, 0.03);
    localGeos.push(sideTrimGeo);
    ([-1, 1] as const).forEach((s) => {
      const strip = applyShadow(new THREE.Mesh(sideTrimGeo, mat.gold));
      strip.position.set(s * 0.41, 0.96, -0.7);
      group.add(strip);
    });

    // Cụm hoa sen vàng 5 cánh trên đỉnh bia
    const lotusGroup = new THREE.Group();
    lotusGroup.position.set(0, 1.38, -0.695);
    [-0.65, -0.32, 0, 0.32, 0.65].forEach((ang, idx) => {
      const p = new THREE.Mesh(geo.lotusPetal, mat.gold);
      p.rotation.z = ang;
      const sc = idx === 2 ? 1.05 : idx === 1 || idx === 3 ? 0.9 : 0.72;
      p.scale.setScalar(sc);
      lotusGroup.add(p);
    });
    group.add(lotusGroup);

    // BIỂN TÊN / MÃ LÔ PHÓNG TO HƠN MỘT CHÚT (0.86 x 0.44) ĐỂ NHÌN RÕ TỪ XA
    const plaqueFrameGeo = new THREE.BoxGeometry(0.86, 0.44, 0.045);
    const plaqueFaceGeo = new THREE.PlaneGeometry(0.78, 0.37);
    localGeos.push(plaqueFrameGeo, plaqueFaceGeo);

    const plaqueFrame = applyShadow(new THREE.Mesh(plaqueFrameGeo, mat.gold));
    plaqueFrame.position.set(0, 1.08, -0.695);
    group.add(plaqueFrame);

    const plaqueFace = new THREE.Mesh(plaqueFaceGeo, plaqueFaceMat);
    plaqueFace.position.set(0, 1.08, -0.67);
    group.add(plaqueFace);

    // Bát hương đồng đặt chính giữa trước bia
    const urn = applyShadow(new THREE.Mesh(geo.urnBody, mat.bronze));
    urn.position.set(0, 0.47, -0.36);
    group.add(urn);

    // 2 lọ hoa đá mini đối xứng hai bên bia
    ([-1, 1] as const).forEach((side) => {
      const vase = applyShadow(new THREE.Mesh(geo.vaseBody, mat.graniteMid));
      vase.position.set(side * 0.51, 0.52, -0.74);
      group.add(vase);
    });
  } else if (status === 'reserved') {
    // -----------------------------------------------------------------------
    // 2. MẪU LÔ ĐẶT TRƯỚC (4 TRỤ ĐÁ ĐÈN LED + THANH GIĂNG ĐỒNG + BIỂN NGHIÊNG 45°)
    // -----------------------------------------------------------------------
    const tier1 = applyShadow(new THREE.Mesh(geo.baseTier1, mat.graniteDark));
    tier1.position.y = 0.14;
    group.add(tier1);

    const tier2 = applyShadow(new THREE.Mesh(geo.baseTier2, mat.graniteMid));
    tier2.position.y = 0.25;
    tier2.scale.set(1, 0.62, 1);
    group.add(tier2);

    // 4 trụ mốc góc lùn có khe đèn LED vàng ấm
    const cornerX = 0.66;
    const cornerZ = 1.05;
    const corners: [number, number][] = [
      [-cornerX, -cornerZ],
      [cornerX, -cornerZ],
      [-cornerX, cornerZ],
      [cornerX, cornerZ],
    ];

    corners.forEach(([cx, cz]) => {
      const post = applyShadow(new THREE.Mesh(geo.bollardShaft, mat.graniteDark));
      post.position.set(cx, 0.29, cz);
      group.add(post);

      const led = new THREE.Mesh(geo.bollardLed, mat.ledAmber);
      led.position.set(cx, 0.52, cz);
      group.add(led);

      const cap = applyShadow(new THREE.Mesh(geo.bollardCap, mat.graniteMid));
      cap.rotation.y = Math.PI / 4;
      cap.position.set(cx, 0.58, cz);
      group.add(cap);
    });

    // 4 thanh giăng đồng khoanh ranh giới quanh lô
    const sideRailGeo = new THREE.BoxGeometry(0.045, 0.045, cornerZ * 2);
    const frontRailGeo = new THREE.BoxGeometry(cornerX * 2, 0.045, 0.045);
    localGeos.push(sideRailGeo, frontRailGeo);

    ([-1, 1] as const).forEach((s) => {
      const sideRail = applyShadow(new THREE.Mesh(sideRailGeo, mat.bronze));
      sideRail.position.set(s * cornerX, 0.36, 0);
      group.add(sideRail);

      const endRail = applyShadow(new THREE.Mesh(frontRailGeo, mat.bronze));
      endRail.position.set(0, 0.36, s * cornerZ);
      group.add(endRail);
    });

    // Bục biển đặt chỗ nghiêng 45° phía đầu lô (-Z) để dễ đọc từ camera cao
    const lecternPost = applyShadow(new THREE.Mesh(geo.lecternPost, mat.graniteDark));
    lecternPost.position.set(0, 0.42, -0.78);
    group.add(lecternPost);

    const lecternPivot = new THREE.Group();
    lecternPivot.position.set(0, 0.66, -0.76);
    lecternPivot.rotation.x = -Math.PI / 4; // Nghiêng ngửa 45° lên camera

    const head = applyShadow(new THREE.Mesh(geo.lecternHead, mat.graniteDark));
    lecternPivot.add(head);

    const rFrameGeo = new THREE.BoxGeometry(0.76, 0.4, 0.03);
    const rFaceGeo = new THREE.PlaneGeometry(0.7, 0.34);
    localGeos.push(rFrameGeo, rFaceGeo);

    const rFrame = applyShadow(new THREE.Mesh(rFrameGeo, mat.gold));
    rFrame.position.z = 0.05;
    lecternPivot.add(rFrame);

    const rFace = new THREE.Mesh(rFaceGeo, plaqueFaceMat);
    rFace.position.z = 0.068;
    lecternPivot.add(rFace);

    group.add(lecternPivot);
  } else {
    // -----------------------------------------------------------------------
    // 3. MẪU LÔ CÒN TRỐNG (PHẲNG ĐỒNG BỘ VIỀN ĐÁ SÁNG)
    // -----------------------------------------------------------------------
    const pad = applyShadow(new THREE.Mesh(geo.availablePad, mat.graniteDark));
    pad.position.y = 0.12;
    group.add(pad);

    const flatFrameGeo = new THREE.BoxGeometry(0.76, 0.025, 0.34);
    const flatFaceGeo = new THREE.PlaneGeometry(0.7, 0.29);
    localGeos.push(flatFrameGeo, flatFaceGeo);

    const flatFrame = applyShadow(new THREE.Mesh(flatFrameGeo, mat.gold));
    flatFrame.position.set(0, 0.19, 0);
    group.add(flatFrame);

    const flatFace = new THREE.Mesh(flatFaceGeo, plaqueFaceMat);
    flatFace.rotation.x = -Math.PI / 2;
    flatFace.position.set(0, 0.205, 0);
    group.add(flatFace);
  }

  group.scale.setScalar(scale);
  group.position.set(position[0], position[1] - 0.05 * scale, position[2]);
  group.rotation.y = rotationY;

  group.userData = {
    status,
    code,
    setLabel: (newCode: string, newSubtitle?: string): void => {
      const nextTex = createPlaqueCanvasTexture(newCode, newSubtitle, status);
      plaqueFaceMat.map = nextTex;
      plaqueFaceMat.needsUpdate = true;
      currentPlaqueTex.dispose();
      currentPlaqueTex = nextTex;
      group.userData.code = newCode;
    },
    dispose: (): void => {
      currentPlaqueTex.dispose();
      localGeos.forEach((g) => g.dispose());
      localMats.forEach((m) => m.dispose());
      if (ownsPool) {
        pool.dispose();
      }
    },
  };

  return group;
}