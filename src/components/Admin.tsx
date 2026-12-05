import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Icon } from '../icons';
import Logo from './Logo';
import ProductArt from './ProductArt';
import { deleteImage, uploadImage } from '../imageUpload';
import { isSignedIn, signIn, signOut } from '../auth';
import { formatPrice } from '../data';
import {
  fetchRecords,
  type CustomerRecord,
  type VisitRecord,
} from '../records';
import {
  createId,
  type RemoteState,
  type CatalogItem,
  type CatalogKind,
  type CarRecord,
  type PromoRecord,
  type ServiceRecord,
  type SiteData,
} from '../catalog';

type Props = {
  data: SiteData;
  onChange: Dispatch<SetStateAction<SiteData>>;
  onReset: () => void;
  sync: RemoteState;
};

const SYNC_LABEL: Record<RemoteState, string> = {
  loading: 'Tekshirilmoqda…',
  saving: 'Saqlanmoqda…',
  synced: 'Hammaga ko\'rinadi',
  empty: 'Bazaga yozilmoqda…',
  offline: 'Serverga ulanmadi',
};

type Tab = CatalogKind | 'cars' | 'services' | 'promos' | 'buyers' | 'gallery';

const TABS: {
  id: Tab;
  label: string;
  icon: 'droplet' | 'filter' | 'flask' | 'car' | 'wrench' | 'gift' | 'users' | 'info';
}[] = [
  { id: 'oil', label: 'Moylar', icon: 'droplet' },
  { id: 'filter', label: 'Filtrlar', icon: 'filter' },
  { id: 'antifreeze', label: 'Antifriz', icon: 'flask' },
  { id: 'cars', label: 'Mashinalar', icon: 'car' },
  { id: 'services', label: 'Xizmatlar', icon: 'wrench' },
  { id: 'promos', label: 'Aksiyalar', icon: 'gift' },
  { id: 'buyers', label: 'Xaridorlar', icon: 'users' },
  { id: 'gallery', label: 'Galereya', icon: 'info' },
];

const formatAt = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '—';
  return date.toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const EMPTY_PRODUCT = { name: '', spec: '', price: '', image: '' };
const EMPTY_CAR = { label: '', note: '', image: '', price: '' };
const EMPTY_SERVICE = { name: '', price: '' };
const EMPTY_PROMO = { badge: '', title: '', text: '' };

const toPrice = (value: string) => Number(value.replace(/\s/g, '').replace(',', '.'));

function AdmField({
  caption,
  className = '',
  children,
}: {
  caption: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`adm-field ${className}`.trim()}>
      <span className="adm-field__cap">{caption}</span>
      {children}
    </div>
  );
}

