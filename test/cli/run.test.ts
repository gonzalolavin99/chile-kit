import { describe, expect, it } from 'vitest';
import { run, USAGE } from '../../cli/run';

const out = (...argv: string[]) => run(argv);

describe('general', () => {
  it('prints help and version', () => {
    expect(out('--help')).toEqual({ stdout: `${USAGE}\n`, stderr: '', code: 0 });
    expect(out('help')).toEqual({ stdout: `${USAGE}\n`, stderr: '', code: 0 });
    expect(out('rut', '--help').code).toBe(0);
    expect(run(['--version'], '1.2.3')).toEqual({ stdout: '1.2.3\n', stderr: '', code: 0 });
    expect(out('--version').stdout).toBe('0.0.0\n');
  });

  it('fails with code 2 and the usage on wrong usage', () => {
    for (const argv of [
      [],
      ['nope'],
      ['rut', '1', '--nope'],
      ['rut', '1', '--json=yes'],
      ['holidays', '2027', '--region'],
      ['holidays', '2027', '--region='],
      ['holidays', '2026', '--validate'],
    ]) {
      const r = run(argv);
      expect(r.code).toBe(2);
      expect(r.stdout).toBe('');
      expect(r.stderr).toContain(USAGE);
    }
    expect(out('nope').stderr).toMatch(/^Unknown command: nope/);
    expect(out().stderr).toMatch(/^No command given/);
    expect(out('rut', '1', '--nope').stderr).toMatch(/^Unknown option --nope/);
  });
});

describe('rut', () => {
  it('adds the check digit to a body', () => {
    expect(out('rut', '12345678')).toEqual({ stdout: '12.345.678-5\n', stderr: '', code: 0 });
    expect(out('rut', '12.345.678').stdout).toBe('12.345.678-5\n');
    expect(out('rut', '6').stdout).toBe('6-K\n');
    expect(out('rut', '12345678', '--json').stdout).toBe('{"rut":"12.345.678-5"}\n');
  });

  it('formats a full RUT', () => {
    expect(out('rut', '12345678-5').stdout).toBe('12.345.678-5\n');
    expect(out('rut', '6k').stdout).toBe('6-K\n');
    expect(out('rut', '12345678-4')).toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/^Error BAD_DV/),
    });
  });

  it('rejects a bad body', () => {
    for (const body of ['0', '000', '1234567890', '12a4']) {
      expect(out('rut', body)).toMatchObject({
        code: 1,
        stderr: expect.stringMatching(/INVALID_BODY/),
      });
    }
  });

  it('validates', () => {
    expect(out('rut', '--validate', '12.345.678-5').stdout).toBe('valid 12.345.678-5\n');
    expect(out('rut', '--validate', '12.345.678-4')).toMatchObject({ code: 1, stdout: '' });
    expect(out('rut', '--validate', '12.345.678-5', '--json')).toEqual({
      stdout: '{"valid":true,"rut":"12.345.678-5"}\n',
      stderr: '',
      code: 0,
    });
    expect(out('rut', '--validate', '12.345.678-4', '--json')).toEqual({
      stdout: '{"valid":false,"error":"BAD_DV"}\n',
      stderr: '',
      code: 1,
    });
  });

  it('needs exactly one argument', () => {
    expect(out('rut').code).toBe(2);
    expect(out('rut', '1', '2').code).toBe(2);
  });
});

describe('holidays', () => {
  it('lists a year', () => {
    const r = out('holidays', '2027');
    expect(r.code).toBe(0);
    expect(r.stdout.split('\n')[0]).toBe('2027-01-01  Año Nuevo');
    expect(r.stdout.endsWith('\n')).toBe(true);
  });

  it('adds regional holidays with --region or --commune', () => {
    const plain = out('holidays', '2026').stdout;
    expect(plain).not.toContain('2026-06-07');
    expect(out('holidays', '2026', '--region', 'ap').stdout).toContain('2026-06-07');
    expect(out('holidays', '2026', '--region=CL-AP').stdout).toContain('2026-06-07');
    expect(out('holidays', '2026', '--commune', '16101').stdout).toContain('2026-08-20');
  });

  it('prints JSON', () => {
    const list = JSON.parse(out('holidays', '2026', '--json').stdout) as { date: string }[];
    expect(list[0]?.date).toBe('2026-01-01');
  });

  it('fails on bad input', () => {
    expect(out('holidays', '1999')).toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/YEAR_OUT_OF_RANGE/),
    });
    expect(out('holidays', '2026', '--region', 'XX').stderr).toMatch(/INVALID_REGION/);
    expect(out('holidays', 'next').code).toBe(2);
    expect(out('holidays').code).toBe(2);
    expect(out('holidays', '2026', '2027').code).toBe(2);
  });
});

