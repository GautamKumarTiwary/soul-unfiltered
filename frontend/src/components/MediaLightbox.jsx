import { useEffect } from 'react';
import { X } from 'lucide-react';

export function MediaLightbox({ url, alt, onClose }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900/90 border border-zinc-700 text-zinc-200 hover:text-white hover:bg-zinc-800 transition-colors"
        aria-label="Close image preview"
      >
        <X className="w-5 h-5" />
      </button>

      <img
        src={url}
        alt={alt || 'Shared community image'}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain border border-zinc-800 shadow-2xl"
      />
    </div>
  );
}

