import { Icon } from '../icons';
import { useLang } from '../i18n';
import type { PromoRecord } from '../catalog';

export default function PromoBanner({ promo }: { promo: PromoRecord | null }) {
  const { t } = useLang();
  if (!promo) return null;

  return (
    <section className="promobanner" id="aksiya">
      <span className="promobanner__tag">
        <Icon name="gift" size={14} /> {t('promo.tag')}
      </span>
      <h3>{promo.title}</h3>
      <p>{promo.text}</p>
      <a className="btn btn--primary" href="#/mashinalar">
        {t('promo.cta')}
        <Icon name="arrowRight" size={16} />
      </a>
      {promo.badge && <span className="promobanner__watermark">{promo.badge}</span>}
    </section>
  );
}