describe('business-days', () => {
  it('adds, finds the next, counts and checks', () => {
    expect(out('business-days', 'add', '2026-12-20', '10').stdout).toBe('2027-01-05\n');
    expect(out('business-days', 'add', '2027-01-05', '-10').stdout).toBe('2026-12-18\n');
    expect(out('business-days', 'next', '2026-12-24').stdout).toBe('2026-12-28\n');
    expect(out('business-days', 'count', '2026-12-20', '2027-01-05').stdout).toBe('10\n');
    expect(out('business-days', 'is', '2026-12-25').stdout).toBe('no\n');
    expect(out('business-days', 'is', '2026-12-24').stdout).toBe('yes\n');
    expect(out('business-days', 'is', '2026-12-25', '--json').stdout).toBe('false\n');
    expect(out('business-days', 'next', '2026-12-24', '--json').stdout).toBe('"2026-12-28"\n');
  });

  it('uses the calendar and region options', () => {
    expect(out('business-days', 'is', '2026-12-31').stdout).toBe('yes\n');
    expect(out('business-days', 'is', '2026-12-31', '--calendar', 'banking').stdout).toBe('no\n');
    expect(
      out('business-days', 'is', '2026-06-07', '--calendar', 'civil', '--region', 'AP').stdout,
    ).toBe('no\n');
    expect(out('business-days', 'is', '2026-12-31', '--calendar', 'weekly').code).toBe(2);
  });

  it('fails on bad input', () => {
    expect(out('business-days', 'add', '2026-02-30', '1')).toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/INVALID_DAY/),
    });
    expect(out('business-days', 'add', '2026-12-20', '1.5').code).toBe(2);
    for (const argv of [
      ['business-days'],
      ['business-days', 'skip', '2026-12-20'],
      ['business-days', 'add', '2026-12-20'],
      ['business-days', 'next'],
      ['business-days', 'count', '2026-12-20'],
      ['business-days', 'is'],
    ]) {
      expect(run(argv).code).toBe(2);
    }
  });
});

describe('uf', () => {
  const args = ['uf', '--uf9', '39000.12', '--ipc', '0.004', '--month', '2027-01'];

  it('lists the daily UF of a period', () => {
    const r = run(args);
    expect(r.code).toBe(0);
    const lines = r.stdout.trimEnd().split('\n');
    expect(lines[0]).toMatch(/^2027-01-10 {2}\d+\.\d{2}$/);
    expect(lines.at(-1)).toBe('2027-02-09  39156.12');
    expect(lines).toHaveLength(31);
  });

  it('prints JSON', () => {
    const days = JSON.parse(run([...args, '--json']).stdout) as { date: string; value: number }[];
    expect(days[0]?.date).toBe('2027-01-10');
    expect(days).toHaveLength(31);
  });

  it('fails on bad input', () => {
    expect(out('uf', '--uf9', '0', '--ipc', '0.004', '--month', '2027-01')).toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/INVALID_UF/),
    });
    for (const argv of [
      ['uf', '--uf9', '1', '--ipc', '0.004'],
      ['uf', '--uf9', 'abc', '--ipc', '0.004', '--month', '2027-01'],
      ['uf', '--uf9', '1', '--ipc', '1e-3', '--month', '2027-01'],
      ['uf', '--uf9', '1', '--ipc', '0.004', '--month', '2027-1'],
      ['uf', 'x', '--uf9', '1', '--ipc', '0.004', '--month', '2027-01'],
    ]) {
      expect(run(argv).code).toBe(2);
    }
  });
});
