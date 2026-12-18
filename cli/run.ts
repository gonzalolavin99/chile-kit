// The `chile-utils` command (docs/PLAN.md §5.9). `run` takes the arguments and
// returns what to print and the exit code, so tests can call it without a process.
import type { Result } from '../src/core/result';
import { computeDv, formatRut, parseRut } from '../src/rut/index';
import {
  getHolidays,
  HOLIDAYS_MAX_YEAR,
  HOLIDAYS_MIN_YEAR,
  type HolidayOptions,
  type RegionCode,
} from '../src/holidays/index';
import {
  addBusinessDays,
  countBusinessDays,
  isBusinessDay,
  nextBusinessDay,
  type BusinessCalendar,
  type BusinessDayOptions,
} from '../src/business-days/index';
import { computeUfPeriod } from '../src/indicators/index';

/** What a run prints and how it ends. */
export interface RunOutput {
  stdout: string;
  stderr: string;
  /** 0 done, 1 invalid input (or a RUT that fails `--validate`), 2 wrong usage. */
  code: 0 | 1 | 2;
}

export const USAGE = `Usage: chile-utils <command> [arguments] [--json]

Commands:
  rut <body>                          Adds the check digit: 12345678 -> 12.345.678-5
  rut <rut>                           Formats a full RUT (with a dash or a K): 12345678-5
  rut --validate <rut>                Says whether a full RUT is valid (exit 1 if not)
  holidays <year> [--region CL-RM] [--commune 13101]
                                      Lists the holidays of a year (${HOLIDAYS_MIN_YEAR}-${HOLIDAYS_MAX_YEAR})
  business-days add <date> <n>        Moves n business days (negative: backwards)
  business-days next <date>           First business day after a date
  business-days count <from> <to>     Business days after <from>, up to <to>
  business-days is <date>             Says whether a date is a business day
      Options: --calendar standard|administrative|banking|civil, --region, --commune
  uf --uf9 <value> --ipc <fraction> --month <YYYY-MM>
                                      Daily UF from the 10th of <month> to the 9th of the next

Options:
  --json      Machine-readable output
  --help      This help
  --version   Version number

Dates are YYYY-MM-DD. Exit codes: 0 done, 1 invalid input, 2 wrong usage.`;

interface Parsed {
  positional: string[];
  flags: Map<string, string | true>;
}

// Flags that take a value; every other flag is a switch.
const VALUE_FLAGS = new Set(['region', 'commune', 'calendar', 'uf9', 'ipc', 'month']);
const SWITCH_FLAGS = new Set(['json', 'help', 'version', 'validate']);

function parseArgs(argv: readonly string[]): Result<Parsed, 'USAGE'> {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    // A negative number such as -3 is an argument, not a flag.
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = arg.slice(2, eq === -1 ? undefined : eq);
    if (VALUE_FLAGS.has(name)) {
      const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
      if (value === undefined || value === '') return usageError(`--${name} needs a value`);
      flags.set(name, value);
    } else if (SWITCH_FLAGS.has(name) && eq === -1) {
      flags.set(name, true);
    } else {
      return usageError(`Unknown option ${arg}`);
    }
  }
  return { ok: true, value: { positional, flags } };
}

function usageError(message: string): { ok: false; error: 'USAGE'; message: string } {
  return { ok: false, error: 'USAGE', message };
}

const done = (stdout: string): RunOutput => ({ stdout: `${stdout}\n`, stderr: '', code: 0 });
const usage = (message: string): RunOutput => ({
  stdout: '',
  stderr: `${message}\n\n${USAGE}\n`,
  code: 2,
});
const invalid = (r: { error: string; message: string }): RunOutput => ({
  stdout: '',
  stderr: `Error ${r.error}: ${r.message}\n`,
  code: 1,
});

const flag = (p: Parsed, name: string): string | undefined => {
  const v = p.flags.get(name);
  return typeof v === 'string' ? v : undefined;
};

/** `RM` and `cl-rm` both mean `CL-RM`. */
function regionOptions(p: Parsed): HolidayOptions {
  const options: HolidayOptions = {};
  const region = flag(p, 'region');
  if (region !== undefined) {
    const upper = region.toUpperCase();
    options.region = (upper.startsWith('CL-') ? upper : `CL-${upper}`) as RegionCode;
  }
  const commune = flag(p, 'commune');
  if (commune !== undefined) options.commune = commune;
  return options;
}

/** A whole number written in decimal digits, with an optional sign. */
function toInteger(text: string): number | undefined {
  return /^[-+]?\d+$/.test(text) ? Number(text) : undefined;
}

/** A plain decimal number such as `39000.12` or `-0.001`. */
function toDecimal(text: string): number | undefined {
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : undefined;
}

