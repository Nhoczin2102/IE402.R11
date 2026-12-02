const {
  DEFAULT_NETWORK_NODES,
  DEFAULT_NETWORK_EDGES,
} = require('../../constants/cemeteryConstants');
const { getTerrainHeight, distance3D } = require('../../utils/terrainMath');
const { spatialCache } = require('../../utils/memoryCache');
const AppError = require('../../utils/AppError');
const routingRepository = require('./routing.repository');
const db = require('../../config/database');

const NODE_SNAP_TOLERANCE_M = 0.45;
const JUNCTION_SNAP_TOLERANCE_M = 2.0;
const WALKWAY_ENDPOINT_SNAP_M = 8.0;
const MONUMENT_CENTER = { x: 0, z: -21.5 };
const MONUMENT_SAFE_RADIUS_M = 8.8; // Ôm trọn cả 2 cầu thang lớn + 4 cầu thang nhỏ của Đài Tưởng Niệm

const addEdge = (graph, u, v, weight) => {
  if (u === v || !Number.isFinite(weight)) return;
  if (!graph[u]) graph[u] = [];
  if (!graph[v]) graph[v] = [];

  const existingUV = graph[u].find((e) => e.node === v);
  if (!existingUV) {
    graph[u].push({ node: v, weight });
  } else if (weight < existingUV.weight) {
    existingUV.weight = weight;
  }

  const existingVU = graph[v].find((e) => e.node === u);
  if (!existingVU) {
    graph[v].push({ node: u, weight });
  } else if (weight < existingVU.weight) {
    existingVU.weight = weight;
  }
};

const removeEdge = (graph, edges, u, v) => {
  if (graph[u]) graph[u] = graph[u].filter((e) => e.node !== v);
  if (graph[v]) graph[v] = graph[v].filter((e) => e.node !== u);
  for (let i = edges.length - 1; i >= 0; i--) {
    const [a, b] = edges[i];
    if ((a === u && b === v) || (a === v && b === u)) {
      edges.splice(i, 1);
    }
  }
};

const splitEdgeWithNode = (coords3D, graph, edges, u, v, nodeKey) => {
  if (nodeKey === u || nodeKey === v) return;
  removeEdge(graph, edges, u, v);
  addEdge(graph, u, nodeKey, distance3D(coords3D[u], coords3D[nodeKey]));
  addEdge(graph, nodeKey, v, distance3D(coords3D[nodeKey], coords3D[v]));
  edges.push([u, nodeKey], [nodeKey, v]);
};

const projectPointOnSegment2D = (px, pz, a, b) => {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const l2 = dx * dx + dz * dz;
  if (l2 === 0) {
    return { qx: a[0], qz: a[2], t: 0, dist2D: Math.hypot(px - a[0], pz - a[2]) };
  }
  const rawT = ((px - a[0]) * dx + (pz - a[2]) * dz) / l2;
  const t = Math.max(0, Math.min(1, rawT));
  const qx = a[0] + t * dx;
  const qz = a[2] + t * dz;
  return { qx, qz, t, dist2D: Math.hypot(px - qx, pz - qz) };
};

/**
 * Tìm giao điểm 2D thực sự giữa 2 đoạn thẳng (a1-a2) và (b1-b2) để bảo đảm mọi ngã ba/ngã tư đều liên thông.
 */
const intersectSegments2D = (a1, a2, b1, b2) => {
  const x1 = a1[0], y1 = a1[2];
  const x2 = a2[0], y2 = a2[2];
  const x3 = b1[0], y3 = b1[2];
  const x4 = b2[0], y4 = b2[2];

  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-6) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
  if (t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98) {
    return { x: x1 + t * (x2 - x1), z: y1 + t * (y2 - y1) };
  }
  return null;
};

/**
 * Kiểm tra đoạn thẳng 2D (p1 -> p2) có đâm xuyên qua bất kỳ vật cản nào (mộ hàng xóm, tượng đài, nhà, cây) không.
 */
const segmentHitsObstacle = (x1, z1, x2, z2, obstacles, ignoreTargetX, ignoreTargetZ) => {
  const p1 = [x1, 0, z1];
  const p2 = [x2, 0, z2];

  for (const obs of obstacles) {
    // Bỏ qua chính ngôi mộ đích đang dẫn đường tới
    if (
      obs.type === 'GRAVE' &&
      Math.hypot(obs.x - ignoreTargetX, obs.z - ignoreTargetZ) < 0.95
    ) {
      continue;
    }

    const proj = projectPointOnSegment2D(obs.x, obs.z, p1, p2);
    if (proj.dist2D < obs.radius) {
      return true;
    }
  }
  return false;
};