function FilePick({
  className = '',
  hint = 'Yuklash',
  children,
  onPick,
}: {
  className?: string;
  hint?: string;
  children: ReactNode;
  onPick: (file: File) => void;
}) {
  return (
    <label className={`adm-pick ${className}`.trim()} title="Rasm tanlash yoki almashtirish">
      {children}
      <span className="adm-pick__hint">{hint}</span>
      <input
        type="file"
        accept="image/*"
        className="adm-pick__input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

export default function Admin({ data, onChange, onReset, sync }: Props) {
  const [signedIn, setSignedIn] = useState(() => isSignedIn());
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<Tab>('oil');
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [carForm, setCarForm] = useState(EMPTY_CAR);
  const [serviceForm, setServiceForm] = useState(EMPTY_SERVICE);
  const [promoForm, setPromoForm] = useState(EMPTY_PROMO);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(0);

  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [logLoading, setLogLoading] = useState(false);
  const [logStamp, setLogStamp] = useState('');

  const loadLogs = useCallback(() => {
    setLogLoading(true);
    void fetchRecords().then(({ visits: visitRows, customers: customerRows }) => {
      setVisits(visitRows);
      setCustomers(customerRows);
      setLogLoading(false);
      setLogStamp(
        new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
      );
    });
  }, []);

  useEffect(() => {
    if (signedIn) loadLogs();
  }, [signedIn, loadLogs]);

  const orders = customers.filter((item) => item.kind === 'order');
  const bookings = customers.filter((item) => item.kind === 'booking');

  const oils = data.products.filter((item) => item.kind === 'oil');
  const filters = data.products.filter((item) => item.kind === 'filter');
  const antifreezes = data.products.filter((item) => item.kind === 'antifreeze');
  const products =
    tab === 'oil' ? oils : tab === 'filter' ? filters : antifreezes;
  const activePromos = data.promos.filter((promo) => promo.active).length;

  const handleLogin = (event: FormEvent) => {
    event.preventDefault();
    if (signIn(login, password)) {
      setSignedIn(true);
      setAuthError('');
      setPassword('');
    } else {
      setAuthError("Login yoki parol noto'g'ri. Qayta urinib ko'ring.");
    }
  };

  const handleLogout = () => {
    signOut();
    setSignedIn(false);
    setLogin('');
    setPassword('');
  };

  const changeTab = (next: Tab) => {
    setTab(next);
    setError('');
  };

  /* ---------- Telefondan yoki kompyuterdan rasm ---------- */
  const pickImage = (file: File, apply: (image: string) => void) => {
    setUploading((count) => count + 1);
    void uploadImage(file)
      .then((image) => {
        apply(image);
        setError('');
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Rasmni yuklab bo'lmadi.");
      })
      .finally(() => setUploading((count) => Math.max(0, count - 1)));
  };

  /* ---------- Mahsulotlar ---------- */
  const updateProduct = (id: string, patch: Partial<CatalogItem>) =>
    onChange((current) => ({
      ...current,
      products: current.products.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const addProduct = (event: FormEvent) => {
    event.preventDefault();
    const kind: CatalogKind =
      tab === 'filter' ? 'filter' : tab === 'antifreeze' ? 'antifreeze' : 'oil';
    const price = toPrice(productForm.price);
    if (productForm.name.trim().length < 2) {
      setError('Mahsulot nomini kiriting (kamida 2 ta belgi).');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError("Narxni to'g'ri kiriting.");
      return;
    }
    onChange((current) => ({
      ...current,
      products: [
        ...current.products,
        {
          id: createId(kind),
          kind,
          name: productForm.name.trim(),
          spec: productForm.spec.trim() || 'Spetsifikatsiya kiritilmagan',
          price,
          image: productForm.image.trim() || undefined,
        },
      ],
    }));
    setProductForm(EMPTY_PRODUCT);
    setError('');
  };

  const removeProduct = (item: CatalogItem) => {
    if (!window.confirm(`"${item.name}" o'chirilsinmi?`)) return;
    onChange((current) => ({
      ...current,
      products: current.products.filter((row) => row.id !== item.id),
    }));
  };

  /* ---------- Mashinalar ---------- */
  const updateCar = (id: string, patch: Partial<CarRecord>) =>
    onChange((current) => ({
      ...current,
      cars: current.cars.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const addCar = (event: FormEvent) => {
    event.preventDefault();
    const price = toPrice(carForm.price);
    if (carForm.label.trim().length < 2) {
      setError('Mashina turi nomini kiriting.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("Mashina uchun narxni to'g'ri kiriting.");
      return;
    }
    onChange((current) => ({
      ...current,
      cars: [
        ...current.cars,
        {
          id: createId('car'),
          label: carForm.label.trim(),
          note: carForm.note.trim(),
          image: carForm.image.trim() || '/images/car-sedan.jpg',
          price,
        },
      ],
    }));
    setCarForm(EMPTY_CAR);
    setError('');
  };

  const removeCar = (item: CarRecord) => {
    if (!window.confirm(`"${item.label}" o'chirilsinmi?`)) return;
    onChange((current) => ({ ...current, cars: current.cars.filter((row) => row.id !== item.id) }));
  };

  /* ---------- Xizmatlar ---------- */
  const updateService = (id: string, patch: Partial<ServiceRecord>) =>
    onChange((current) => ({
      ...current,
      services: current.services.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const addService = (event: FormEvent) => {
    event.preventDefault();
    const price = toPrice(serviceForm.price);
    if (serviceForm.name.trim().length < 2) {
      setError('Xizmat nomini kiriting.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("Xizmat narxini to'g'ri kiriting.");
      return;
    }
    onChange((current) => ({
      ...current,
      services: [
        ...current.services,
        { id: createId('svc'), name: serviceForm.name.trim(), price },
      ],
    }));
    setServiceForm(EMPTY_SERVICE);
    setError('');
  };

  const removeService = (item: ServiceRecord) => {
    if (!window.confirm(`"${item.name}" o'chirilsinmi?`)) return;
    onChange((current) => ({
      ...current,
      services: current.services.filter((row) => row.id !== item.id),
    }));
  };

  /* ---------- Aksiyalar ---------- */
  const updatePromo = (id: string, patch: Partial<PromoRecord>) =>
    onChange((current) => ({
      ...current,
      promos: current.promos.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const addPromo = (event: FormEvent) => {
    event.preventDefault();
    if (promoForm.title.trim().length < 3) {
      setError('Aksiya sarlavhasini kiriting.');
      return;
    }
    onChange((current) => ({
      ...current,
      promos: [
        ...current.promos,
        {
          id: createId('promo'),
          badge: promoForm.badge.trim() || '−10%',
          title: promoForm.title.trim(),
          text: promoForm.text.trim(),
          active: true,
        },
      ],
    }));
    setPromoForm(EMPTY_PROMO);
    setError('');
  };

  const removePromo = (item: PromoRecord) => {
    if (!window.confirm(`"${item.title}" aksiyasi o'chirilsinmi?`)) return;
    onChange((current) => ({ ...current, promos: current.promos.filter((row) => row.id !== item.id) }));
  };

  /* ---------- Galereya ---------- */
  const addGalleryImages = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    void (async () => {
      setError('');
      let failed = 0;
      for (const file of list) {
        try {
          const image = await uploadImage(file);
          onChange((current) => ({ ...current, gallery: [...current.gallery, image] }));
        } catch {
          failed += 1;
        }
      }
      if (failed > 0) {
        setError(`${failed} ta rasmni yuklab bo'lmadi. Qayta urinib ko'ring.`);
      }
    })();
  };

  /** Mavjud galereya rasmini yangisiga almashtiradi (telefondan ham). */
  const replaceGalleryImage = (index: number, file: File) => {
    const previous = data.gallery[index];
    pickImage(file, (image) => {
      onChange((current) => ({
        ...current,
        gallery: current.gallery.map((src, i) => (i === index ? image : src)),
      }));
      if (previous && previous !== image) void deleteImage(previous);
    });
  };

  const removeGalleryImage = (index: number) => {
    const src = data.gallery[index];
    if (src) void deleteImage(src);
    onChange((current) => ({
      ...current,
      gallery: current.gallery.filter((_, i) => i !== index),
    }));
  };

  const reset = () => {
    if (
      window.confirm(
        "Barcha o'zgarishlar bekor qilinadi va boshlang'ich ma'lumotlar tiklanadi. Davom etamizmi?",
      )
    ) {
      onReset();
      setError('');
    }
  };

  if (!signedIn) {
    return (
      <div className="admin">
        <div className="admin__loginwrap">
          <div className="login">
            <a className="login__brand" href="#/">
              <Logo className="brand__logo" />
              <span>
                <strong>
                  Aminjon_oil_servis<span>.uz</span>
                </strong>
                <em>Boshqaruv paneli</em>
              </span>
            </a>

            <h1>Admin panelga kirish</h1>
            <p>Mahsulot, mashina, narx va aksiyalarni boshqarish uchun login va parolni kiriting.</p>

            <form onSubmit={handleLogin}>
              <label className="login__field">
                <span>Login</span>
                <input
                  value={login}
                  onChange={(event) => setLogin(event.target.value)}
                  placeholder="Loginni kiriting"
                  autoComplete="username"
                />
              </label>

              <label className="login__field">
                <span>Parol</span>
                <span className="login__pass">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Parolni kiriting"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="login__eye"
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? 'Yashirish' : "Ko'rsatish"}
                  </button>
                </span>
              </label>

              {authError && <p className="login__error">{authError}</p>}

              <button className="btn btn--primary login__btn" type="submit">
                Kirish
                <Icon name="arrowRight" size={16} />
              </button>
            </form>

            <a className="login__back" href="#/">
              <Icon name="arrowRight" size={14} /> Saytga qaytish
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin">
      <div className="admin__body">
        <div className="admin__bar">
          <span className="admin__baricon">
            <Icon name="sliders" size={20} />
          </span>
          <div className="admin__bartext">
            <strong>Boshqaruv paneli</strong>
            <span>Narx, nom, rasm va aksiyalarni o'zgartirish</span>
          </div>
          <span className="admin__badge">
            <Icon name="sliders" size={13} /> Admin
          </span>
          <div className="admin__actions">
            <span className={`admin__sync admin__sync--${sync}`}>
              {sync === 'synced' ? '✓ ' : ''}
              {SYNC_LABEL[sync]}
            </span>
            <button type="button" className="adm-logout" onClick={handleLogout}>
              <Icon name="close" size={13} /> Chiqish
            </button>
            <a className="btn btn--primary admin__back" href="#/">
              <Icon name="home" size={16} /> Saytga qaytish
            </a>
          </div>
        </div>

        <div className="admin__stats">
          <div className="stat">
            <span>Jami mahsulot</span>
            <strong>{data.products.length}</strong>
          </div>
          <div className="stat">
            <span>Mashina turlari</span>
            <strong>{data.cars.length}</strong>
          </div>
          <div className="stat">
            <span>Xizmatlar</span>
            <strong>{data.services.length}</strong>
          </div>
          <div className="stat">
            <span>Faol aksiya</span>
            <strong className="stat__price">
              {activePromos} / {data.promos.length}
            </strong>
          </div>
        </div>

        <section className="admin__panel">
          <div className="admin__tabs">
            {TABS.map((item) => {
              const count =
                item.id === 'oil'
                  ? oils.length
                  : item.id === 'filter'
                    ? filters.length
                    : item.id === 'antifreeze'
                      ? antifreezes.length
                      : item.id === 'cars'
                      ? data.cars.length
                      : item.id === 'services'
                        ? data.services.length
                        : item.id === 'buyers'
                          ? customers.length
                          : item.id === 'gallery'
                            ? data.gallery.length
                            : data.promos.length;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`adm-tab ${tab === item.id ? 'is-active' : ''}`}
                  onClick={() => changeTab(item.id)}
                >
                  <Icon name={item.icon} size={15} /> {item.label} <b>{count}</b>
                </button>
              );
            })}
          </div>

          {(tab === 'oil' || tab === 'filter' || tab === 'antifreeze') && (
            <>
              <div className="adm-head">
                <span>Rasm</span>
                <span>Nomi</span>
                <span>Tavsif</span>
                <span>Narx</span>
                <span>Rasm yo'li</span>
                <span>Amal</span>
              </div>

              <div className="admin__list">
                {products.length === 0 && (
                  <p className="adm-empty">
                    Bu bo'limda mahsulot yo'q. Quyidagi forma orqali yangisini qo'shing.
                  </p>
                )}

                {products.map((item) => (
                  <div className="adm-row" key={item.id}>
                    <AdmField caption="Rasm" className="adm-field--thumb">
                      <FilePick
                        className="adm-pick--thumb"
                        hint="Almashtirish"
                        onPick={(file) =>
                          pickImage(file, (image) => updateProduct(item.id, { image }))
                        }
                      >
                        <span className="adm-thumb">
                          <ProductArt item={item} />
                        </span>
                      </FilePick>
                    </AdmField>
                    <AdmField caption="Nomi">
                      <input
                        className="adm-input adm-input--name"
                        value={item.name}
                        onChange={(event) => updateProduct(item.id, { name: event.target.value })}
                        aria-label="Mahsulot nomi"
                      />
                    </AdmField>
                    <AdmField caption="Tavsif">
                      <input
                        className="adm-input adm-input--spec"
                        value={item.spec}
                        onChange={(event) => updateProduct(item.id, { spec: event.target.value })}
                        aria-label="Mahsulot tavsifi"
                      />
                    </AdmField>
                    <AdmField caption="Narx (so'm)">
                      <label className="adm-price">
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={item.price}
                          onChange={(event) =>
                            updateProduct(item.id, {
                              price: Math.max(0, Number(event.target.value) || 0),
                            })
                          }
                          aria-label="Narx"
                        />
                        <span>so'm</span>
                      </label>
                    </AdmField>
                    <AdmField caption="Rasm yo'li">
                      {item.image?.startsWith('data:') || item.image?.startsWith('/api/images/') ? (
                        <span className="adm-imgnote">
                          <Icon name="check" size={12} /> Saytga yuklandi
                          <button
                            type="button"
                            className="adm-imgclear"
                            onClick={() => updateProduct(item.id, { image: undefined })}
                          >
                            O'chirish
                          </button>
                        </span>
                      ) : (
                        <input
                          className="adm-input adm-input--image"
                          value={item.image ?? ''}
                          onChange={(event) =>
                            updateProduct(item.id, { image: event.target.value || undefined })
                          }
                          placeholder="/images/oil-shell.jpg"
                          aria-label="Rasm yo'li"
                        />
                      )}
                    </AdmField>
                    <button
                      type="button"
                      className="adm-del"
                      onClick={() => removeProduct(item)}
                    >
                      <Icon name="close" size={13} /> O'chirish
                    </button>
                  </div>
                ))}
              </div>

              <form className="admin__form" onSubmit={addProduct}>
                <div className="field">
                  <label htmlFor="adm-name">Nomi</label>
                  <input
                    id="adm-name"
                    value={productForm.name}
                    onChange={(event) =>
                      setProductForm((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="Shell Helix HX7"
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-spec">Tavsif</label>
                  <input
                    id="adm-spec"
                    value={productForm.spec}
                    onChange={(event) =>
                      setProductForm((current) => ({ ...current, spec: event.target.value }))
                    }
                    placeholder="5W-40 · 4 L"
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-price">Narx (so'm)</label>
                  <input
                    id="adm-price"
                    inputMode="numeric"
                    value={productForm.price}
                    onChange={(event) =>
                      setProductForm((current) => ({ ...current, price: event.target.value }))
                    }
                    placeholder="730000"
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-image">Rasm (telefon yoki kompyuter)</label>
                  <input
                    id="adm-image"
                    type="file"
                    accept="image/*"
                    className="adm-file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) {
                        pickImage(file, (image) =>
                          setProductForm((current) => ({ ...current, image })),
                        );
                      }
                    }}
                  />
                </div>
                <button className="btn btn--primary" type="submit">
                  <Icon name="check" size={16} /> Qo'shish
                </button>
              </form>
            </>
          )}

          {tab === 'cars' && (
            <>
              <div className="adm-head adm-head--cars">
                <span>Rasm</span>
                <span>Nomi</span>
                <span>Mashinalar</span>
                <span>Rasm yo'li</span>
                <span>Narx</span>
                <span>Amal</span>
              </div>

              <div className="admin__list">
                {data.cars.length === 0 && (
                  <p className="adm-empty">Mashina turi qo'shilmagan.</p>
                )}

                {data.cars.map((item) => (
                  <div className="adm-row adm-row--cars" key={item.id}>
                    <AdmField caption="Rasm" className="adm-field--thumb">
                      <FilePick
                        className="adm-pick--thumb"
                        hint="Almashtirish"
                        onPick={(file) => pickImage(file, (image) => updateCar(item.id, { image }))}
                      >
                        <span className="adm-thumb adm-thumb--wide">
                          <img src={item.image || '/images/car-sedan.jpg'} alt={item.label} />
                        </span>
                      </FilePick>
                    </AdmField>
                    <AdmField caption="Nomi">
                      <input
                        className="adm-input"
                        value={item.label}
                        onChange={(event) => updateCar(item.id, { label: event.target.value })}
                        aria-label="Mashina turi"
                      />
                    </AdmField>
                    <AdmField caption="Mashinalar">
                      <input
                        className="adm-input"
                        value={item.note}
                        onChange={(event) => updateCar(item.id, { note: event.target.value })}
                        aria-label="Mashina modellari"
                        placeholder="Cobalt, Nexia"
                      />
                    </AdmField>
                    <AdmField caption="Rasm yo'li">
                      {item.image.startsWith('data:') || item.image.startsWith('/api/images/') ? (
                        <span className="adm-imgnote">
                          <Icon name="check" size={12} /> Saytga yuklandi
                          <button
                            type="button"
                            className="adm-imgclear"
                            onClick={() => updateCar(item.id, { image: '/images/car-sedan.jpg' })}
                          >
                            O'chirish
                          </button>
                        </span>
                      ) : (
                        <input
                          className="adm-input"
                          value={item.image}
                          onChange={(event) => updateCar(item.id, { image: event.target.value })}
                          aria-label="Rasm yo'li"
                          placeholder="/images/car-sedan.jpg"
                        />
                      )}
                    </AdmField>
                    <AdmField caption="Narx (so'm)">
                      <label className="adm-price">
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={item.price}
                          onChange={(event) =>
                            updateCar(item.id, {
                              price: Math.max(0, Number(event.target.value) || 0),
                            })
                          }
                          aria-label="Mashina narxi"
                        />
                        <span>so'm</span>
                      </label>
                    </AdmField>
                    <button type="button" className="adm-del" onClick={() => removeCar(item)}>
                      <Icon name="close" size={13} /> O'chirish
                    </button>
                  </div>
                ))}
              </div>

              <form className="admin__form admin__form--cars" onSubmit={addCar}>
                <div className="field">
                  <label htmlFor="car-label">Nomi</label>
                  <input
                    id="car-label"
                    value={carForm.label}
                    onChange={(event) =>
                      setCarForm((current) => ({ ...current, label: event.target.value }))
                    }
                    placeholder="Sedan"
                  />
                </div>
                <div className="field">
                  <label htmlFor="car-note">Mashinalar</label>
                  <input
                    id="car-note"
                    value={carForm.note}
                    onChange={(event) =>
                      setCarForm((current) => ({ ...current, note: event.target.value }))
                    }
                    placeholder="Cobalt, Nexia, Lacetti"
                  />
                </div>
                <div className="field">
                  <label htmlFor="car-image">Rasm (telefon yoki kompyuter)</label>
                  <input
                    id="car-image"
                    type="file"
                    accept="image/*"
                    className="adm-file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) {
                        pickImage(file, (image) => setCarForm((current) => ({ ...current, image })));
                      }
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="car-price">Narx (so'm)</label>
                  <input
                    id="car-price"
                    inputMode="numeric"
                    value={carForm.price}
                    onChange={(event) =>
                      setCarForm((current) => ({ ...current, price: event.target.value }))
                    }
                    placeholder="650000"
                  />
                </div>
                <button className="btn btn--primary" type="submit">
                  <Icon name="check" size={16} /> Qo'shish
                </button>
              </form>
            </>
          )}

          {tab === 'services' && (
            <>
              <div className="adm-head adm-head--services">
                <span>Xizmat nomi</span>
                <span>Narx</span>
                <span>Amal</span>
              </div>

              <div className="admin__list">
                {data.services.length === 0 && (
                  <p className="adm-empty">Xizmat qo'shilmagan.</p>
                )}

                {data.services.map((item) => (
                  <div className="adm-row adm-row--services" key={item.id}>
                    <AdmField caption="Xizmat nomi">
                      <input
                        className="adm-input"
                        value={item.name}
                        onChange={(event) => updateService(item.id, { name: event.target.value })}
                        aria-label="Xizmat nomi"
                      />
                    </AdmField>
                    <AdmField caption="Narx (so'm)">
                      <label className="adm-price">
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          value={item.price}
                          onChange={(event) =>
                            updateService(item.id, {
                              price: Math.max(0, Number(event.target.value) || 0),
                            })
                          }
                          aria-label="Xizmat narxi"
                        />
                        <span>so'm</span>
                      </label>
                    </AdmField>
                    <button type="button" className="adm-del" onClick={() => removeService(item)}>
                      <Icon name="close" size={13} /> O'chirish
                    </button>
                  </div>
                ))}
              </div>

              <form className="admin__form admin__form--services" onSubmit={addService}>
                <div className="field">
                  <label htmlFor="svc-name">Xizmat nomi</label>
                  <input
                    id="svc-name"
                    value={serviceForm.name}
                    onChange={(event) =>
                      setServiceForm((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="Moy almashtirish"
                  />
                </div>
                <div className="field">
                  <label htmlFor="svc-price">Narx (so'm)</label>
                  <input
                    id="svc-price"
                    inputMode="numeric"
                    value={serviceForm.price}
                    onChange={(event) =>
                      setServiceForm((current) => ({ ...current, price: event.target.value }))
                    }
                    placeholder="100000"
                  />
                </div>
                <button className="btn btn--primary" type="submit">
                  <Icon name="check" size={16} /> Qo'shish
                </button>
              </form>
            </>
          )}

          {tab === 'promos' && (
            <>
              <div className="adm-head adm-head--promos">
                <span>Belgi</span>
                <span>Sarlavha</span>
                <span>Matn</span>
                <span>Holat</span>
                <span>Amal</span>
              </div>

              <div className="admin__list">
                {data.promos.length === 0 && (
                  <p className="adm-empty">Aksiya qo'shilmagan. Saytda aksiya bloki ko'rinmaydi.</p>
                )}

                {data.promos.map((item) => (
                  <div className="adm-row adm-row--promos" key={item.id}>
                    <AdmField caption="Belgi">
                      <input
                        className="adm-input adm-input--badge"
                        value={item.badge}
                        onChange={(event) => updatePromo(item.id, { badge: event.target.value })}
                        aria-label="Chegirma belgisi"
                        placeholder="−20%"
                      />
                    </AdmField>
                    <AdmField caption="Sarlavha">
                      <input
                        className="adm-input"
                        value={item.title}
                        onChange={(event) => updatePromo(item.id, { title: event.target.value })}
                        aria-label="Aksiya sarlavhasi"
                      />
                    </AdmField>
                    <AdmField caption="Matn">
                      <input
                        className="adm-input"
                        value={item.text}
                        onChange={(event) => updatePromo(item.id, { text: event.target.value })}
                        aria-label="Aksiya matni"
                      />
                    </AdmField>
                    <AdmField caption="Holat">
                      <button
                        type="button"
                        className={`adm-toggle ${item.active ? 'is-on' : ''}`}
                        onClick={() => updatePromo(item.id, { active: !item.active })}
                        aria-pressed={item.active}
                      >
                        <span className="adm-toggle__dot" />
                        {item.active ? 'Faol' : "O'chirilgan"}
                      </button>
                    </AdmField>
                    <button type="button" className="adm-del" onClick={() => removePromo(item)}>
                      <Icon name="close" size={13} /> O'chirish
                    </button>
                  </div>
                ))}
              </div>

              <form className="admin__form admin__form--promos" onSubmit={addPromo}>
                <div className="field">
                  <label htmlFor="promo-badge">Belgi</label>
                  <input
                    id="promo-badge"
                    value={promoForm.badge}
                    onChange={(event) =>
                      setPromoForm((current) => ({ ...current, badge: event.target.value }))
                    }
                    placeholder="−20%"
                  />
                </div>
                <div className="field">
                  <label htmlFor="promo-title">Sarlavha</label>
                  <input
                    id="promo-title"
                    value={promoForm.title}
                    onChange={(event) =>
                      setPromoForm((current) => ({ ...current, title: event.target.value }))
                    }
                    placeholder="Yozgi aksiya! Moy filtriga −20%"
                  />
                </div>
                <div className="field">
                  <label htmlFor="promo-text">Matn</label>
                  <input
                    id="promo-text"
                    value={promoForm.text}
                    onChange={(event) =>
                      setPromoForm((current) => ({ ...current, text: event.target.value }))
                    }
                    placeholder="Aksiya shartlari haqida qisqa matn"
                  />
                </div>
                <button className="btn btn--primary" type="submit">
                  <Icon name="check" size={16} /> Qo'shish
                </button>
              </form>
            </>
          )}

          {tab === 'gallery' && (
            <>
              <div className="adm-head adm-head--gallery">
                <span>Rasmlar ({data.gallery.length})</span>
              </div>

              <div className="admin__list">
                {data.gallery.length === 0 && (
                  <p className="adm-empty">Hozircha rasm yo'q. Quyida yuklang.</p>
                )}

                <div className="adm-gallery">
                  {data.gallery.map((src, index) => (
                    <div className="adm-gallery__item" key={index}>
                      <img src={src} alt="" />
                      <FilePick
                        className="adm-gallery__pick"
                        hint="Almashtirish"
                        onPick={(file) => replaceGalleryImage(index, file)}
                      >
                        <span className="adm-gallery__pickface" />
                      </FilePick>
                      <button
                        type="button"
                        className="adm-gallery__del"
                        onClick={() => removeGalleryImage(index)}
                        aria-label="O'chirish"
                      >
                        <Icon name="close" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <form className="admin__form admin__form--gallery" onSubmit={(event) => event.preventDefault()}>
                <div className="field">
                  <label htmlFor="gallery-files">Rasmlar (bir nechta tanlash mumkin)</label>
                  <input
                    id="gallery-files"
                    type="file"
                    accept="image/*"
                    multiple
                    className="adm-file"
                    onChange={(event) => {
                      addGalleryImages(event.target.files);
                      event.target.value = '';
                    }}
                  />
                </div>
                <p className="adm-hint">
                  Yog' rasmlari, mashina rasmlari va boshqa rasmlarni xohlagancha yuklang —
                  telefonda bir vaqtda bir nechta rasm tanlash ham mumkin. Har bir rasm serverga
                  saqlanadi va saytda bosib kattalashtirib ko'rish mumkin. Mavjud rasmni
                  almashtirish uchun uning ustiga bosing.
                </p>
              </form>
            </>
          )}

          {tab === 'buyers' && (
            <>
              <div className="adm-logs">
                <div className="adm-log">
                  <div className="adm-log__head">
                    <h3>
                      <Icon name="users" size={16} /> Saytga kirganlar
                    </h3>
                    <b>{visits.length}</b>
                  </div>
                  {logLoading ? (
                    <p className="adm-empty">Yuklanmoqda…</p>
                  ) : visits.length === 0 ? (
                    <p className="adm-empty">Hozircha ma'lumot yo'q.</p>
                  ) : (
                    <ul className="adm-log__list">
                      {visits.slice(0, 80).map((item) => (
                        <li key={item.id}>
                          <span className="adm-log__when">{formatAt(item.at)}</span>
                          <span className="adm-log__name">{item.device || 'Qurilma'}</span>
                          <span className="adm-log__meta">
                            Sahifa: {item.path || '#/'} · {item.lang || '—'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="adm-log">
                  <div className="adm-log__head">
                    <h3>
                      <Icon name="cart" size={16} /> Sotib olganlar
                    </h3>
                    <b>{orders.length}</b>
                  </div>
                  {logLoading ? (
                    <p className="adm-empty">Yuklanmoqda…</p>
                  ) : orders.length === 0 ? (
                    <p className="adm-empty">Hozircha buyurtma yo'q.</p>
                  ) : (
                    <ul className="adm-log__list">
                      {orders.map((item) => (
                        <li key={item.id}>
                          <span className="adm-log__when">{formatAt(item.at)}</span>
                          <span className="adm-log__name">{item.name}</span>
                          {item.phone && (
                            <a
                              className="adm-log__phone"
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            >
                              {item.phone}
                            </a>
                          )}
                          <span className="adm-log__meta">
                            {item.items.map((line) => `${line.name} ×${line.qty}`).join(' · ') ||
                              'Mahsulot tanlanmagan'}
                          </span>
                          <strong className="adm-log__sum">{formatPrice(item.total || 0)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="adm-log">
                  <div className="adm-log__head">
                    <h3>
                      <Icon name="calendar" size={16} /> Onlayn yozilganlar
                    </h3>
                    <b>{bookings.length}</b>
                  </div>
                  {logLoading ? (
                    <p className="adm-empty">Yuklanmoqda…</p>
                  ) : bookings.length === 0 ? (
                    <p className="adm-empty">Hozircha onlayn yozilish yo'q.</p>
                  ) : (
                    <ul className="adm-log__list">
                      {bookings.map((item) => (
                        <li key={item.id}>
                          <span className="adm-log__when">{formatAt(item.at)}</span>
                          <span className="adm-log__name">{item.name}</span>
                          {item.phone && (
                            <a
                              className="adm-log__phone"
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            >
                              {item.phone}
                            </a>
                          )}
                          <span className="adm-log__meta">Borish vaqti: {item.visit || '—'}</span>
                          {item.items.length > 0 && (
                            <span className="adm-log__meta">
                              {item.items.map((line) => `${line.name} ×${line.qty}`).join(' · ')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="adm-log__bar">
                <span>
                  {logStamp ? `Oxirgi yangilanish: ${logStamp}` : "Ma'lumot yuklanmoqda…"}
                </span>
                <button
                  type="button"
                  className="adm-reset"
                  onClick={loadLogs}
                  disabled={logLoading}
                >
                  {logLoading ? 'Yuklanmoqda…' : 'Yangilash'}
                </button>
              </div>
            </>
          )}

          {uploading > 0 && (
            <p className="adm-hint adm-hint--busy">
              <Icon name="info" size={13} /> Rasm yuklanmoqda… ({uploading}) — sahifani yopmang.
            </p>
          )}

          {error && <p className="adm-error">{error}</p>}
        </section>

        <div className="admin__foot">
          <span>
            <Icon name="info" size={14} /> Rasmni almashtirish uchun rasmning ustiga bosing —
            telefondan suratga oling yoki galereyadan tanlang. Rasmlar serverda saqlanadi, soni
            cheklanmagan va saytda bosib kattalashtirib ko'rish mumkin.
          </span>
          <button type="button" className="adm-reset" onClick={reset}>
            Boshlang'ich holatga qaytarish
          </button>
        </div>
      </div>
    </div>
  );
}
