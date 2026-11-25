import { useState } from 'react';
import { Icon } from '../icons';
import Logo from './Logo';
import { LANGS, useLang } from '../i18n';
import { ADDRESS, PHONE, PHONE_HREF, YANDEX_URL } from '../data';
import type { Theme } from '../App';

type Props = {
  cartCount: number;
  onCartOpen: () => void;
  onBook: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  isAdmin: boolean;
  theme: Theme;
  onToggleTheme: () => void;
};

const PRODUCT_MENU = ['cat.oil', 'cat.filter', 'cat.chem', 'cat.other'];
const SERVICE_MENU = ['calc.title', 'svc.oil', 'svc.to', 'svc.diagnostics'];

export default function Header({
  cartCount,
  onCartOpen,
  onBook,
  query,
  onQueryChange,
  isAdmin,
  theme,
  onToggleTheme,
}: Props) {
  const { lang, setLang, t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const themeLabel = theme === 'dark' ? t('theme.light') : t('theme.dark');

  return (
    <header className="header" id="top">
      <div className="topbar">
        <div className="container topbar__inner">
          <a className="brand" href="#/" onClick={close}>
            <Logo className="brand__logo" />
            <span className="brand__text">
              <strong>
                Aminjon_oil_servis<span>.uz</span>
              </strong>
              <em>{t('top.tagline')}</em>
            </span>
          </a>

          <a
            className="topbar__info topbar__info--address"
            href={YANDEX_URL}
            target="_blank"
            rel="noreferrer"
          >
            <span className="topbar__icon">
              <Icon name="pin" size={18} />
            </span>
            <span>
              <b>Buxoro sh.</b>
              <small>{ADDRESS.replace('Buxoro sh., ', '')}</small>
            </span>
          </a>

          <a className="topbar__info" href={PHONE_HREF}>
            <span className="topbar__icon">
              <Icon name="phone" size={18} />
            </span>
            <span>
              <b>{PHONE}</b>
              <small>{t('top.hours')}</small>
            </span>
          </a>

          <div className="topbar__tools">
            <div className="langswitch" role="group" aria-label={t('lang.label')}>
              {LANGS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`langswitch__btn ${lang === item.id ? 'is-active' : ''}`}
                  onClick={() => setLang(item.id)}
                  title={item.label}
                >
                  {item.short}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="theme-toggle"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
          </div>

          <button
            className="btn btn--primary topbar__cta"
            type="button"
            onClick={() => {
              close();
              onBook();
            }}
          >
            <Icon name="calendar" size={18} />
            {t('top.book')}
          </button>

          <button
            className="topbar__burger"
            type="button"
            onClick={() => setIsOpen((value) => !value)}
            aria-label="Menu"
            aria-expanded={isOpen}
          >
            <Icon name={isOpen ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </div>

      <nav className="navbar">
        <div className="container navbar__inner">
          <ul className={`navlist ${isOpen ? 'is-open' : ''}`}>
            <li>
              <a
                className={`navlist__item ${isAdmin ? '' : 'is-active'}`}
                href="#/"
                onClick={close}
              >
                <Icon name="home" size={18} />
                {t('nav.home')}
              </a>
            </li>
            <li className="navlist__has-menu">
              <a className="navlist__item" href="#mahsulotlar" onClick={close}>
                <Icon name="droplet" size={18} />
                {t('nav.oils')}
                <Icon name="chevronDown" size={14} />
              </a>
              <div className="navlist__menu">
                {PRODUCT_MENU.map((key) => (
                  <a key={key} href="#mahsulotlar" onClick={close}>
                    {t(key)}
                  </a>
                ))}
              </div>
            </li>
            <li className="navlist__has-menu">
              <a className="navlist__item" href="#xizmatlar" onClick={close}>
                <Icon name="wrench" size={18} />
                {t('nav.services')}
                <Icon name="chevronDown" size={14} />
              </a>
              <div className="navlist__menu">
                {SERVICE_MENU.map((key) => (
                  <a key={key} href="#xizmatlar" onClick={close}>
                    {t(key)}
                  </a>
                ))}
              </div>
            </li>
            <li>
              <a className="navlist__item" href="#aksiya" onClick={close}>
                <Icon name="gift" size={18} />
                {t('nav.promos')}
              </a>
            </li>
            <li>
              <a className="navlist__item" href="#biz" onClick={close}>
                <Icon name="info" size={18} />
                {t('nav.about')}
              </a>
            </li>
            <li>
              <a className="navlist__item" href="#aloqa" onClick={close}>
                <Icon name="phone" size={18} />
                {t('nav.contact')}
              </a>
            </li>
            <li>
              <a
                className={`navlist__item navlist__item--admin ${isAdmin ? 'is-active' : ''}`}
                href="#/admin"
                onClick={close}
              >
                <Icon name="sliders" size={18} />
                {t('nav.admin')}
              </a>
            </li>
          </ul>

          <label className="search">
            <Icon name="search" size={18} />
            <input
              type="search"
              placeholder={t('nav.search')}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              aria-label={t('nav.search')}
            />
          </label>

          <button
            className="navcart"
            type="button"
            onClick={() => {
              close();
              onCartOpen();
            }}
          >
            <Icon name="cart" size={18} />
            <span>{t('nav.cart')}</span>
            {cartCount > 0 && <b>{cartCount}</b>}
          </button>
        </div>
      </nav>
    </header>
  );
}