const runDijkstra = (graph, coords3D, startKey, targetKey) => {
  const distances = {};
  const previous = {};
  const unvisited = new Set(Object.keys(coords3D));

  for (const key of unvisited) {
    distances[key] = Infinity;
  }
  distances[startKey] = 0;

  while (unvisited.size > 0) {
    let current = null;
    for (const node of unvisited) {
      if (current === null || distances[node] < distances[current]) {
        current = node;
      }
    }

    if (current === null || current === targetKey || distances[current] === Infinity) {
      break;
    }

    unvisited.delete(current);

    for (const { node, weight } of graph[current] || []) {
      if (!unvisited.has(node)) continue;
      const alt = distances[current] + weight;
      if (alt < distances[node]) {
        distances[node] = alt;
        previous[node] = current;
      }
    }
  }

  if (!Number.isFinite(distances[targetKey])) {
    return null;
  }

  const pathKeys = [];
  let cursor = targetKey;
  while (cursor) {
    pathKeys.unshift(cursor);
    cursor = previous[cursor];
  }

  return {
    pathKeys,
    routePath: pathKeys.map((k) => coords3D[k]),
    distanceMeters: Number(distances[targetKey].toFixed(2)),
  };
};

const buildGraphFromPostgisRoads = (roadRows) => {
  const coords3D = {};
  const graph = {};
  const nodeKeys = [];
  const edges = [];
  const edgeMeta = new Map(); // "u|v" -> 'main' | 'walkway'
  const walkwayEndpoints = [];

  const edgeKey = (u, v) => (u < v ? `${u}|${v}` : `${v}|${u}`);

  const findOrCreateNode = (x, z) => {
    const y = getTerrainHeight(x, z);
    const candidate = [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];

    for (const key of nodeKeys) {
      const existing = coords3D[key];
      const dist2D = Math.hypot(existing[0] - candidate[0], existing[2] - candidate[2]);
      if (dist2D <= NODE_SNAP_TOLERANCE_M) {
        return key;
      }
    }

    const newKey = `ROAD_N${nodeKeys.length + 1}`;
    nodeKeys.push(newKey);
    coords3D[newKey] = candidate;
    graph[newKey] = [];
    return newKey;
  };

  const addTrackedEdge = (u, v, kind = 'main') => {
    if (u === v) return;
    const w = distance3D(coords3D[u], coords3D[v]);
    addEdge(graph, u, v, w);
    const k = edgeKey(u, v);
    if (!edgeMeta.has(k)) {
      edges.push([u, v]);
      edgeMeta.set(k, kind);
    }
  };

  const splitTrackedEdge = (u, v, nodeKey) => {
    if (nodeKey === u || nodeKey === v) return;
    const kind = edgeMeta.get(edgeKey(u, v)) || 'main';
    removeEdge(graph, edges, u, v);
    edgeMeta.delete(edgeKey(u, v));
    addTrackedEdge(u, nodeKey, kind);
    addTrackedEdge(nodeKey, v, kind);
  };

  const mainRows = [];
  const walkRows = [];

  for (const row of roadRows) {
    const geom = row.geojson;
    if (!geom || geom.type !== 'LineString' || !Array.isArray(geom.coordinates)) continue;
    const isWalkway =
      Number(row.chieu_rong_duong) < 2.0 ||
      row.loai_duong === 'LOI_DI_BO' ||
      String(row.ma_tuyen_duong || '').startsWith('TD-WALK');
    if (isWalkway) walkRows.push(row);
    else mainRows.push(row);
  }

  const ingestLineRows = (rows, kind) => {
    for (const row of rows) {
      const pts = row.geojson.coordinates;
      const lineKeys = [];
      let prevKey = null;

      for (const pt of pts) {
        const [x, z] = pt;
        if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
        const currKey = findOrCreateNode(x, z);
        lineKeys.push(currKey);
        if (prevKey && prevKey !== currKey) {
          addTrackedEdge(prevKey, currKey, kind);
        }
        prevKey = currKey;
      }

      if (kind === 'walkway' && lineKeys.length >= 2) {
        walkwayEndpoints.push(lineKeys[0], lineKeys[lineKeys.length - 1]);
      }
    }
  };

  // 1. Nạp toàn bộ đường chính & đường vành đai + xuyên tâm
  ingestLineRows(mainRows, 'main');

  // 2. Cắt giao điểm thực sự giữa các tuyến đường chính (ngã tư / ngã ba)
  const mainSnapshot = [...edges];
  for (let i = 0; i < mainSnapshot.length; i++) {
    for (let j = i + 1; j < mainSnapshot.length; j++) {
      const [u1, v1] = mainSnapshot[i];
      const [u2, v2] = mainSnapshot[j];
      if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
      const hit = intersectSegments2D(coords3D[u1], coords3D[v1], coords3D[u2], coords3D[v2]);
      if (hit) {
        const ixKey = findOrCreateNode(hit.x, hit.z);
        splitTrackedEdge(u1, v1, ixKey);
        splitTrackedEdge(u2, v2, ixKey);
      }
    }
  }

  // Snap các đầu mút đường chính nằm sát nhau (<= 2.0m)
  for (const nodeKey of [...nodeKeys]) {
    const [px, , pz] = coords3D[nodeKey];
    for (const [u, v] of [...edges]) {
      if (u === nodeKey || v === nodeKey) continue;
      const proj = projectPointOnSegment2D(px, pz, coords3D[u], coords3D[v]);
      if (proj.dist2D <= JUNCTION_SNAP_TOLERANCE_M) {
        splitTrackedEdge(u, v, nodeKey);
      }
    }
  }

  // 3. Nạp các lối đi bộ cong giữa các vòng mộ (TD-WALK-*)
  ingestLineRows(walkRows, 'walkway');

  // 4. Nối 2 đầu mút của mọi lối đi bộ cong vuông góc vào đúng đường chính (KHÔNG xuyên qua Tượng Đài!)
  const mainEdgesOnly = () => edges.filter(([u, v]) => edgeMeta.get(edgeKey(u, v)) === 'main');

  for (const endKey of walkwayEndpoints) {
    const [px, , pz] = coords3D[endKey];
    let bestSnap = null;

    for (const [u, v] of mainEdgesOnly()) {
      if (u === endKey || v === endKey) continue;
      const proj = projectPointOnSegment2D(px, pz, coords3D[u], coords3D[v]);
      if (proj.dist2D > WALKWAY_ENDPOINT_SNAP_M) continue;

      // Không cho nối lối đi bộ băng xuyên qua khu vực chân cầu thang Tượng Đài
      const monProj = projectPointOnSegment2D(
        MONUMENT_CENTER.x,
        MONUMENT_CENTER.z,
        [px, 0, pz],
        [proj.qx, 0, proj.qz]
      );
      if (monProj.dist2D < MONUMENT_SAFE_RADIUS_M - 0.4) continue;

      if (!bestSnap || proj.dist2D < bestSnap.dist2D) {
        bestSnap = { u, v, ...proj };
      }
    }

    if (bestSnap) {
      const snapKey = findOrCreateNode(bestSnap.qx, bestSnap.qz);
      splitTrackedEdge(bestSnap.u, bestSnap.v, snapKey);
      if (snapKey !== endKey) {
        addTrackedEdge(endKey, snapKey, 'walkway');
      }
    }
  }

  return { coords3D, graph, nodeKeys, edges, edgeMeta, edgeKey };
};

