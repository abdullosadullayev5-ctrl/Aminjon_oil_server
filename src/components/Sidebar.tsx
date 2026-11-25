import { Icon } from '../icons';
import { useLang } from '../i18n';
import { CATEGORIES } from '../data';
import type { PromoRecord } from '../catalog';

export default function Sidebar({ promo }: { promo: PromoRecord | null }) {
  const { t } = useLang();

  return (
    <aside className="sidebar">
      <div className="sidecard">
        <div className="sidecard__head">
          <Icon name="box" size={20} />
          {t('side.title')}
        </div>
        <ul className="catlist">
          {CATEGORIES.map((category, index) => (
            <li key={category.id}>
              <a className={index === 0 ? 'is-active' : ''} href="#mahsulotlar">
                <Icon name={category.icon} size={18} />
                <span>{t(category.key)}</span>
                <Icon name="chevronRight" size={15} className="chev" />
              </a>
            </li>
          ))}
        </ul>
      </div>

      {promo && (
        <div className="sidepromo">
          <span className="sidepromo__label">
            <Icon name="gift" size={15} />
            {t('side.promoTag')}
          </span>
          <h3>
            {promo.title}
            <b>{promo.badge}</b>
          </h3>
          <a className="btn btn--primary sidepromo__btn" href="#aksiya">
            {t('side.details')}
            <Icon name="arrowRight" size={16} />
          </a>
        </div>
      )}
    </aside>
  );
}
