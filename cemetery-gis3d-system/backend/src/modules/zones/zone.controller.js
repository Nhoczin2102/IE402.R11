const zoneService = require('./zone.service');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const { spatialCache } = require('../../utils/memoryCache');

const getAllZones = asyncHandler(async (req, res) => {
  const format = req.query.format === 'geojson' ? 'geojson' : 'json';
  const { value: data, hit } = await spatialCache.getOrLoad(
    `zones:list:${format}`,
    () => zoneService.listZones(format),
    60000
  );
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  return format === 'geojson' ? res.status(200).json(data) : sendSuccess(res, data);
});

const getAllZonesCapacity = asyncHandler(async (req, res) => {
  const { value: report, hit } = await spatialCache.getOrLoad(
    'zones:capacity:all',
    () => zoneService.computeZoneCapacityReport(),
    30000
  );
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  return sendSuccess(res, report);
});

const getZoneCapacityById = asyncHandler(async (req, res) => {
  const { value: report, hit } = await spatialCache.getOrLoad(
    `zones:capacity:${req.params.ma_phan_khu}`,
    () => zoneService.computeZoneCapacityReport(req.params.ma_phan_khu),
    30000
  );
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  return sendSuccess(res, report);
});

const getAllInfrastructure = asyncHandler(async (req, res) => {
  const format = req.query.format === 'geojson' ? 'geojson' : 'json';
  const { value: data, hit } = await spatialCache.getOrLoad(
    `zones:infrastructure:${format}`,
    () => zoneService.listInfrastructure(format),
    60000
  );
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  return format === 'geojson' ? res.status(200).json(data) : sendSuccess(res, data);
});

const getAllRoads = asyncHandler(async (req, res) => {
  const format = req.query.format === 'geojson' ? 'geojson' : 'json';
  const { value: data, hit } = await spatialCache.getOrLoad(
    `zones:roads:${format}`,
    () => zoneService.listRoadSegments(format),
    60000
  );
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  return format === 'geojson' ? res.status(200).json(data) : sendSuccess(res, data);
});

module.exports = {
  getAllZones,
  getAllZonesCapacity,
  getZoneCapacityById,
  getAllInfrastructure,
  getAllRoads,
};