const findCandidateRoadProjections = (coords3D, edges, point, maxCandidates = 20) => {
  const px = point[0];
  const pz = point[2];
  const candidates = [];

  for (const [u, v] of edges) {
    const proj = projectPointOnSegment2D(px, pz, coords3D[u], coords3D[v]);
    // Loại bỏ các điểm chiếu nằm lọt bên trong chân cầu thang Tượng Đài
    const distToMonument = Math.hypot(proj.qx - MONUMENT_CENTER.x, proj.qz - MONUMENT_CENTER.z);
    if (distToMonument < MONUMENT_SAFE_RADIUS_M - 0.5) continue;

    candidates.push({ u, v, qx: proj.qx, qz: proj.qz, dist2D: proj.dist2D });
  }

  candidates.sort((a, b) => a.dist2D - b.dist2D);
  return candidates.slice(0, maxCandidates);
};

const attachProjectionNode = (coords3D, graph, edges, candidate, nodeKey) => {
  const qy = getTerrainHeight(candidate.qx, candidate.qz);
  const projCoord = [
    Number(candidate.qx.toFixed(2)),
    Number(qy.toFixed(2)),
    Number(candidate.qz.toFixed(2)),
  ];
  coords3D[nodeKey] = projCoord;
  graph[nodeKey] = [];
  splitEdgeWithNode(coords3D, graph, edges, candidate.u, candidate.v, nodeKey);
  return nodeKey;
};

