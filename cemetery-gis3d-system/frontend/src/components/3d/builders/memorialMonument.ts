import * as THREE from 'three';

export interface MemorialMonumentOptions {
  scale?: number;
  position?: [number, number, number];
  rotationY?: number;
  castShadow?: boolean;
  includeLight?: boolean;
}

/**
 * Tạo mô hình 3D Đài Tưởng Niệm Hoa Sen & Ngôi Sao Vàng (procedural Three.js).
 * Thay thế trực tiếp tượng đài trung tâm, không gắn UI tắt/bật hay xoay thừa.
 */
export function createMemorialMonument(options: MemorialMonumentOptions = {}): THREE.Group {
  const {
    scale = 1,
    position = [0, 0, 0],
    rotationY = 0,
    castShadow = true,
    includeLight = true,
  } = options;

  const monumentGroup = new THREE.Group();
  monumentGroup.name = 'MemorialMonument_LotusStar';

  // 1. Vật liệu (Materials)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6ce,
    roughness: 0.78,
    metalness: 0.06,
    flatShading: true,
  });

  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb7b3aa,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });

  const darkApronMat = new THREE.MeshStandardMaterial({
    color: 0x393c44,
    roughness: 0.9,
    metalness: 0.08,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb8733c,
    roughness: 0.34,
    metalness: 0.76,
    flatShading: true,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b152,
    roughness: 0.24,
    metalness: 0.86,
    flatShading: true,
  });

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xf6c453,
    emissive: 0xffa822,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.88,
    flatShading: true,
  });

  const ledGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe099,
    emissive: 0xffb340,
    emissiveIntensity: 1.5,
    roughness: 0.3,
    metalness: 0.1,
  });

  const applyShadow = <T extends THREE.Mesh>(mesh: T): T => {
    if (castShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  // 2. Cụm đế tròn 3 bậc & 4 cầu thang đối xứng
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'PedestalGroup';

  const apron = applyShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.45, 0.08, 40), darkApronMat)
  );
  apron.position.y = 0.04;
  pedestalGroup.add(apron);

  const tiers = [
    { radius: 4.55, height: 0.42, y: 0.29 },
    { radius: 3.9, height: 0.42, y: 0.71 },
    { radius: 3.25, height: 0.42, y: 1.13 },
  ];

  tiers.forEach((tier, index) => {
    const mesh = applyShadow(
      new THREE.Mesh(
        new THREE.CylinderGeometry(tier.radius, tier.radius + 0.05, tier.height, 36),
        index === 1 ? stoneTrimMat : stoneMat
      )
    );
    mesh.position.y = tier.y;
    pedestalGroup.add(mesh);
  });

  [
    { radius: 3.92, y: 0.51 },
    { radius: 3.27, y: 0.93 },
  ].forEach((led) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(led.radius, 0.035, 8, 48), ledGlowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = led.y;
    pedestalGroup.add(ring);
  });

  const createStairway = (stairWidth: number, startZ: number, cheekDepth: number): THREE.Group => {
    const stairGroup = new THREE.Group();
    const stepCount = 6;
    const endZ = 3.25;
    const totalHeight = 1.26;
    const stepDepth = (startZ - endZ) / stepCount;
    const stepHeight = totalHeight / stepCount;

    for (let i = 0; i < stepCount; i++) {
      const currentHeight = stepHeight * (i + 1);
      const step = applyShadow(
        new THREE.Mesh(
          new THREE.BoxGeometry(stairWidth, currentHeight, stepDepth + 0.02),
          stoneMat
        )
      );
      step.position.set(0, 0.08 + currentHeight / 2, startZ - stepDepth * (i + 0.5));
      stairGroup.add(step);
    }

    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(0, 0);
    cheekShape.lineTo(startZ - endZ + 0.25, 0);
    cheekShape.lineTo(startZ - endZ + 0.25, totalHeight + 0.14);
    cheekShape.lineTo(startZ - endZ - 0.15, totalHeight + 0.14);
    cheekShape.lineTo(0, 0.24);
    cheekShape.closePath();

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: cheekDepth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });

    [-1, 1].forEach((side) => {
      const cheek = applyShadow(new THREE.Mesh(cheekGeo, stoneTrimMat));
      cheek.rotation.y = Math.PI / 2;
      cheek.position.set(
        side * (stairWidth / 2 + cheekDepth / 2) - cheekDepth / 2,
        0.08,
        startZ + 0.06
      );
      stairGroup.add(cheek);
    });

    return stairGroup;
  };

  // 2 cầu thang LỚN phía trước (0° -> Cổng 2/Cổng 1) & phía sau (180° -> Trục Bắc)
  [0, Math.PI].forEach((angleY) => {
    const mainStair = createStairway(2.35, 5.15, 0.2);
    mainStair.rotation.y = angleY;
    pedestalGroup.add(mainStair);
  });

  // 4 cầu thang NHỎ khớp chính tâm 4 đường phụ xuyên tâm (±60°, ±120°)
  [Math.PI / 3, -Math.PI / 3, (2 * Math.PI) / 3, -(2 * Math.PI) / 3].forEach((angleY) => {
    const sideStair = createStairway(1.42, 4.92, 0.15);
    sideStair.rotation.y = angleY;
    pedestalGroup.add(sideStair);
  });

  monumentGroup.add(pedestalGroup);

  // 3. Cụm đài hoa sen 2 tầng cánh (16 cánh)
  const lotusGroup = new THREE.Group();
  lotusGroup.name = 'LotusGroup';

  const octBaseLower = applyShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.34, 0.34, 8), bronzeMat)
  );
  octBaseLower.position.y = 1.51;
  octBaseLower.rotation.y = Math.PI / 8;
  lotusGroup.add(octBaseLower);

  const octBaseUpper = applyShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.04, 0.16, 8), goldMat)
  );
  octBaseUpper.position.y = 1.76;
  octBaseUpper.rotation.y = Math.PI / 8;
  lotusGroup.add(octBaseUpper);

  const createLotusPetal = (width: number, length: number, thickness: number): THREE.Group => {
    const petalGroup = new THREE.Group();

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width * 0.42, length * 0.25);
    shape.lineTo(width * 0.5, length * 0.62);
    shape.lineTo(0, length);
    shape.lineTo(-width * 0.5, length * 0.62);
    shape.lineTo(-width * 0.42, length * 0.25);
    shape.closePath();

    const petalGeo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 1,
    });
    petalGeo.translate(0, 0, -thickness / 2);

    const stonePetal = applyShadow(new THREE.Mesh(petalGeo, stoneMat));
    petalGroup.add(stonePetal);

    const trimGeo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness * 0.55,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
    });
    trimGeo.scale(1.06, 1.03, 1);
    trimGeo.translate(0, -0.02, -thickness * 0.65);

    const goldRim = applyShadow(new THREE.Mesh(trimGeo, goldMat));
    petalGroup.add(goldRim);

    return petalGroup;
  };

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(angle) * 1.48, 1.78, Math.cos(angle) * 1.48);
    pivot.rotation.y = angle;

    const petal = createLotusPetal(1.18, 1.95, 0.14);
    petal.rotation.x = 0.88;
    pivot.add(petal);
    lotusGroup.add(pivot);
  }

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(angle) * 1.18, 1.88, Math.cos(angle) * 1.18);
    pivot.rotation.y = angle;

    const petal = createLotusPetal(0.98, 1.75, 0.13);
    petal.rotation.x = 0.52;
    pivot.add(petal);
    lotusGroup.add(pivot);
  }

  monumentGroup.add(lotusGroup);

  // 4. Cụm thân tháp đá 4 cánh đồng vươn cao
  const spireGroup = new THREE.Group();
  spireGroup.name = 'SpireGroup';

  const coreShaft = applyShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.24, 7.2, 8), stoneMat)
  );
  coreShaft.position.y = 5.42;
  coreShaft.rotation.y = Math.PI / 8;
  spireGroup.add(coreShaft);

  [3.9, 5.4, 6.9, 8.2].forEach((yPos, idx) => {
    const r = 1.09 - idx * 0.125;
    const seam = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.015, r + 0.015, 0.05, 8),
      stoneTrimMat
    );
    seam.position.y = yPos;
    seam.rotation.y = Math.PI / 8;
    spireGroup.add(seam);
  });

  const finShape = new THREE.Shape();
  finShape.moveTo(0.45, 0);
  finShape.lineTo(1.38, 0.3);
  finShape.lineTo(1.56, 1.25);
  finShape.lineTo(1.18, 2.25);
  finShape.lineTo(0.86, 6.85);
  finShape.lineTo(0.64, 7.95);
  finShape.lineTo(0.46, 7.6);
  finShape.lineTo(0.46, 0);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  finGeo.translate(0, 0, -0.12);

  for (let i = 0; i < 4; i++) {
    const fin = applyShadow(new THREE.Mesh(finGeo, bronzeMat));
    fin.position.y = 1.95;
    fin.rotation.y = (i * Math.PI) / 2;
    spireGroup.add(fin);

    const rib = applyShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.6, 0.12), goldMat));
    rib.position.set(
      Math.cos((i * Math.PI) / 2) * 0.96,
      6.0,
      -Math.sin((i * Math.PI) / 2) * 0.96
    );
    rib.rotation.y = (i * Math.PI) / 2;
    rib.rotation.z = 0.07;
    spireGroup.add(rib);
  }

  const apexCap = applyShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 1.35, 4), bronzeMat)
  );
  apexCap.position.y = 9.72;
  apexCap.rotation.y = Math.PI / 4;
  spireGroup.add(apexCap);

  const starBaseBlock = applyShadow(
    new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.46), goldMat)
  );
  starBaseBlock.position.y = 10.52;
  spireGroup.add(starBaseBlock);

  monumentGroup.add(spireGroup);

  // 5. Cụm đỉnh vòng tròn & ngôi sao vàng 5 cánh 3D
  const crownGroup = new THREE.Group();
  crownGroup.name = 'CrownGroup';
  crownGroup.position.y = 11.72;

  const outerRing = applyShadow(
    new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.09, 16, 48), goldMat)
  );
  crownGroup.add(outerRing);

  const innerGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.025, 8, 48),
    ledGlowMat
  );
  crownGroup.add(innerGlowRing);

  const createFacetedStarGeometry = (outerR = 0.9, innerR = 0.36, depth = 0.24): THREE.BufferGeometry => {
    const positions: number[] = [];
    const points: THREE.Vector2[] = [];

    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / 5 + Math.PI / 2;
      points.push(new THREE.Vector2(Math.cos(angle) * r, Math.sin(angle) * r));
    }

    for (let i = 0; i < 10; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % 10];
      positions.push(0, 0, depth, p1.x, p1.y, 0, p2.x, p2.y, 0);
      positions.push(0, 0, -depth, p2.x, p2.y, 0, p1.x, p1.y, 0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  };

  const starMesh = applyShadow(
    new THREE.Mesh(createFacetedStarGeometry(0.9, 0.36, 0.24), starMat)
  );
  crownGroup.add(starMesh);

  if (includeLight) {
    const crownLight = new THREE.PointLight(0xffb84d, 2.2, 18, 1.6);
    crownLight.position.set(0, 0.1, 0.6);
    crownGroup.add(crownLight);
  }

  monumentGroup.add(crownGroup);

  monumentGroup.scale.setScalar(scale);
  monumentGroup.position.set(position[0], position[1], position[2]);
  monumentGroup.rotation.y = rotationY;

  return monumentGroup;
}
