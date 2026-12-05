import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Icon } from '../icons';
import Logo from './Logo';
import { formatPrice } from '../data';
import type { SiteData } from '../catalog';
import {
  clearKassaSession,
  fetchKassaToday,
  kassaLogin,
  loadKassaSession,
  saveKassaSession,
  sell,
  type KassaSession,
  type SaleLine,
  type Totals,
} from '../sales';

type SellItem = {
  id: string;
  name: string;
  spec: string;
  price: number;
  kind: string;
};

type BasketLine = SellItem & { qty: number };

const KIND_LABEL: Record<string, string> = {
  oil: 'Moy',
  filter: 'Filtr',
  antifreeze: 'Antifriz',
  service: 'Xizmat',
};

const FILTERS = [
  { id: 'all', label: 'Hammasi' },
  { id: 'oil', label: 'Moylar' },
  { id: 'filter', label: 'Filtrlar' },
  { id: 'antifreeze', label: 'Antifriz' },
  { id: 'service', label: 'Xizmatlar' },
];

type Props = {
  data: SiteData;
};

/** Kassa: ishchi parol bilan kiradi, tovarni tanlaydi va sotuvni yozadi. */
export default function Kassa({ data }: Props) {
  const [session, setSession] = useState<KassaSession | null>(() => loadKassaSession());
  const [login, setLogin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [basket, setBasket] = useState<BasketLine[]>([]);
  const [payment, setPayment] = useState<'cash' | 'card'>('cash');
  const [note, setNote] = useState('');
  const [selling, setSelling] = useState(false);
  const [flash, setFlash] = useState('');
  const [today, setToday] = useState<Totals | null>(null);

  useEffect(() => {
    if (!session) return;
    void fetchKassaToday(session.key).then(setToday);
  }, [session]);

  const sellItems = useMemo<SellItem[]>(
    () => [
      ...data.products.map((item) => ({
        id: item.id,
        name: item.name,
        spec: item.spec,
        price: item.price,
        kind: item.kind,
      })),
      ...data.services.map((item) => ({
        id: item.id,
        name: item.name,
        spec: 'Xizmat',
        price: item.price,
        kind: 'service',
      })),
    ],
    [data],
  );

  const shown = (() => {
    const text = query.trim().toLowerCase();
    return sellItems.filter(
      (item) =>
        (filter === 'all' || item.kind === filter) &&
        (!text || `${item.name} ${item.spec}`.toLowerCase().includes(text)),
    );
  })();

  const total = basket.reduce((sum, line) => sum + line.qty * line.price, 0);
  const count = basket.reduce((sum, line) => sum + line.qty, 0);

  const handleLogin = (event: FormEvent) => {
    event.preventDefault();
    const name = login.trim();
    if (name.length < 2) {
      setError('Loginni kiriting.');
      return;
    }
    if (pin.trim().length < 4) {
      setError('Parolni kiriting.');
      return;
    }
    setBusy(true);
    setError('');
    void kassaLogin(name, pin.trim())
      .then(({ key, worker: workerName }) => {
        const next = { key, worker: workerName };
        saveKassaSession(next);
        setSession(next);
        setPin('');
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Login yoki parol noto'g'ri.");
      })
      .finally(() => setBusy(false));
  };

  const handleLogout = () => {
    clearKassaSession();
    setSession(null);
    setBasket([]);
    setLogin('');
    setNote('');
    setFlash('');
    setToday(null);
  };

  const addItem = (item: SellItem) => {
    setFlash('');
    setBasket((current) => {
      const found = current.find((line) => line.id === item.id);
      if (found) {
        return current.map((line) =>
          line.id === item.id ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [...current, { ...item, qty: 1 }];
    });
  };

  const changeQty = (id: string, delta: number) => {
    setBasket((current) =>
      current
        .map((line) => (line.id === id ? { ...line, qty: line.qty + delta } : line))
        .filter((line) => line.qty > 0),
    );
  };

  const removeLine = (id: string) => {
    setBasket((current) => current.filter((line) => line.id !== id));
  };

  const sellNow = () => {
    if (!session || basket.length === 0 || selling) return;
    const items: SaleLine[] = basket.map((line) => ({
      name: line.name,
      qty: line.qty,
      price: line.price,
    }));

    setSelling(true);
    setError('');
    void sell({ items, payment, note: note.trim() }, session.key)
      .then((result) => {
        setToday(result.today);
        setFlash(
          `Sotildi: ${formatPrice(result.sale.total)}${
            result.notified ? ' · Telegramga yuborildi' : ''
          }`,
        );
        setBasket([]);
        setNote('');
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Sotuvni saqlab bo'lmadi.";
        /* Serverda ishchi ro'yxati o'zgargan bo'lsa — qaytadan kirish kerak. */
        if (message.includes('Sessiya eskirgan')) {
          clearKassaSession();
          setSession(null);
        }
        setError(message);
      })
      .finally(() => setSelling(false));
  };

  if (!session) {
    return (
      <main className="page container page--admin">
        <div className="admin">
          <div className="admin__loginwrap">
            <div className="login">
              <a className="login__brand" href="#/">
                <Logo className="brand__logo" />
                <span>
                  <strong>
                    Aminjon_oil_servis<span>.uz</span>
                  </strong>
                  <em>Kassa</em>
                </span>
              </a>

              <h1>Kassaga kirish</h1>
              <p>Har bir ishchi o'z logini va paroli bilan kiradi — sotuvlar shu nomga yoziladi.</p>

              <form onSubmit={handleLogin}>
                <label className="login__field">
                  <span>Login</span>
                  <input
                    value={login}
                    onChange={(event) => setLogin(event.target.value)}
                    placeholder="Azimbek"
                    autoComplete="username"
                  />
                </label>

                <label className="login__field">
                  <span>Parol</span>
                  <input
                    type="password"
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    placeholder="Kassa paroli"
                    autoComplete="current-password"
                  />
                </label>

                {error && <p className="login__error">{error}</p>}

                <button className="btn btn--primary login__btn" type="submit" disabled={busy}>
                  {busy ? 'Tekshirilmoqda…' : 'Kirish'}
                  <Icon name="arrowRight" size={16} />
                </button>
              </form>

              <a className="login__back" href="#/">
                <Icon name="arrowRight" size={14} /> Saytga qaytish
              </a>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page container page--admin">
      <div className="admin">
        <div className="admin__bar">
          <span className="admin__baricon">
            <Icon name="cart" size={20} />
          </span>
          <div className="admin__bartext">
            <strong>Kassa</strong>
            <span>Sotuvni tanlang va chekni yoping</span>
          </div>
          <span className="admin__badge">
            <Icon name="users" size={13} /> {session.worker}
          </span>
          <div className="admin__actions">
            {today && (
              <span className="admin__sync admin__sync--synced">
                Bugun: {formatPrice(today.total)} · {today.count} chek
              </span>
            )}
            <a className="adm-logout" href="#/admin">
              <Icon name="sliders" size={13} /> Admin panel
            </a>
            <button type="button" className="adm-logout" onClick={handleLogout}>
              <Icon name="close" size={13} /> Chiqish
            </button>
          </div>
        </div>

        <div className="kassa">
          <section className="kassa__catalog">
            <div className="kassa__tools">
              <label className="adm-vehsearch kassa__search">
                <Icon name="search" size={14} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tovar yoki xizmatni qidirish"
                  aria-label="Tovar qidirish"
                />
              </label>
              <div className="kassa__filters">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`kassa__filter ${filter === item.id ? 'is-active' : ''}`}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="kassa__grid">
              {shown.length === 0 && <p className="adm-empty">Tovar topilmadi.</p>}
              {shown.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className="kassa__item"
                  onClick={() => addItem(item)}
                >
                  <span className="kassa__itemkind">{KIND_LABEL[item.kind] ?? 'Tovar'}</span>
                  <span className="kassa__itemname">{item.name}</span>
                  <span className="kassa__itemspec">{item.spec}</span>
                  <span className="kassa__itemprice">{formatPrice(item.price)}</span>
                </button>
              ))}
            </div>
          </section>

          <aside className="kassa__cart">
            <header className="kassa__carthead">
              <h3>
                <Icon name="cart" size={16} /> Chek
              </h3>
              <b>{count}</b>
            </header>

            {basket.length === 0 ? (
              <p className="adm-empty">Chek bo'sh. Chapdan tovar tanlang.</p>
            ) : (
              <div className="kassa__lines">
                {basket.map((line) => (
                  <div className="kassa__line" key={line.id}>
                    <div className="kassa__linehead">
                      <strong>{line.name}</strong>
                      <button
                        type="button"
                        className="kassa__del"
                        onClick={() => removeLine(line.id)}
                        aria-label="O'chirish"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                    <div className="kassa__linebar">
                      <span className="kassa__qty">
                        <button type="button" onClick={() => changeQty(line.id, -1)} aria-label="Kamaytirish">
                          −
                        </button>
                        <b>{line.qty}</b>
                        <button type="button" onClick={() => changeQty(line.id, 1)} aria-label="Ko'paytirish">
                          +
                        </button>
                      </span>
                      <span className="kassa__linesum">{formatPrice(line.qty * line.price)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="kassa__pay">
              <button
                type="button"
                className={`kassa__paybtn ${payment === 'cash' ? 'is-active' : ''}`}
                onClick={() => setPayment('cash')}
              >
                Naqd
              </button>
              <button
                type="button"
                className={`kassa__paybtn ${payment === 'card' ? 'is-active' : ''}`}
                onClick={() => setPayment('card')}
              >
                Karta
              </button>
            </div>

            <label className="kassa__note">
              <span>Izoh (ixtiyoriy)</span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Mashina raqami, mijoz ismi…"
              />
            </label>

            <div className="kassa__total">
              <span>Jami</span>
              <strong>{formatPrice(total)}</strong>
            </div>

            {flash && <p className="kassa__flash">{flash}</p>}
            {error && <p className="adm-error kassa__error">{error}</p>}

            <button
              type="button"
              className="btn btn--primary kassa__sell"
              onClick={sellNow}
              disabled={basket.length === 0 || selling}
            >
              <Icon name="check" size={16} /> {selling ? 'Saqlanmoqda…' : 'Sotish'}
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}
