import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      else e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <div className="lightbox-paper" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt={alt} />
      </div>
      <button className="lightbox-close" aria-label="Close zoom" onClick={onClose}>✕</button>
    </div>,
    document.body,
  );
}

/** Image on a white "paper" backing so black-line schematics stay readable in any theme. Click to zoom. */
export function Zoomable({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`paper paper-zoom ${className}`} onClick={() => setOpen(true)} title="Click to zoom" aria-label={`Zoom: ${alt}`}>
        <img src={src} alt={alt} loading="lazy" draggable={false} />
        <span className="zoom-badge" aria-hidden>⤢</span>
      </button>
      {open && <Lightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}
