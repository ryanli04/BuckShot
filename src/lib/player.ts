const words = (name: string) => name.trim().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);

export const displayName = (name: string) => name.trim() || 'Player';

export function avatarInitials(name: string): string {
  const w = words(name);
  if (w.length === 0) return 'P1';
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[w.length - 1][0]).toUpperCase();
}

export function scoreInitials(name: string): string {
  const w = words(name);
  if (w.length === 0) return 'P1';
  const s = w.length >= 3 ? w[0][0] + w[1][0] + w[2][0] : w.length === 2 ? w[0].slice(0, 2) + w[1][0] : w[0].slice(0, 3);
  return s.toUpperCase();
}
