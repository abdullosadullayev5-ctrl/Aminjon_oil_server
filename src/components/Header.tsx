import { useState } from 'react';
import { Icon } from '../icons';
import { LANGS, useLang } from '../i18n';
import {
  ADDRESS,
  INSTAGRAM_URL,
  PHONE,
  PHONE_HREF,
  TELEGRAM_URL,
  YANDEX_URL,
} from '../data';
import type { Theme } from '../App';
import type { CatalogPage } from './CatalogHero';

type Props = {
  cartCount: number;
  onCartOpen: () => void;
  isAdmin: boolean;
  page: CatalogPage | 'home' | 'calc';
  theme: Theme;
  onToggleTheme: () => void;
};

const SOCIALS = [
  { icon: 'telegram' as const, label: 'Telegram', href: TELEGRAM_URL },
  { icon: 'instagram' as const, label: 'Instagram', href: INSTAGRAM_URL },
];

const CATALOG_MENU = [
  { key: 'nav.oils', href: '#/yoglar' },
  { key: 'nav.filters', href: '#/filtrlar' },
  { key: 'nav.cars', href: '#/mashinalar' },
  { key: 'nav.antifreeze', href: '#/antifriz' },
];

const LANG_LABEL: Record<string, string> = {
  uz: "O'zbekcha",
  uzc: 'Ўзбекча',
  ru: 'Русский',
  en: 'English',
};

export default function Header({
  cartCount,
  onCartOpen,
  isAdmin,
  page,
  theme,
  onToggleTheme,
}: Props) {
  const { lang, setLang, t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const themeLabel = theme === 'dark' ? t('theme.light') : t('theme.dark');

  return (
    <header className="refhead" id="top">
      <div className="refhead__top">
        <div className="refhead__wrap refhead__row">
          <a className="refhead__tel" href={PHONE_HREF}>
            <b>{t('top.tel')}</b> {PHONE}
          </a>

          <a
            className="refhead__addr"
            href={YANDEX_URL}
            target="_blank"
            rel="noreferrer"
          >
            {ADDRESS}
          </a>

          <div className="refhead__social">
            {SOCIALS.map((social) => (
              <a
                key={social.icon}
                href={social.href}
                aria-label={social.label}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name={social.icon} size={15} />
              </a>
            ))}
            <button
              type="button"
              className="refhead__theme"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="refhead__bar">
        <div className="refhead__wrap refhead__bar-inner">
          <div className="refhead__lang" role="group" aria-label={t('lang.label')}>
            {LANGS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={lang === item.id ? 'is-active' : ''}
                onClick={() => setLang(item.id)}
                title={item.label}
              >
                {LANG_LABEL[item.id]}
              </button>
            ))}
          </div>

          <div className="refhead__right">
            <nav className={`refnav ${isOpen ? 'is-open' : ''}`} aria-label={t('nav.menu')}>
              <a
                className={`refnav__link ${!isAdmin && page === 'home' ? 'is-active' : ''}`}
                href="#/"
                onClick={close}
              >
                {t('nav.home')}
              </a>

              <div className="refnav__drop">
                <a
                  className={`refnav__link ${!isAdmin && page !== 'home' && page !== 'calc' ? 'is-active' : ''}`}
                  href="#/yoglar"
                  onClick={close}
                >
                  {t('nav.catalog')}
                  <Icon name="chevronDown" size={13} />
                </a>
                <div className="refnav__menu">
                  {CATALOG_MENU.map((item) => (
                    <a key={item.key} href={item.href} onClick={close}>
                      {t(item.key)}
                    </a>
                  ))}
                </div>
              </div>

              <a
                className={`refnav__link ${!isAdmin && page === 'calc' ? 'is-active' : ''}`}
                href="#/kalkulyator"
                onClick={close}
              >
                {t('nav.calc')}
              </a>

              <a className="refnav__link" href="#biz" onClick={close}>
                {t('nav.about')}
              </a>
              <a className="refnav__link" href="#aloqa" onClick={close}>
                {t('nav.contact')}
              </a>

              <button
                type="button"
                className="refnav__cart"
                onClick={() => {
                  close();
                  onCartOpen();
                }}
              >
                <Icon name="cart" size={15} />
                {t('nav.cart')}
                {cartCount > 0 && <b>{cartCount}</b>}
              </button>

              <div className="refnav__langs" role="group" aria-label={t('lang.label')}>
                {LANGS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={lang === item.id ? 'is-active' : ''}
                    onClick={() => setLang(item.id)}
                  >
                    {LANG_LABEL[item.id]}
                  </button>
                ))}
              </div>

              <a className="refnav__admin" href="#/admin" onClick={close}>
                {t('nav.admin')}
              </a>
            </nav>

            <a
              className={`refhead__admin ${isAdmin ? 'is-active' : ''}`}
              href="#/admin"
              aria-label={t('nav.admin')}
              title={t('nav.admin')}
            >
              <Icon name="sliders" size={14} />
              <span>Admin</span>
            </a>

            <button
              className="refhead__burger"
              type="button"
              onClick={() => setIsOpen((value) => !value)}
              aria-label={t('nav.menu')}
              aria-expanded={isOpen}
            >
              <Icon name={isOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
