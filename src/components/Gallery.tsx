import { useState } from 'react';
import { Icon } from '../icons';
import { useLang } from '../i18n';
import Lightbox from './Lightbox';

type Props = {
  images: string[];
  title?: string;
};

export default function Gallery({ images, title }: Props) {
  const { t } = useLang();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (!images || images.length === 0) return null;

  return (
    <section className="gallery section-card" id="galereya">
      <div className="section-head">
        <h2>
          <Icon name="search" size={18} className="section-head__icon" />
          {title ?? t('gallery.title')}
        </h2>
      </div>

      <div className="gallery__grid">
        {images.map((src, idx) => (
          <button
            type="button"
            key={idx}
            className="gallery__item"
            onClick={() => setOpenIndex(idx)}
            aria-label={t('gallery.enlarge')}
          >
            <img src={src} alt="" loading="lazy" />
            <span className="gallery__zoom">
              <Icon name="search" size={16} />
            </span>
          </button>
        ))}
      </div>

      {openIndex !== null && (
        <Lightbox
          images={images}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onIndex={setOpenIndex}
        />
      )}
    </section>
  );
}