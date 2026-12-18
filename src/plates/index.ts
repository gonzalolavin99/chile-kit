// Public API for `chile-utils/plates` (docs/PLAN.md §5.8).
export {
  CURRENT_SERIES_LETTERS,
  formatPlate,
  isValidPlate,
  normalizePlate,
  parsePlate,
  plateErrorMessagesEs,
  plateType,
} from './plates';
export type {
  FormatPlateOptions,
  ParsePlateOptions,
  Plate,
  PlateError,
  PlateFormat,
  PlateType,
} from './plates';
