import { useLang } from '../i18n';

export type CatalogPage = 'oils' | 'filters' | 'cars' | 'antifreeze';

export const CATALOG_LINKS: { page: CatalogPage; href: string; key: string }[] = [
  { page: 'oils', href: '#/yoglar', key: 'nav.oils' },
  { page: 'filters', href: '#/filtrlar', key: 'nav.filters' },
  { page: 'cars', href: '#/mashinalar', key: 'nav.cars' },
  { page: 'antifreeze', href: '#/antifriz', key: 'nav.antifreeze' },
];

export default function CatalogHero({ page }: { page: CatalogPage }) {
  const { t } = useLang();

  return (
    <section className="cathero">
      <div className="cathero__wrap">
        <span className="cathero__eyebrow">{t('page.eyebrow')}</span>
        <h1>{t(`nav.${page}`)}</h1>
        <p>{t(`page.${page}.lead`)}</p>

        <nav className="cathero__tabs" aria-label={t('nav.catalog')}>
          {CATALOG_LINKS.map((link) => (
            <a
              key={link.page}
              href={link.href}
              className={link.page === page ? 'is-active' : ''}
            >
              {t(link.key)}
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
