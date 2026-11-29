import { useLang } from '../i18n';

type Props = {
  onBook: () => void;
};

export default function Hero({ onBook }: Props) {
  const { t } = useLang();
  const tags = ['hero.b1', 'hero.b2', 'hero.b3'];

  return (
    <section className="refhero">
      <div className="refhero__media" aria-hidden="true">
        <img src="/images/hero-porsche.jpg" alt="" />
      </div>

      <div className="refhero__wrap">
        <div className="refhero__content">
          <h1>
            <span>{t('hero.title1')}</span>
            <span>{t('hero.title2')}</span>
          </h1>

          <ul className="refhero__tags">
            {tags.map((key) => (
              <li key={key}>
                <i />
                {t(key)}
              </li>
            ))}
          </ul>

          <button type="button" className="refhero__cta" onClick={onBook}>
            {t('hero.order')}
          </button>
        </div>
      </div>

      <aside className="refhero__card">
        <h2>{t('hero.cardTitle')}</h2>
        <p>{t('hero.cardText')}</p>
      </aside>

      <a className="refhero__scroll" href="#katalog" aria-label={t('hero.scroll')}>
        <span />
      </a>
    </section>
  );
}
