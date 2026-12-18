// Public API for `chile-utils/phone` (docs/PLAN.md §5.7).
export {
  AREA_CODES,
  formatPhone,
  getAreaCode,
  isValidPhone,
  normalizePhone,
  parsePhone,
  phoneErrorMessagesEs,
} from './phone';
export type {
  AreaCode,
  FormatPhoneOptions,
  Phone,
  PhoneError,
  PhoneType,
  SpecialService,
} from './phone';
