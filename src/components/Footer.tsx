import { Icon } from '../icons';
import Logo from './Logo';
import { ADDRESS, PHONE, PHONE_HREF, YANDEX_URL } from '../data';
import { useLang } from '../i18n';

const LINKS = [
  { key: 'nav.home', href: '#top' },
  { key: 'nav.oils', href: '#mahsulotlar' },
  { key: 'nav.services', href: '#xizmatlar' },
  { key: 'nav.promos', href: '#aksiya' },
  { key: 'nav.about', href: '#biz' },
  { key: 'nav.contact', href: '#aloqa' },
  { key: 'nav.admin', href: '#/admin' },
];

const SOCIALS: { icon: 'telegram' | 'youtube' | 'instagram' | 'facebook'; label: string; href: string }[] = [
  { icon: 'telegram', label: 'Telegram', href: 'https://t.me/' },
  { icon: 'youtube', label: 'YouTube', href: 'https://youtube.com/' },
  { icon: 'instagram', label: 'Instagram', href: 'https://instagram.com/' },
  { icon: 'facebook', label: 'Facebook', href: 'https://facebook.com/' },
];

export default function Footer() {
  const { t } = useLang();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <a className="brand" href="#top">
            <Logo className="brand__logo" />
            <span className="brand__text">
              <strong>
                Aminjon_oil_servis<span>.uz</span>
              </strong>
              <em>{t('top.tagline')}</em>
            </span>
          </a>
          <p>{t('foot.desc')}</p>
          <div className="socials">
            {SOCIALS.map((social) => (
              <a
                key={social.icon}
                href={social.href}
                aria-label={social.label}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name={social.icon} size={18} />
              </a>
            ))}
          </div>
        </div>

        <div className="footer__col">
          <h4>{t('foot.pages')}</h4>
          <ul>
            {LINKS.map((link) => (
              <li key={link.key}>
                <a href={link.href}>{t(link.key)}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__col">
          <h4>{t('foot.contact')}</h4>
          <ul>
            <li>
              <a href={PHONE_HREF}>{PHONE}</a>
            </li>
            <li>
              <a href={YANDEX_URL} target="_blank" rel="noreferrer">
                {ADDRESS}
              </a>
            </li>
            <li>{t('top.hours')}</li>
          </ul>
          <a className="btn btn--primary footer__cta" href={PHONE_HREF}>
            <Icon name="phone" size={16} />
            {t('hero.call')}
          </a>
        </div>
      </div>

      <div className="container footer__bottom">
        <span>{t('foot.copy')}</span>
        <span>{ADDRESS}</span>
      </div>
    </footer>
  );
}
