import { Icon } from '../icons';
import { ADDRESS, PHONE, PHONE_HREF, REVIEWS_URL, YANDEX_URL } from '../data';
import { useLang } from '../i18n';

export default function About() {
  const { t } = useLang();

  return (
    <section className="about" id="biz">
      <div className="about__text section-card">
        <span className="eyebrow">{t('about.eyebrow')}</span>
        <h2>{t('about.title')}</h2>
        <p>{t('about.text')}</p>
        <ul className="about__facts">
          <li>
            <strong>12+</strong>
            <span>{t('about.years')}</span>
          </li>
          <li>
            <strong>8 000+</strong>
            <span>{t('about.clients')}</span>
          </li>
          <li>
            <strong>100%</strong>
            <span>{t('about.original')}</span>
          </li>
        </ul>
        <div className="about__actions">
          <a className="btn btn--dark" href={REVIEWS_URL} target="_blank" rel="noreferrer">
            <Icon name="star" size={16} />
            {t('about.reviews')}
          </a>
          <a className="btn btn--outline" href={YANDEX_URL} target="_blank" rel="noreferrer">
            <Icon name="pin" size={16} />
            {t('about.map')}
          </a>
        </div>
      </div>

      <div className="about__card" id="aloqa">
        <span className="eyebrow">{t('about.contactEyebrow')}</span>
        <h3>{t('about.contactTitle')}</h3>
        <ul className="contactlist">
          <li>
            <span className="contactlist__icon">
              <Icon name="pin" size={17} />
            </span>
            <div>
              <small>{t('about.address')}</small>
              <b>{ADDRESS}</b>
            </div>
          </li>
          <li>
            <span className="contactlist__icon">
              <Icon name="phone" size={17} />
            </span>
            <div>
              <small>{t('about.phone')}</small>
              <a href={PHONE_HREF}>{PHONE}</a>
            </div>
          </li>
          <li>
            <span className="contactlist__icon">
              <Icon name="clock" size={17} />
            </span>
            <div>
              <small>{t('about.hours')}</small>
              <b>{t('top.hours')}</b>
            </div>
          </li>
        </ul>
        <a className="btn btn--primary" href={YANDEX_URL} target="_blank" rel="noreferrer">
          <Icon name="arrowRight" size={16} />
          {t('about.route')}
        </a>
      </div>
    </section>
  );
}
