import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import Header from './components/Header';
import Hero from './components/Hero';
import CatalogHero, { type CatalogPage } from './components/CatalogHero';
import CatalogLinks from './components/CatalogLinks';
import Calculator from './components/Calculator';
import QuickCalc from './components/QuickCalc';
import Products from './components/Products';
import Gallery from './components/Gallery';
import ServicesSection from './components/ServicesSection';
import PromoBanner from './components/PromoBanner';
import CarTypes from './components/CarTypes';
import Features from './components/Features';
import About from './components/About';
import Footer from './components/Footer';
import Admin from './components/Admin';
import Kassa from './components/Kassa';
import CheckIn from './components/CheckIn';
import { loadEntry, saveEntry, type CustomerEntry } from './checkin';
import Cart from './components/Cart';
import Booking from './components/Booking';
import {
  DEFAULT_DATA,
  fetchRemoteData,
  loadData,
  pushRemoteData,
  saveData,
  subscribeRemoteData,
  type RemoteState,
  type SiteData,
} from './catalog';
import {
  addToCart,
  cartCount,
  loadCart,
  saveCart,
  type CartInput,
  type CartLine,
} from './cart';
import { useLang } from './i18n';
import { trackVisit } from './records';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'aminjon-oil-servis:theme';

export default function App() {
  const { t } = useLang();
  const [data, setData] = useState<SiteData>(() => loadData());
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* standart rejim */
    }
    return 'dark';
  });
  const [route, setRoute] = useState(() => window.location.hash);
  const [cart, setCart] = useState<CartLine[]>(() => loadCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [entry, setEntry] = useState<CustomerEntry | null>(() => loadEntry());
  const [remote, setRemote] = useState<RemoteState>('loading');
  const remoteStamp = useRef<string | null>(null);
  const pushTimer = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);

  const isAdmin = route.startsWith('#/admin');
  const isKassa = route.startsWith('#/kassa');
  const page: CatalogPage | 'home' | 'calc' = route.startsWith('#/yoglar')
    ? 'oils'
    : route.startsWith('#/filtrlar')
      ? 'filters'
      : route.startsWith('#/mashinalar')
        ? 'cars'
        : route.startsWith('#/antifriz')
          ? 'antifreeze'
          : route.startsWith('#/kalkulyator')
            ? 'calc'
            : 'home';

  /* Umumiy katalog: admin qo'shgan mahsulotlar hamma qurilmada ko'rinadi. */
  useEffect(() => {
    let alive = true;
    void fetchRemoteData().then((result) => {
      if (!alive) return;
      if (!result) {
        setRemote('offline');
        return;
      }
      if (!result.data) {
        remoteStamp.current = null;
        setRemote('empty');
        return;
      }
      remoteStamp.current = JSON.stringify(result.data);
      setData(result.data);
      setRemote('synced');
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (saveData(data)) return;
    setToast("Xotira to'ldi — ortiqcha rasmlarni o'chiring.");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 4200);
  }, [data]);

  useEffect(() => {
    if (!isAdmin || remote === 'loading' || remote === 'offline') return undefined;
    const payload = JSON.stringify(data);
    if (payload === remoteStamp.current) return undefined;

    setRemote('saving');
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => {
      void pushRemoteData(data).then((ok) => {
        if (!ok) {
          setRemote('offline');
          return;
        }
        remoteStamp.current = payload;
        setRemote('synced');
      });
    }, 900);
    return undefined;
  }, [data, isAdmin, remote]);

  useEffect(() => () => window.clearTimeout(pushTimer.current), []);

  /* Boshqa qurilmada admin saqlagan bo'lsa, sahifa yangilanmasdan ko'rinadi. */
  useEffect(() => {
    if (isAdmin) return undefined;
    return subscribeRemoteData((next) => {
      remoteStamp.current = JSON.stringify(next);
      setData(next);
      setRemote('synced');
    });
  }, [isAdmin]);

  /* Saytga kirgan xaridorlar admin panelda ko'rinadi (kassa va admin hisobga olinmaydi). */
  useEffect(() => {
    if (!isAdmin && !isKassa && entry) trackVisit(entry);
  }, [isAdmin, isKassa, entry]);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* saqlanmasa ham rejim almashadi */
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => setRoute(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (route.startsWith('#/')) {
      window.scrollTo(0, 0);
      return;
    }
    if (route.length > 1) {
      document.getElementById(route.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [route]);

  useEffect(() => {
    setQuery('');
  }, [route]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const addToCartHandler = (items: CartInput | CartInput[]) => {
    const list = Array.isArray(items) ? items : [items];
    if (list.length === 0) return;
    setCart((current) => addToCart(current, list));
    setToast(
      list.length > 1
        ? `${list[0].name} +${list.length - 1} · ${t('cart.added')}`
        : `${list[0].name} · ${t('cart.added')}`,
    );
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const changeQty = (key: string, delta: number) =>
    setCart((current) =>
      current.map((line) =>
        line.key === key ? { ...line, qty: Math.max(1, line.qty + delta) } : line,
      ),
    );

  const removeLine = (key: string) => setCart((current) => current.filter((line) => line.key !== key));

  const clearCart = () => setCart([]);

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const openBooking = useCallback(() => setBookOpen(true), []);
  const closeBooking = useCallback(() => setBookOpen(false), []);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 3600);
  }, []);

  const toggleTheme = () => setTheme((value) => (value === 'dark' ? 'light' : 'dark'));

  const resetData = () => setData(JSON.parse(JSON.stringify(DEFAULT_DATA)) as SiteData);

  const activePromos = data.promos.filter((promo) => promo.active);
  const bannerPromo = activePromos[0] ?? null;

  const oils = data.products.filter((item) => item.kind === 'oil');
  const filters = data.products.filter((item) => item.kind === 'filter');
  const antifreeze = data.products.filter((item) => item.kind === 'antifreeze');

  /* Kassa — ishchilar uchun alohida, sayt menyusisiz oyna. */
  if (isKassa) return <Kassa data={data} />;

  /* Yangi mijoz avval ismi, mashina raqami va nomini yozadi, keyin sayt ochiladi. */
  if (!isAdmin && !entry) {
    return (
      <CheckIn
        onDone={(next) => {
          saveEntry(next);
          setEntry(next);
        }}
      />
    );
  }

  return (
    <div className="app">
      <Header
        cartCount={cartCount(cart)}
        onCartOpen={openCart}
        isAdmin={isAdmin}
        page={page}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {!isAdmin && page === 'home' && <Hero onBook={openBooking} />}
      {!isAdmin && page !== 'home' && page !== 'calc' && <CatalogHero page={page} />}

      <main className={`page container ${isAdmin ? 'page--admin' : ''}`}>
        {isAdmin ? (
          <Admin data={data} onChange={setData} onReset={resetData} sync={remote} />
        ) : page === 'home' ? (
          <>
            <Features />

            <div className={`page__row ${bannerPromo ? '' : 'page__row--single'}`}>
              <ServicesSection services={data.services} />
              <PromoBanner promo={bannerPromo} />
            </div>

            <Calculator
              oils={oils}
              filters={filters}
              cars={data.cars}
              services={data.services}
              onAdd={addToCartHandler}
              onOpenCart={openCart}
            />

            <CatalogLinks />
            <Gallery images={data.gallery} />
            <About />
          </>
        ) : page === 'calc' ? (
          <QuickCalc />
        ) : page === 'cars' ? (
          <>
            <CarTypes
              cars={data.cars}
              services={data.services}
              onAdd={addToCartHandler}
              onOpenCart={openCart}
            />

            <Calculator
              oils={oils}
              filters={filters}
              cars={data.cars}
              services={data.services}
              onAdd={addToCartHandler}
              onOpenCart={openCart}
            />
          </>
        ) : (
          <Products
            items={page === 'oils' ? oils : page === 'filters' ? filters : antifreeze}
            query={query}
            onQueryChange={setQuery}
            onAdd={addToCartHandler}
            title={t(`nav.${page}`)}
            showAll={false}
          />
        )}
      </main>

      <Footer />

      <a className="totop" href="#top" aria-label="Top">
        <Icon name="arrowRight" size={18} />
      </a>

      {cartOpen && (
        <Cart
          lines={cart}
          onClose={closeCart}
          onInc={(key) => changeQty(key, 1)}
          onDec={(key) => changeQty(key, -1)}
          onRemove={removeLine}
          onClear={clearCart}
        />
      )}

      {bookOpen && <Booking lines={cart} onClose={closeBooking} onSent={showToast} />}

      {toast && (
        <div className="toast" role="status">
          <span className="toast__check">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m4.6 12.4 5 5 9.8-10.8" />
            </svg>
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}
