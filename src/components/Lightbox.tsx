import { useEffect } from 'react';
import { Icon } from '../icons';

type Props = {
  images: string[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
};

export default function Lightbox({ images, index, onClose, onIndex }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
      else if (event.key === 'ArrowRight') onIndex((index + 1) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [images.length, index, onClose, onIndex]);

  if (images.length === 0) return null;
  const safeIndex = Math.min(Math.max(index, 0), images.length - 1);
  const src = images[safeIndex];

  return (
    <div className="lightbox" role="dialog" aria-modal="true" onClick={onClose}>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="Yopish">
        <Icon name="close" size={20} />
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--prev"
            onClick={(event) => {
              event.stopPropagation();
              onIndex((safeIndex - 1 + images.length) % images.length);
            }}
            aria-label="Oldingi"
          >
            ‹
          </button>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--next"
            onClick={(event) => {
              event.stopPropagation();
              onIndex((safeIndex + 1) % images.length);
            }}
            aria-label="Keyingi"
          >
            ›
          </button>
        </>
      )}
      <img
        className="lightbox__img"
        src={src}
        alt=""
        onClick={(event) => event.stopPropagation()}
      />
      {images.length > 1 && (
        <span className="lightbox__counter">
          {safeIndex + 1} / {images.length}
        </span>
      )}
    </div>
  );
}