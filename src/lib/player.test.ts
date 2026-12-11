import { describe, expect, it } from 'vitest';
import { avatarInitials, displayName, scoreInitials } from './player';

describe('player name', () => {
  it('falls back when empty', () => {
    for (const n of ['', '   ']) {
      expect(displayName(n)).toBe('Player');
      expect(avatarInitials(n)).toBe('P1');
      expect(scoreInitials(n)).toBe('P1');
    }
  });

  it('derives avatar initials', () => {
    expect(avatarInitials('Ada Lovelace')).toBe('AL');
    expect(avatarInitials('Mary Ann Evans')).toBe('ME');
    expect(avatarInitials('ada')).toBe('AD');
    expect(avatarInitials('Z')).toBe('Z');
  });

  it('derives 3-letter high-score initials', () => {
    expect(scoreInitials('Ada Lovelace')).toBe('ADL');
    expect(scoreInitials('Mary Ann Evans')).toBe('MAE');
    expect(scoreInitials('nikola')).toBe('NIK');
    expect(scoreInitials('Jo')).toBe('JO');
    expect(scoreInitials("  O'Neil  ")).toBe('ONE');
  });

  it('trims the display name', () => {
    expect(displayName('  Ada  ')).toBe('Ada');
  });
});