const projectOntoNearestRoadEdge = (coords3D, graph, edges, point, nodeKey) => {
  const candidates = findCandidateRoadProjections(coords3D, edges, point, 1);
  if (candidates.length === 0) return null;
  return attachProjectionNode(coords3D, graph, edges, candidates[0], nodeKey);
};

const findNearestNodeKey = (coords3D, nodeKeys, targetPoint) => {
  let nearest = nodeKeys[0];
  let minDist = Infinity;
  for (const key of nodeKeys) {
    const d = distance3D(coords3D[key], targetPoint);
    if (d < minDist) {
      minDist = d;
      nearest = key;
    }
  }
  return nearest;
};

const resolveMainGateStartPoint = (coords3D, nodeKeys) => {
  let gateCoord = null;
  for (const key of nodeKeys) {
    const pt = coords3D[key];
    if (Math.abs(pt[0]) <= 3.5 && (!gateCoord || pt[2] > gateCoord[2])) {
      gateCoord = pt;
    }
  }
  if (gateCoord) return [...gateCoord];
  const fallback = DEFAULT_NETWORK_NODES.GATE || [0, 50];
  return [fallback[0], Number(getTerrainHeight(fallback[0], fallback[1]).toFixed(2)), fallback[1]];
};

const densifyRoutePath = (routePath, stepMeters = 2.5) => {
  if (!Array.isArray(routePath) || routePath.length < 2) return routePath;
  const dense = [routePath[0]];

  for (let i = 0; i < routePath.length - 1; i++) {
    const [x1, , z1] = routePath[i];
    const [x2, , z2] = routePath[i + 1];
    const dist2D = Math.hypot(x2 - x1, z2 - z1);
    if (dist2D < 0.05) continue;
    const steps = Math.max(1, Math.ceil(dist2D / stepMeters));

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      const y = getTerrainHeight(x, z);
      dense.push([Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))]);
    }
  }

  return dense;
};

const buildFallbackGraph = () => {
  const coords3D = {};
  const graph = {};
  const nodeKeys = Object.keys(DEFAULT_NETWORK_NODES);

  for (const [key, [x, z]] of Object.entries(DEFAULT_NETWORK_NODES)) {
    coords3D[key] = [x, getTerrainHeight(x, z), z];
    graph[key] = [];
  }

  for (const [u, v] of DEFAULT_NETWORK_EDGES) {
    addEdge(graph, u, v, distance3D(coords3D[u], coords3D[v]));
  }

  return { coords3D, graph, nodeKeys };
};

const loadCachedRoadRows = async () => {
  try {
    const { value } = await spatialCache.getOrLoad(
      'routing:roads:raw',
      () => routingRepository.findRoadNetworkLines(),
      30000
    );
    return value;
  } catch (err) {
    console.warn('[Routing] Không thể nạp tuyến giao thông từ DB, dùng đồ thị dự phòng:', err.message);
    return [];
  }
};

/**
 * Nạp danh sách vật cản (tâm các lô mộ và công trình kiến trúc/tượng đài) để chặn tuyệt đối đường đi xuyên vật thể.
 */
