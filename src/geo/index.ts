// Public API for `chile-utils/geo` (docs/PLAN.md §5.6).
export type { Region, Province, Commune, GeoError } from './geo';
export {
  REGIONS,
  PROVINCES,
  COMMUNES,
  geoErrorMessagesEs,
  getRegion,
  getProvince,
  getCommune,
  findCommune,
  provincesByRegion,
  communesByRegion,
  communesByProvince,
  regionOf,
} from './geo';
