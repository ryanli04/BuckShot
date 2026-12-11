import { useProgress } from '../lib/storage';
import { PixelLogo } from './Pixel';

export function Logo({ size = 30 }: { size?: number }) {
  const { settings } = useProgress();
  if (settings.style === 'arcade') return <PixelLogo size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="14" fill="#0b2018" stroke="#1f5a43" strokeWidth="2" />
      <path d="M8 40h4a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0h4" fill="none" stroke="#e9a84a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 24l7-6M52 32h7M50 40l7 6" stroke="#39f0c0" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="46" cy="40" r="3.5" fill="#39f0c0" />
    </svg>
  );
}