const loadCachedObstacles = async () => {
  const { value } = await spatialCache.getOrLoad(
    'routing:obstacles:raw',
    async () => {
      const obstacles = [
        // Tượng đài trung tâm tại (0, -21.5) với bán kính 8.8m ôm trọn cầu thang lớn & nhỏ
        { type: 'MONUMENT', x: MONUMENT_CENTER.x, z: MONUMENT_CENTER.z, radius: MONUMENT_SAFE_RADIUS_M },
      ];

      try {
        const [lotRes, infRes] = await Promise.all([
          db.query(`
            SELECT ST_X(ST_Centroid(ST_Force2D(geom_3d))) AS x, ST_Y(ST_Centroid(ST_Force2D(geom_3d))) AS z
            FROM lo_dat
          `),
          db.query(`
            SELECT ma_ha_tang, ST_X(ST_Centroid(ST_Force2D(geom_3d))) AS x, ST_Y(ST_Centroid(ST_Force2D(geom_3d))) AS z
            FROM ha_tang
            WHERE ma_ha_tang LIKE 'HT-BLD%' OR ma_ha_tang LIKE 'HT-MON%' OR ma_ha_tang LIKE 'HT-BIGTREE%'
          `),
        ]);

        for (const row of lotRes.rows || []) {
          const x = Number(row.x);
          const z = Number(row.z);
          if (Number.isFinite(x) && Number.isFinite(z)) {
            // Bán kính 1.55m chặn hoàn toàn đường đi lách xuyên qua khe hẹp giữa các ngôi mộ
            obstacles.push({ type: 'GRAVE', x, z, radius: 1.55 });
          }
        }

        for (const row of infRes.rows || []) {
          const id = String(row.ma_ha_tang || '');
          const x = Number(row.x);
          const z = Number(row.z);
          if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
          const radius = id.startsWith('HT-MON') ? MONUMENT_SAFE_RADIUS_M : id.startsWith('HT-BLD') ? 4.8 : 2.2;
          obstacles.push({ type: 'INFRA', x, z, radius });
        }
      } catch (err) {
        console.warn('[Routing] Cảnh báo khi nạp vật cản từ DB:', err.message);
      }

      return obstacles;
    },
    60000
  );
  return value;
};

/**
 * Lùi điểm dừng cuối cùng ra mép trước ngôi mộ (cách tâm mộ 1.05m về phía đường đi) để ống dẫn không cắm vào bia mộ.
 */
const trimFinalApproachToGraveFront = (snapCoord, targetCoord) => {
  const dx = targetCoord[0] - snapCoord[0];
  const dz = targetCoord[2] - snapCoord[2];
  const dist = Math.hypot(dx, dz);
  if (dist <= 1.15) return snapCoord;

  const stopDist = dist - 1.05;
  const ratio = stopDist / dist;
  const fx = snapCoord[0] + dx * ratio;
  const fz = snapCoord[2] + dz * ratio;
  const fy = getTerrainHeight(fx, fz);
  return [Number(fx.toFixed(2)), Number(fy.toFixed(2)), Number(fz.toFixed(2))];
};

