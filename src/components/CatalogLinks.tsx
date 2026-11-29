import { Icon, type IconName } from '../icons';
import { useLang } from '../i18n';
import { CATALOG_LINKS, type CatalogPage } from './CatalogHero';

const ICONS: Record<CatalogPage, IconName> = {
  oils: 'droplet',
  filters: 'filter',
  cars: 'car',
  antifreeze: 'flask',
};

export default function CatalogLinks() {
  const { t } = useLang();

  return (
    <section className="catlinks section-card" id="katalog">
      <div className="section-head">
        <h2>
          <Icon name="box" size={18} className="section-head__icon" />
          {t('home.catalogTitle')}
        </h2>
      </div>

      <div className="catlinks__grid">
        {CATALOG_LINKS.map((link) => (
          <a className="catlink" href={link.href} key={link.page}>
            <span className="catlink__icon">
              <Icon name={ICONS[link.page]} size={20} />
            </span>
            <b>{t(link.key)}</b>
            <span>{t(`home.${link.page}`)}</span>
            <em>
              {t('home.catalogCta')} <Icon name="arrowRight" size={14} />
            </em>
          </a>
        ))}
      </div>
    </section>
  );
}