function rutCommand(p: Parsed, json: boolean): RunOutput {
  const [input, extra] = p.positional;
  if (input === undefined || extra !== undefined) return usage('rut needs one RUT or RUT body');
  if (p.flags.has('validate')) {
    const r = parseRut(input);
    if (json) {
      const body = r.ok ? { valid: true, rut: formatRut(input) } : { valid: false, error: r.error };
      return { stdout: `${JSON.stringify(body)}\n`, stderr: '', code: r.ok ? 0 : 1 };
    }
    return r.ok ? done(`valid ${formatRut(input)}`) : invalid(r);
  }
  // With a dash or a K the input is a full RUT; digits alone are a body.
  const full = /[-kK]/.test(input);
  let rut: string;
  if (full) {
    const r = parseRut(input);
    if (!r.ok) return invalid(r);
    rut = formatRut(input);
  } else {
    const body = input.replace(/[.\s]/g, '');
    if (!/^\d{1,9}$/.test(body) || /^0+$/.test(body)) {
      return invalid({
        error: 'INVALID_BODY',
        message: 'A RUT body has 1 to 9 digits and is not zero',
      });
    }
    rut = formatRut(`${body}${computeDv(body)}`);
  }
  return done(json ? JSON.stringify({ rut }) : rut);
}

function holidaysCommand(p: Parsed, json: boolean): RunOutput {
  const [yearText, extra] = p.positional;
  if (yearText === undefined || extra !== undefined) return usage('holidays needs one year');
  const year = toInteger(yearText);
  if (year === undefined) return usage(`Not a year: ${yearText}`);
  const r = getHolidays(year, regionOptions(p));
  if (!r.ok) return invalid(r);
  if (json) return done(JSON.stringify(r.value));
  return done(r.value.map((h) => `${h.date}  ${h.name}`).join('\n'));
}

const CALENDARS: readonly string[] = ['standard', 'administrative', 'banking', 'civil'];

function businessDaysCommand(p: Parsed, json: boolean): RunOutput {
  const [action, ...args] = p.positional;
  const options: BusinessDayOptions = regionOptions(p);
  const calendar = flag(p, 'calendar');
  if (calendar !== undefined) {
    if (!CALENDARS.includes(calendar)) return usage(`Unknown calendar: ${calendar}`);
    options.calendar = calendar as BusinessCalendar;
  }
  const date = args[0] as never;
  const print = (r: Result<unknown, string>, text: (v: never) => string): RunOutput => {
    if (!r.ok) return invalid(r);
    return done(json ? JSON.stringify(r.value) : text(r.value as never));
  };
  switch (action) {
    case 'add': {
      if (args.length !== 2) return usage('business-days add needs a date and a number');
      const n = toInteger(args[1] as string);
      if (n === undefined) return usage(`Not a whole number: ${args[1]}`);
      return print(addBusinessDays(date, n, options), (v) => v);
    }
    case 'next':
      if (args.length !== 1) return usage('business-days next needs one date');
      return print(nextBusinessDay(date, options), (v) => v);
    case 'count':
      if (args.length !== 2) return usage('business-days count needs two dates');
      return print(countBusinessDays(date, args[1] as never, options), (v) => String(v));
    case 'is':
      if (args.length !== 1) return usage('business-days is needs one date');
      return print(isBusinessDay(date, options), (v) => (v ? 'yes' : 'no'));
    default:
      return usage('business-days needs add, next, count or is');
  }
}

function ufCommand(p: Parsed, json: boolean): RunOutput {
  if (p.positional.length > 0) return usage('uf takes only --uf9, --ipc and --month');
  const uf9Text = flag(p, 'uf9');
  const ipcText = flag(p, 'ipc');
  const monthText = flag(p, 'month');
  if (uf9Text === undefined || ipcText === undefined || monthText === undefined) {
    return usage('uf needs --uf9, --ipc and --month');
  }
  const uf9 = toDecimal(uf9Text);
  const ipc = toDecimal(ipcText);
  const month = /^(\d{4})-(\d{2})$/.exec(monthText);
  if (uf9 === undefined) return usage(`Not a number: ${uf9Text}`);
  if (ipc === undefined) return usage(`Not a number: ${ipcText}`);
  if (!month) return usage(`Not a month (YYYY-MM): ${monthText}`);
  const r = computeUfPeriod({ uf9, ipc, year: Number(month[1]), month: Number(month[2]) });
  if (!r.ok) return invalid(r);
  if (json) return done(JSON.stringify(r.value));
  return done(r.value.map((d) => `${d.date}  ${d.value.toFixed(2)}`).join('\n'));
}

/**
 * Runs the command line `argv` (without `node` and the script) and returns what to
 * print. Never throws on bad input.
 *
 * @example
 * run(['rut', '12345678']); // { stdout: '12.345.678-5\n', stderr: '', code: 0 }
 */
export function run(argv: readonly string[], version = '0.0.0'): RunOutput {
  const parsed = parseArgs(argv);
  if (!parsed.ok) return usage(parsed.message);
  const p = parsed.value;
  if (p.flags.has('version')) return done(version);
  const [command, ...rest] = p.positional;
  if (p.flags.has('help') || command === undefined || command === 'help') {
    return command === undefined && !p.flags.has('help') ? usage('No command given') : done(USAGE);
  }
  const sub: Parsed = { positional: rest, flags: p.flags };
  const json = p.flags.has('json');
  if (p.flags.has('validate') && command !== 'rut') return usage('--validate is only for rut');
  switch (command) {
    case 'rut':
      return rutCommand(sub, json);
    case 'holidays':
      return holidaysCommand(sub, json);
    case 'business-days':
      return businessDaysCommand(sub, json);
    case 'uf':
      return ufCommand(sub, json);
    default:
      return usage(`Unknown command: ${command}`);
  }
}