const calculateShortestRoute3D = async ({ targetX, targetZ, startNode = 'GATE' }) => {
  const tx = Number(targetX);
  const tz = Number(targetZ);

  if (!Number.isFinite(tx) || !Number.isFinite(tz)) {
    throw new AppError('Tọa độ đích (targetX, targetZ) không hợp lệ.', 400, 'INVALID_COORDINATES');
  }

  const targetPoint = [
    Number(tx.toFixed(2)),
    Number(getTerrainHeight(tx, tz).toFixed(2)),
    Number(tz.toFixed(2)),
  ];

  const [roadRows, obstacles] = await Promise.all([
    loadCachedRoadRows(),
    loadCachedObstacles(),
  ]);

  let routeSource = 'postgis_network';
  let result = null;
  let nearestNode = 'ACCESS_TARGET';
  let startPoint = null;

  if (roadRows.length > 0) {
    const { coords3D, graph, nodeKeys, edges } = buildGraphFromPostgisRoads(roadRows);
    if (nodeKeys.length >= 2 && edges.length >= 1) {
      if (startNode === 'GATE' || !DEFAULT_NETWORK_NODES[startNode]) {
        startPoint = resolveMainGateStartPoint(coords3D, nodeKeys);
      } else {
        const [sx, sz] = DEFAULT_NETWORK_NODES[startNode];
        startPoint = [sx, Number(getTerrainHeight(sx, sz).toFixed(2)), sz];
      }

      const startCandidates = findCandidateRoadProjections(coords3D, edges, startPoint, 4);
      const validStart =
        startCandidates.find(
          (c) => !segmentHitsObstacle(startPoint[0], startPoint[2], c.qx, c.qz, obstacles, tx, tz)
        ) || startCandidates[0];

      const startSnap = validStart
        ? attachProjectionNode(coords3D, graph, edges, validStart, 'ACCESS_START')
        : findNearestNodeKey(coords3D, nodeKeys, startPoint);

      coords3D.START = startPoint;
      addEdge(graph, 'START', startSnap, distance3D(startPoint, coords3D[startSnap]));

      // Lọc các ứng viên đường tiếp cận quanh mộ:
      // 1) Tuyệt đối ưu tiên đường KHÔNG cắt xuyên mộ hàng xóm / cầu thang Tượng Đài
      // 2) Phạt cực nặng (x120) nếu rời đường > 1.8m để bắt buộc đi bám đường & lối đi bộ đến tận sát mộ
      const targetCandidates = findCandidateRoadProjections(coords3D, edges, targetPoint, 20);
      const collisionFreeCandidates = targetCandidates.filter(
        (c) => !segmentHitsObstacle(c.qx, c.qz, tx, tz, obstacles, tx, tz)
      );
      const closeCollisionFree = collisionFreeCandidates.filter((c) => c.dist2D <= 3.2);
      const candidatePool =
        closeCollisionFree.length > 0
          ? closeCollisionFree
          : collisionFreeCandidates.length > 0
            ? collisionFreeCandidates
            : targetCandidates;

      let bestScore = Infinity;

      for (let i = 0; i < candidatePool.length; i++) {
        const cand = candidatePool[i];
        if (cand.dist2D > 4.2 && result !== null) break;

        const trialCoords = { ...coords3D };
        const trialGraph = Object.fromEntries(
          Object.entries(graph).map(([k, list]) => [k, list.map((e) => ({ ...e }))])
        );
        const trialEdges = edges.map((e) => [...e]);

        const snapKey = `ACCESS_TARGET_${i}`;
        attachProjectionNode(trialCoords, trialGraph, trialEdges, cand, snapKey);

        const frontStop = trimFinalApproachToGraveFront(trialCoords[snapKey], targetPoint);
        trialCoords.TARGET = frontStop;

        const walkStepDist = distance3D(trialCoords[snapKey], frontStop);
        const offRoadPenalty = walkStepDist > 1.6 ? (walkStepDist - 1.6) * 120 : 0;
        addEdge(trialGraph, snapKey, 'TARGET', walkStepDist + offRoadPenalty);

        const attempt = runDijkstra(trialGraph, trialCoords, 'START', 'TARGET');
        if (attempt && attempt.distanceMeters < bestScore) {
          bestScore = attempt.distanceMeters;
          result = {
            ...attempt,
            distanceMeters: Number((attempt.distanceMeters - offRoadPenalty).toFixed(2)),
          };
          nearestNode = snapKey;
        }
      }
    }
  }

  if (!result) {
    routeSource = 'default_graph';
    const { coords3D, graph, nodeKeys } = buildFallbackGraph();
    const startKey = coords3D[startNode] ? startNode : 'GATE';
    startPoint = coords3D[startKey];
    nearestNode = findNearestNodeKey(coords3D, nodeKeys, targetPoint);
    coords3D.TARGET = trimFinalApproachToGraveFront(coords3D[nearestNode], targetPoint);
    addEdge(graph, nearestNode, 'TARGET', distance3D(coords3D[nearestNode], coords3D.TARGET));
    result = runDijkstra(graph, coords3D, startKey, 'TARGET');
  }

  const elevationGain = Number((targetPoint[1] - startPoint[1]).toFixed(2));
  const estimatedMinutes = Math.max(1, Math.ceil(result.distanceMeters / 60));

  return {
    startNode,
    routeSource,
    nearestNetworkNode: nearestNode,
    routeNodes: result.pathKeys,
    routePath: densifyRoutePath(result.routePath, 2.5),
    distanceMeters: result.distanceMeters,
    elevationGain,
    estimatedMinutes,
  };
};

const getRoadNetworkGeoJson = async () => {
  const rows = await loadCachedRoadRows();
  return {
    type: 'FeatureCollection',
    features: rows.map((r) => ({
      type: 'Feature',
      id: r.ma_tuyen_duong,
      geometry: r.geojson,
      properties: {
        ma_tuyen_duong: r.ma_tuyen_duong,
        ten_tuyen_duong: r.ten_tuyen_duong,
        loai_duong: r.loai_duong,
        chieu_rong_duong: Number(r.chieu_rong_duong),
      },
    })),
  };
};

module.exports = {
  calculateShortestRoute3D,
  getRoadNetworkGeoJson,
  buildGraphFromPostgisRoads,
  projectOntoNearestRoadEdge,
  runDijkstra,
};
