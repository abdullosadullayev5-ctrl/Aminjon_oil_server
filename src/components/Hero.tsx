import { Icon } from '../icons';
import { useLang } from '../i18n';
import { PHONE_HREF } from '../data';

export default function Hero() {
  const { t } = useLang();
  const benefits = ['hero.b1', 'hero.b2', 'hero.b3'];

  return (
    <section className="hero">
      <div className="hero__media">
        <img className="hero__img hero__img--main" src="/images/hero-2.jpg" alt="Auto service" />
        <img className="hero__img hero__img--alt" src="/images/hero-1.jpg" alt="Oil change" />
      </div>

      <div className="hero__content">
        <span className="hero__brand">Aminjon_oil_servis.uz</span>
        <h1>
          {t('hero.title1')}
          <br />
          <em>{t('hero.title2')}</em>
        </h1>

        <ul className="hero__list">
          {benefits.map((key) => (
            <li key={key}>
              <span className="hero__check">
                <Icon name="check" size={13} />
              </span>
              {t(key)}
            </li>
          ))}
        </ul>

        <div className="hero__actions">
          <a className="btn btn--primary" href="#kalkulyator">
            {t('hero.order')}
            <Icon name="arrowRight" size={17} />
          </a>
          <a className="btn btn--ghost-light" href={PHONE_HREF}>
            <Icon name="phone" size={16} />
            {t('hero.call')}
          </a>
        </div>
      </div>

      <div className="hero__badge">
        <Icon name="shield" size={30} />
        <strong>100%</strong>
        <span>{t('hero.badge')}</span>
      </div>
    </section>
  );
}
