import { describe, expect, it } from 'vitest';
import { checkNumeric, expectedNumeric, isExact, parseNumeric, toleranceFor } from './grading';
import type { Question } from './types';

const q = (over: Partial<Question>): Question => ({
  id: 1, topic: 't', difficulty: 1, type: 'numeric', prompt: '', explanation: '', ...over,
});

describe('parseNumeric', () => {
  it('parses plain and scientific', () => {
    expect(parseNumeric('4.7')).toBe(4.7);
    expect(parseNumeric('1e-3')).toBe(0.001);
    expect(parseNumeric('-2.5')).toBe(-2.5);
  });
  it('parses SI prefixes, case-sensitive m/M', () => {
    expect(parseNumeric('4.7k')).toBeCloseTo(4700);
    expect(parseNumeric('10m')).toBeCloseTo(0.01);
    expect(parseNumeric('2M')).toBeCloseTo(2e6);
    expect(parseNumeric('2.2u')).toBeCloseTo(2.2e-6);
    expect(parseNumeric('4k7')).toBeCloseTo(4700);
  });
  it('strips the expected units', () => {
    expect(parseNumeric('12 V', 'V')).toBe(12);
    expect(parseNumeric('3.3V', 'V')).toBe(3.3);
    expect(parseNumeric('4.7 kohm', 'Ω')).toBeCloseTo(4700);
    expect(parseNumeric('5 mA', 'mA')).toBe(5);
  });
  it('converts between prefixed units', () => {
    expect(parseNumeric('4.7k', 'kΩ')).toBeCloseTo(4.7);
    expect(parseNumeric('4.7', 'kΩ')).toBeCloseTo(4.7);
    expect(parseNumeric('4700 Ω', 'kΩ')).toBeCloseTo(4.7);
    expect(parseNumeric('4.7 kohm', 'kΩ')).toBeCloseTo(4.7);
    expect(parseNumeric('0.005 A', 'mA')).toBeCloseTo(5);
    expect(parseNumeric('5m', 'mA')).toBeCloseTo(5);
    expect(parseNumeric('0.1G', 'MHz')).toBeCloseTo(100);
    expect(parseNumeric('100 MHz', 'MHz')).toBeCloseTo(100);
    expect(parseNumeric('10u', 'µH')).toBeCloseTo(10);
    expect(parseNumeric('17.28', 'kWh')).toBeCloseTo(17.28);
  });
  it('leaves non-SI units alone', () => {
    expect(parseNumeric('65536', 'levels')).toBe(65536);
    expect(parseNumeric('48', 'pins')).toBe(48);
    expect(parseNumeric('5%', '%')).toBe(5);
    expect(parseNumeric('25 °C/W', '°C/W')).toBe(25);
    expect(parseNumeric('2', 'V/µs')).toBe(2);
  });
  it('rejects junk', () => {
    expect(parseNumeric('abc')).toBeNull();
    expect(parseNumeric('')).toBeNull();
  });
});

describe('tolerance', () => {
  it('interprets forms', () => {
    expect(toleranceFor(q({ tolerance: 0.05 }))).toEqual({ kind: 'rel', value: 0.05 });
    expect(toleranceFor(q({ tolerance: '5%' }))).toEqual({ kind: 'rel', value: 0.05 });
    expect(toleranceFor(q({ tolerance: '±0.1' }))).toEqual({ kind: 'abs', value: 0.1 });
    expect(toleranceFor(q({}))).toEqual({ kind: 'rel', value: 0.02 });
  });
  it('checks answers', () => {
    const buck = q({ answer: 0.4167, tolerance: 0.02 });
    expect(checkNumeric(buck, '0.42')).toBe(true);
    expect(checkNumeric(buck, '0.5')).toBe(false);
    expect(checkNumeric(q({ answer: 2.5, tolerance: '±0.1', units: 'A' }), '2.58 A')).toBe(true);
    expect(checkNumeric(q({ answer: 65536, tolerance: '±0.5', units: 'levels' }), '65536')).toBe(true);
    expect(checkNumeric(q({ answer: 65536, tolerance: '±0.5', units: 'levels' }), '65537')).toBe(false);
  });
  it('treats ±0 as an exact answer', () => {
    const exact = q({ answer: 13, tolerance: '±0' });
    expect(isExact(exact)).toBe(true);
    expect(isExact(q({ tolerance: 0.03 }))).toBe(false);
    expect(checkNumeric(exact, '13')).toBe(true);
    expect(checkNumeric(exact, '12.9')).toBe(false);
  });
});

describe('every numeric question in the bank', () => {
  const files = import.meta.glob('../../public/data/questions/*.json', { eager: true, import: 'default' }) as Record<string, Question[]>;
  const numeric = Object.values(files).flat().filter((x) => x.type === 'numeric');

  it('has numeric questions to check', () => {
    expect(numeric.length).toBeGreaterThan(0);
  });

  it.each(numeric.map((x) => [x.id, x] as const))('#%s grades its own answer as correct, bare and with units', (_, x) => {
    const want = expectedNumeric(x);
    expect(want).not.toBeNull();
    expect(checkNumeric(x, String(want))).toBe(true);
    if (x.units) expect(checkNumeric(x, `${want} ${x.units}`)).toBe(true);
  });
});
