import { describe, expect, it } from 'vitest';
import { mergeQuestion } from './bank-lib.mjs';

const meta = { id: 7, topic: 'passives-rc-and-rlc', sourceId: 'pass-001' };
const raw = { id: 'pass-001', topic: 'Passives, RC & RLC', prompt: 'p', explanation: 'e' };

describe('mergeQuestion commonMistake', () => {
  it('carries an incoming note through, trimmed', () => {
    const q = mergeQuestion(undefined, { ...raw, commonMistake: '  Using the final value.  ' }, meta);
    expect(q).toMatchObject({ id: 7, topic: 'passives-rc-and-rlc', sourceId: 'pass-001', commonMistake: 'Using the final value.' });
  });

  it('accepts snake_case and stores camelCase', () => {
    const q = mergeQuestion(undefined, { ...raw, common_mistake: 'Snake.' }, meta);
    expect(q.commonMistake).toBe('Snake.');
    expect(q).not.toHaveProperty('common_mistake');
  });

  it('replaces an existing note, keeps it when the incoming entry has none, and omits blanks', () => {
    const prev = { id: 7, commonMistake: 'Old.' };
    expect(mergeQuestion(prev, { ...raw, commonMistake: 'New.' }, meta).commonMistake).toBe('New.');
    expect(mergeQuestion(prev, raw, meta).commonMistake).toBe('Old.');
    expect(mergeQuestion(prev, { ...raw, commonMistake: ' ' }, meta).commonMistake).toBe('Old.');
    expect(mergeQuestion(undefined, { ...raw, commonMistake: '' }, meta)).not.toHaveProperty('commonMistake');
  });
});
