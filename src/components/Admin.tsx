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
  type VisitorSummary,
} from '../records';
import {
  deleteVehicle,
  emptyVehicle,
  fetchVehicles,
  saveVehicle,
  type FilterChange,
  type VehicleCard,
} from '../vehicles';
import {
  fetchSales,
  fetchTelegramStatus,
  linkTelegram,
  removeSale,
  testTelegram,
  type Sale,
  type SalesSummary,
  type TelegramStatus,
  type WorkerTotal,
} from '../sales';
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
import {
  fetchReminders,
  sendReminders,
  type ReminderRow,
} from '../reminders';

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

type Tab =
  | CatalogKind
  | 'cars'
  | 'services'
  | 'promos'
  | 'kassa'
  | 'vehicles'
  | 'buyers'
  | 'gallery';

const TABS: {
  id: Tab;
  label: string;
  icon:
    | 'droplet'
    | 'filter'
    | 'flask'
    | 'car'
    | 'wrench'
    | 'gift'
    | 'cart'
    | 'shield'
    | 'users'
    | 'info';
}[] = [
  { id: 'oil', label: 'Moylar', icon: 'droplet' },
  { id: 'filter', label: 'Filtrlar', icon: 'filter' },
  { id: 'antifreeze', label: 'Antifriz', icon: 'flask' },
  { id: 'cars', label: 'Mashinalar', icon: 'car' },
  { id: 'services', label: 'Xizmatlar', icon: 'wrench' },
  { id: 'promos', label: 'Aksiyalar', icon: 'gift' },
  { id: 'kassa', label: 'Kassa', icon: 'cart' },
  { id: 'vehicles', label: 'Mijozlar', icon: 'shield' },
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
const EMPTY_VEHICLE_FORM = { name: '', phone: '', plate: '', car: '' };
const MAX_VEHICLE_PHOTOS = 5;
const MAX_VEHICLE_FILTERS = 12;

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

/**
 * Fayl tanlash maydonini tozalaydi — lekin darhol emas. Ba'zi telefon
 * brauzerlari maydon darhol tozalansa tanlangan faylni o'qib bo'lmaydigan
 * qilib qo'yadi, shuning uchun biroz kutib tozalaymiz.
 */
function resetPicker(input: HTMLInputElement): void {
  window.setTimeout(() => {
    input.value = '';
  }, 1500);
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
          resetPicker(event.target);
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
  const [visitors, setVisitors] = useState<VisitorSummary[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [logLoading, setLogLoading] = useState(false);
  const [logStamp, setLogStamp] = useState('');
  const [openVisit, setOpenVisit] = useState<number | null>(null);

  const [vehicles, setVehicles] = useState<VehicleCard[]>([]);
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [vehicleDraft, setVehicleDraft] = useState<VehicleCard | null>(null);
  const [vehicleBaseline, setVehicleBaseline] = useState<string[]>([]);
  const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE_FORM);
  const [vehicleSearch, setVehicleSearch] = useState('');
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [vehicleNote, setVehicleNote] = useState('');

  const [sales, setSales] = useState<Sale[]>([]);
  const [salesWorkers, setSalesWorkers] = useState<WorkerTotal[]>([]);
  const [salesTotals, setSalesTotals] = useState<SalesSummary | null>(null);
  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  const [reminderSms, setReminderSms] = useState(true);
  const [reminderNote, setReminderNote] = useState('');
  const [reminderBusy, setReminderBusy] = useState(false);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesStamp, setSalesStamp] = useState('');
  const [tgStatus, setTgStatus] = useState<TelegramStatus | null>(null);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgMessage, setTgMessage] = useState('');

  const loadLogs = useCallback(() => {
    setLogLoading(true);
    void fetchRecords().then(({ visits: visitRows, visitors: visitorRows, customers: customerRows }) => {
      setVisits(visitRows);
      setVisitors(visitorRows);
      setCustomers(customerRows);
      setLogLoading(false);
      setLogStamp(
        new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
      );
    });
  }, []);

  const loadVehicles = useCallback(() => {
    setVehicleLoading(true);
    void fetchVehicles().then((rows) => {
      setVehicles(rows);
      setVehicleLoading(false);
    });
  }, []);

  const loadReminders = useCallback(() => {
    setReminderBusy(true);
    void fetchReminders()
      .then((result) => {
        setReminders(result.reminders);
        setReminderSms(result.smsConfigured);
        setReminderNote(
          result.sent > 0
            ? `${result.sent} ta mijozga SMS eslatma yuborildi.`
            : result.failed > 0
              ? `SMS yuborilmadi: ${result.errors[0] ?? 'xato'}`
              : '',
        );
      })
      .catch((err: unknown) =>
        setReminderNote(err instanceof Error ? err.message : 'Eslatmalar yuklanmadi.'),
      )
      .finally(() => setReminderBusy(false));
  }, []);

  const sendReminderNow = () => {
    setReminderBusy(true);
    setReminderNote('');
    void sendReminders()
      .then((result) => {
        setReminders(result.reminders);
        setReminderSms(result.smsConfigured);
        setReminderNote(
          result.sent > 0
            ? `${result.sent} ta mijozga SMS yuborildi.`
            : result.failed > 0
              ? `SMS yuborilmadi: ${result.errors[0] ?? 'xato'}`
              : "Yuboriladigan eslatma yo'q (telefon yoki keyingi sana kiritilmagan).",
        );
      })
      .catch((err: unknown) =>
        setReminderNote(err instanceof Error ? err.message : 'SMS yuborilmadi.'),
      )
      .finally(() => setReminderBusy(false));
  };

  useEffect(() => {
    if (!signedIn) return undefined;
    loadLogs();
    /* Yangi so'rovlar o'zi kelib turishi uchun har 15 soniyada yangilanadi. */
    const id = window.setInterval(loadLogs, 15_000);
    return () => window.clearInterval(id);
  }, [signedIn, loadLogs]);

  useEffect(() => {
    if (signedIn) loadVehicles();
  }, [signedIn, loadVehicles]);

  /* «Mijozlar» tabi ochilganda muddatli mijozlar va eslatma holati yuklanadi. */
  useEffect(() => {
    if (signedIn && tab === 'vehicles') loadReminders();
  }, [signedIn, tab, loadReminders]);

  const loadSales = useCallback(() => {
    setSalesLoading(true);
    void Promise.all([fetchSales(), fetchTelegramStatus()]).then(([payload, telegram]) => {
      setSales(payload.sales);
      setSalesWorkers(payload.workers);
      setSalesTotals(payload.totals);
      setTgStatus(telegram);
      setSalesLoading(false);
      setSalesStamp(
        new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
      );
    });
  }, []);

  useEffect(() => {
    if (signedIn) loadSales();
  }, [signedIn, loadSales]);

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
      let reason = '';
      for (const file of list) {
        try {
          const image = await uploadImage(file);
          onChange((current) => ({ ...current, gallery: [...current.gallery, image] }));
        } catch (err: unknown) {
          failed += 1;
          if (!reason && err instanceof Error) reason = err.message;
        }
      }
      if (failed > 0) {
        setError(
          `${failed} ta rasmni yuklab bo'lmadi${reason ? `: ${reason}` : ''}`,
        );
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

  /* Tez ketma-ket bosilganda ham indekslar siljib ketmasligi uchun rasm manzili bo'yicha o'chiriladi. */
  const removeGalleryImage = (index: number) => {
    const src = data.gallery[index];
    if (!src) return;
    void deleteImage(src);
    onChange((current) => ({
      ...current,
      gallery: current.gallery.filter((item) => item !== src),
    }));
  };

  /* ---------- Mijoz kartalari ---------- */
  const openVehicle = (row: VehicleCard) => {
    setVehicleDraft(JSON.parse(JSON.stringify(row)) as VehicleCard);
    setVehicleBaseline([...row.photos]);
    setVehicleNote('');
    setError('');
  };

  /** Saqlanmagan yangi rasmlarni serverdan tozalab, kartani yopadi. */
  const closeVehicle = () => {
    if (vehicleDraft) {
      for (const photo of vehicleDraft.photos) {
        if (!vehicleBaseline.includes(photo)) void deleteImage(photo);
      }
    }
    setVehicleDraft(null);
    setVehicleBaseline([]);
    setVehicleNote('');
  };

  const patchVehicle = (patch: Partial<VehicleCard>) => {
    setVehicleNote('');
    setVehicleDraft((current) => (current ? { ...current, ...patch } : current));
  };

  /** Avval mijoz ismi, raqam va mashina nomi kiritiladi — karta darhol yaratiladi. */
  const addVehicle = (event: FormEvent) => {
    event.preventDefault();
    const name = vehicleForm.name.trim();
    const plate = vehicleForm.plate.trim().toUpperCase();
    const car = vehicleForm.car.trim();
    if (name.length < 2) {
      setError('Mijoz ismini kiriting.');
      return;
    }
    if (plate.length < 2) {
      setError('Mashina raqamini kiriting.');
      return;
    }
    if (car.length < 2) {
      setError('Mashina nomini kiriting.');
      return;
    }
    setError('');
    void (async () => {
      try {
        const saved = await saveVehicle({
          ...emptyVehicle(),
          name,
          phone: vehicleForm.phone.trim(),
          plate,
          car,
        });
        setVehicles((current) => [saved, ...current.filter((row) => row.id !== saved.id)]);
        setVehicleForm(EMPTY_VEHICLE_FORM);
        openVehicle(saved);
        setVehicleNote("Mijoz qo'shildi");
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Mijozni qo'shib bo'lmadi.");
      }
    })();
  };

  const saveVehicleDraft = () => {
    const draft = vehicleDraft;
    if (!draft) return;
    if (!draft.name.trim() || !draft.plate.trim() || !draft.car.trim()) {
      setError("Mijoz ismi, mashina raqami va mashina nomi to'ldirilishi shart.");
      return;
    }
    setVehicleSaving(true);
    setError('');
    void (async () => {
      try {
        const saved = await saveVehicle(draft);
        for (const photo of vehicleBaseline) {
          if (!saved.photos.includes(photo)) void deleteImage(photo);
        }
        setVehicles((current) => [saved, ...current.filter((row) => row.id !== saved.id)]);
        setVehicleDraft(saved);
        setVehicleBaseline([...saved.photos]);
        setVehicleNote('Saqlandi ✓');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Saqlab bo'lmadi.");
      } finally {
        setVehicleSaving(false);
      }
    })();
  };

  const removeVehicle = (row: VehicleCard) => {
    if (!window.confirm(`${row.plate} — ${row.name} kartasi o'chirilsinmi?`)) return;
    void (async () => {
      try {
        await deleteVehicle(row.id);
        setVehicles((current) => current.filter((item) => item.id !== row.id));
        if (vehicleDraft?.id === row.id) {
          setVehicleDraft(null);
          setVehicleBaseline([]);
          setVehicleNote('');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "O'chirib bo'lmadi.");
      }
    })();
  };

  /** 4–5 tagacha rasm: telefonda bir vaqtda bir nechta tanlash mumkin. */
  const addVehiclePhotos = (files: FileList | null) => {
    if (!files || files.length === 0 || !vehicleDraft) return;
    const draftId = vehicleDraft.id;
    const free = MAX_VEHICLE_PHOTOS - vehicleDraft.photos.length;
    if (free <= 0) {
      setError(`Bitta kartaga ko'pi bilan ${MAX_VEHICLE_PHOTOS} ta rasm qo'shiladi.`);
      return;
    }
    const list = Array.from(files).slice(0, free);
    setUploading((count) => count + 1);
    void (async () => {
      setError('');
      let failed = 0;
      for (const file of list) {
        try {
          const image = await uploadImage(file);
          setVehicleDraft((current) =>
            current && current.id === draftId
              ? {
                  ...current,
                  photos: [...current.photos, image].slice(0, MAX_VEHICLE_PHOTOS),
                }
              : current,
          );
        } catch {
          failed += 1;
        }
      }
      if (failed > 0) {
        setError(`${failed} ta rasmni yuklab bo'lmadi. Qayta urinib ko'ring.`);
      }
    })().finally(() => setUploading((count) => Math.max(0, count - 1)));
  };

  /* Eski rasmlar faqat «Saqlash» bosilganda o'chiriladi — bekor qilinsa karta buzilmaydi. */
  const replaceVehiclePhoto = (index: number, file: File) => {
    pickImage(file, (image) => {
      setVehicleDraft((current) =>
        current
          ? { ...current, photos: current.photos.map((src, i) => (i === index ? image : src)) }
          : current,
      );
    });
  };

  const removeVehiclePhoto = (index: number) => {
    setVehicleDraft((current) =>
      current ? { ...current, photos: current.photos.filter((_, i) => i !== index) } : current,
    );
  };

  const patchFilter = (index: number, patch: Partial<FilterChange>) =>
    setVehicleDraft((current) =>
      current
        ? {
            ...current,
            filters: current.filters.map((row, i) => (i === index ? { ...row, ...patch } : row)),
          }
        : current,
    );

  const addFilterRow = () =>
    setVehicleDraft((current) =>
      current && current.filters.length < MAX_VEHICLE_FILTERS
        ? { ...current, filters: [...current.filters, { name: '', at: '', next: '' }] }
        : current,
    );

  const removeFilterRow = (index: number) =>
    setVehicleDraft((current) =>
      current ? { ...current, filters: current.filters.filter((_, i) => i !== index) } : current,
    );

  /** Keyingi almashtirish sanasigacha qolgan kunlar. */
  const daysLeft = (value: string): number | null => {
    if (!value) return null;
    const target = new Date(`${value}T00:00:00`).getTime();
    if (Number.isNaN(target)) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today.getTime()) / 86_400_000);
  };

  const dueBadge = (days: number | null) => {
    if (days === null) return null;
    const tone = days < 0 ? 'is-late' : days <= 14 ? 'is-soon' : 'is-ok';
    const label =
      days < 0
        ? `Muddat ${Math.abs(days)} kun oldin o'tdi`
        : days === 0
          ? 'Bugun almashtirish kerak'
          : `${days} kun qoldi`;
    return <span className={`adm-veh__badge ${tone}`}>{label}</span>;
  };

  const shownVehicles = (() => {
    const query = vehicleSearch.trim().toLowerCase();
    if (!query) return vehicles;
    return vehicles.filter((row) =>
      `${row.plate} ${row.car} ${row.name} ${row.phone}`.toLowerCase().includes(query),
    );
  })();

  /* ---------- Kassa savdolari va Telegram ---------- */
  const connectTelegram = () => {
    setTgBusy(true);
    setTgMessage('');
    void linkTelegram()
      .then(({ label }) => {
        setTgMessage(label ? `Ulandi: ${label}` : 'Bot ulandi.');
        return fetchTelegramStatus().then(setTgStatus);
      })
      .catch((err: unknown) =>
        setTgMessage(err instanceof Error ? err.message : "Botni ulab bo'lmadi."),
      )
      .finally(() => setTgBusy(false));
  };

  const sendTelegramTest = () => {
    setTgBusy(true);
    setTgMessage('');
    void testTelegram()
      .then(() => setTgMessage('Test xabar yuborildi — Telegramni tekshiring.'))
      .catch((err: unknown) =>
        setTgMessage(err instanceof Error ? err.message : 'Xabar yuborilmadi.'),
      )
      .finally(() => setTgBusy(false));
  };

  const removeSaleRow = (sale: Sale) => {
    if (!window.confirm(`Chek o'chirilsinmi? ${formatPrice(sale.total)} — ${sale.worker}`)) return;
    void removeSale(sale.id)
      .then(() => loadSales())
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Chekni o'chirib bo'lmadi."),
      );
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
            <a className="login__back login__back--kassa" href="#/kassa">
              <Icon name="cart" size={14} /> Ishchilar uchun kassa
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
            <a className="adm-kassa-link" href="#/kassa">
              <Icon name="cart" size={14} /> Kassa
            </a>
            <button type="button" className="adm-logout" onClick={handleLogout}>
              <Icon name="close" size={13} /> Chiqish
            </button>
            <a className="btn btn--primary admin__back" href="#/">
              <Icon name="home" size={16} /> Saytga qaytish
            </a>
          </div>
        </div>

        <section className="adm-requests">
          <div className="adm-log__head">
            <h3>
              <Icon name="users" size={16} /> Saytga kirganlar so'rovi
            </h3>
            <b>{visits.length}</b>
            <button
              type="button"
              className="adm-reset adm-requests__refresh"
              onClick={loadLogs}
              disabled={logLoading}
            >
              {logLoading ? 'Yuklanmoqda…' : 'Yangilash'}
            </button>
          </div>
          {visits.length === 0 ? (
            <p className="adm-empty">
              Hozircha saytga kirganlar yo'q. Mijoz saytga kirsa, so'rovi shu yerda chiqadi.
            </p>
          ) : (
            <ul className="adm-log__list adm-requests__list">
              {visits.slice(0, 12).map((item) => {
                const open = openVisit === item.id;
                return (
                  <li key={item.id} className={open ? 'is-open' : ''}>
                    <button
                      type="button"
                      className="adm-requests__row"
                      onClick={() => setOpenVisit(open ? null : item.id)}
                    >
                      <span className="adm-log__when">{formatAt(item.at)}</span>
                      <span className="adm-log__name">
                        {item.name || item.phone || item.plate || 'Ism yozilmagan'}
                      </span>
                      <span className="adm-log__meta">
                        {[item.plate, item.car].filter(Boolean).join(' · ') ||
                          'Mashina yozilmagan'}
                      </span>
                      <span className="adm-requests__more-btn">{open ? 'Yopish' : 'Batafsil'}</span>
                    </button>
                    {open && (
                      <div className="adm-requests__details">
                        <span>Ism: {item.name || 'yozilmagan'}</span>
                        <span>
                          Telefon:{' '}
                          {item.phone ? (
                            <a
                              className="adm-log__phone"
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            >
                              {item.phone}
                            </a>
                          ) : (
                            'yozilmagan'
                          )}
                        </span>
                        <span>Mashina: {[item.car, item.plate].filter(Boolean).join(' · ') || 'yozilmagan'}</span>
                        <span>
                          Qurilma: {item.device || 'Qurilma'} · Sahifa: {item.path || '#/'} ·{' '}
                          {item.lang || '—'}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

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
                item.id === 'kassa'
                  ? sales.length
                  : item.id === 'oil'
                  ? oils.length
                  : item.id === 'filter'
                    ? filters.length
                    : item.id === 'antifreeze'
                      ? antifreezes.length
                      : item.id === 'cars'
                      ? data.cars.length
                      : item.id === 'services'
                        ? data.services.length
                        : item.id === 'vehicles'
                          ? vehicles.length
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
                        <div className="adm-imgnote adm-imgnote--stack">
                          <span>
                            <Icon name="check" size={12} /> Saytga yuklandi
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="adm-file"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              resetPicker(event.target);
                              if (file) {
                                pickImage(file, (image) => updateProduct(item.id, { image }));
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="adm-imgclear"
                            onClick={() => updateProduct(item.id, { image: undefined })}
                          >
                            O'chirish
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            className="adm-input adm-input--image"
                            value={item.image ?? ''}
                            onChange={(event) =>
                              updateProduct(item.id, { image: event.target.value || undefined })
                            }
                            placeholder="/images/oil-shell.jpg"
                            aria-label="Rasm yo'li"
                          />
                          <input
                            type="file"
                            accept="image/*"
                            className="adm-file"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              resetPicker(event.target);
                              if (file) {
                                pickImage(file, (image) => updateProduct(item.id, { image }));
                              }
                            }}
                          />
                        </>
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
                      resetPicker(event.target);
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
                        <div className="adm-imgnote adm-imgnote--stack">
                          <span>
                            <Icon name="check" size={12} /> Saytga yuklandi
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="adm-file"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              resetPicker(event.target);
                              if (file) {
                                pickImage(file, (image) => updateCar(item.id, { image }));
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="adm-imgclear"
                            onClick={() => updateCar(item.id, { image: '/images/car-sedan.jpg' })}
                          >
                            O'chirish
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            className="adm-input"
                            value={item.image}
                            onChange={(event) => updateCar(item.id, { image: event.target.value })}
                            aria-label="Rasm yo'li"
                            placeholder="/images/car-sedan.jpg"
                          />
                          <input
                            type="file"
                            accept="image/*"
                            className="adm-file"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              resetPicker(event.target);
                              if (file) {
                                pickImage(file, (image) => updateCar(item.id, { image }));
                              }
                            }}
                          />
                        </>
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
                      resetPicker(event.target);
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
                      resetPicker(event.target);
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

          {tab === 'kassa' && (
            <>
              <div className="adm-sales">
                <div className="adm-sales__stats">
                  <div className="stat">
                    <span>Bugungi savdo</span>
                    <strong className="stat__price">
                      {formatPrice(salesTotals?.today.total ?? 0)}
                    </strong>
                    <em>{salesTotals?.today.count ?? 0} ta chek</em>
                  </div>
                  <div className="stat">
                    <span>Shu oy</span>
                    <strong className="stat__price">
                      {formatPrice(salesTotals?.month.total ?? 0)}
                    </strong>
                    <em>{salesTotals?.month.count ?? 0} ta chek</em>
                  </div>
                  <div className="stat">
                    <span>Jami savdo</span>
                    <strong className="stat__price">
                      {formatPrice(salesTotals?.all.total ?? 0)}
                    </strong>
                    <em>{salesTotals?.all.count ?? 0} ta chek</em>
                  </div>
                  <div className="adm-sales__workers">
                    {salesWorkers.length === 0 ? (
                      <span className="adm-worker">Bugun ishchilar bo'yicha sotuv yo'q.</span>
                    ) : (
                      salesWorkers.map((row) => (
                        <span className="adm-worker" key={row.worker}>
                          <b>{row.worker}</b> {formatPrice(row.total)}
                          <em>{row.count} chek</em>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="adm-tgcard">
                  <h4>
                    <Icon name="telegram" size={15} /> Telegram xabarnoma
                  </h4>
                  <p className={`adm-tgcard__state ${tgStatus?.chat ? 'is-ok' : ''}`}>
                    <Icon name="info" size={13} />
                    {tgStatus?.chat
                      ? `Ulangan: ${tgStatus.label || tgStatus.chat}`
                      : "Hozircha ulanmagan — sotuvlar Telegramga yuborilmaydi."}
                  </p>
                  {!tgStatus?.bot && (
                    <p className="adm-tgcard__warn">
                      Bot tokeni yo'q. Sites → Secrets bo'limiga <code>TELEGRAM_BOT_TOKEN</code>{' '}
                      qo'shing, keyin «Botni ulash»ni bosing.
                    </p>
                  )}
                  <div className="adm-tgcard__actions">
                    <button
                      type="button"
                      className="adm-reset"
                      onClick={connectTelegram}
                      disabled={tgBusy}
                    >
                      {tgBusy ? 'Tekshirilmoqda…' : 'Botni ulash / tekshirish'}
                    </button>
                    <button
                      type="button"
                      className="adm-reset"
                      onClick={sendTelegramTest}
                      disabled={tgBusy || !tgStatus?.chat}
                    >
                      Test xabar yuborish
                    </button>
                  </div>
                  <p className="adm-hint adm-hint--plain">
                    Telegramda botni ochib <b>/start</b> yozing, so'ng «Botni ulash» tugmasini
                    bosing — xabarlar shu chatga keladi. Har bir sotuvdan keyin chek avtomatik
                    yuboriladi.
                  </p>
                  {tgMessage && <p className="adm-tgcard__msg">{tgMessage}</p>}
                </div>
              </div>

              <div className="adm-head adm-head--sales">
                <span>Vaqt</span>
                <span>Ishchi</span>
                <span>Mahsulotlar</span>
                <span>To'lov</span>
                <span>Summa</span>
                <span>Amal</span>
              </div>

              <div className="admin__list">
                {salesLoading ? (
                  <p className="adm-empty">Yuklanmoqda…</p>
                ) : sales.length === 0 ? (
                  <p className="adm-empty">
                    Hozircha sotuv yo'q. Sotuvlar kassadan (#/kassa) tushadi.
                  </p>
                ) : (
                  sales.map((sale) => (
                    <div className="adm-row adm-row--sales" key={sale.id}>
                      <span className="adm-sale__at">{formatAt(sale.at)}</span>
                      <span className="adm-sale__worker">{sale.worker}</span>
                      <span className="adm-sale__items">
                        {sale.items.map((line) => `${line.name} ×${line.qty}`).join(' · ')}
                        {sale.note ? ` — ${sale.note}` : ''}
                      </span>
                      <span className="adm-sale__pay">
                        {sale.payment === 'card' ? 'Karta' : 'Naqd'}
                      </span>
                      <strong className="adm-sale__sum">{formatPrice(sale.total)}</strong>
                      <button
                        type="button"
                        className="adm-del"
                        onClick={() => removeSaleRow(sale)}
                      >
                        <Icon name="close" size={13} /> O'chirish
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="adm-log__bar">
                <span>
                  {salesStamp ? `Oxirgi yangilanish: ${salesStamp}` : "Ma'lumot yuklanmoqda…"}
                </span>
                <button
                  type="button"
                  className="adm-reset"
                  onClick={loadSales}
                  disabled={salesLoading}
                >
                  {salesLoading ? 'Yuklanmoqda…' : 'Yangilash'}
                </button>
              </div>
            </>
          )}

          {tab === 'vehicles' && (
            <>
              <div className="adm-remind">
                <div className="adm-remind__head">
                  <div className="adm-remind__intro">
                    <strong>Moy almashtirish eslatmasi</strong>
                    <span>
                      {reminders.length > 0
                        ? `${reminders.length} mijozning muddati yaqin (7 kun ichida)`
                        : "Hozircha muddati yaqin mijoz yo'q"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={sendReminderNow}
                    disabled={reminderBusy || !reminderSms || reminders.length === 0}
                  >
                    {reminderBusy ? 'Yuborilmoqda…' : 'SMS yuborish'}
                  </button>
                </div>

                {!reminderSms && (
                  <p className="adm-remind__note">
                    SMS yuborish uchun provayder sozlanmagan: Sites → Secrets bo'limida{' '}
                    <b>ESKIZ_EMAIL</b> va <b>ESKIZ_PASSWORD</b> ni kiriting. Ro'yxat baribir
                    ko'rinadi, shunda qaysi mijozga qo'ng'iroq qilish kerakligini bilasiz.
                  </p>
                )}
                {reminderNote && <p className="adm-remind__note">{reminderNote}</p>}

                {reminders.length > 0 && (
                  <ul className="adm-remind__list">
                    {reminders.map((row) => (
                      <li key={row.id}>
                        <span className="adm-remind__who">
                          <b>{row.name || 'Mijoz'}</b>
                          <em>{[row.car, row.plate].filter(Boolean).join(' · ')}</em>
                        </span>
                        <span className="adm-remind__phone">
                          {row.phone || "telefon yo'q"}
                        </span>
                        <span
                          className={`adm-remind__when ${row.daysLeft <= 0 ? 'is-over' : ''}`}
                        >
                          {row.daysLeft <= 0 ? "muddat o'tgan" : `${row.daysLeft} kun`}
                          <em>{row.oilNext}</em>
                        </span>
                        {row.recentlySent && (
                          <span className="adm-remind__sent">yuborilgan</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form className="adm-vehform" onSubmit={addVehicle}>
                <div className="field">
                  <label htmlFor="veh-name">Mijoz ismi</label>
                  <input
                    id="veh-name"
                    value={vehicleForm.name}
                    onChange={(event) =>
                      setVehicleForm((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="Ali Valiyev"
                  />
                </div>
                <div className="field">
                  <label htmlFor="veh-phone">Telefon</label>
                  <input
                    id="veh-phone"
                    inputMode="tel"
                    value={vehicleForm.phone}
                    onChange={(event) =>
                      setVehicleForm((current) => ({ ...current, phone: event.target.value }))
                    }
                    placeholder="+998 90 000 00 00"
                  />
                </div>
                <div className="field">
                  <label htmlFor="veh-plate">Mashina raqami</label>
                  <input
                    id="veh-plate"
                    value={vehicleForm.plate}
                    onChange={(event) =>
                      setVehicleForm((current) => ({ ...current, plate: event.target.value }))
                    }
                    placeholder="01 A 123 BC"
                  />
                </div>
                <div className="field">
                  <label htmlFor="veh-car">Mashina nomi</label>
                  <input
                    id="veh-car"
                    value={vehicleForm.car}
                    onChange={(event) =>
                      setVehicleForm((current) => ({ ...current, car: event.target.value }))
                    }
                    placeholder="Chevrolet Cobalt"
                  />
                </div>
                <button className="btn btn--primary" type="submit">
                  <Icon name="check" size={16} /> Kiritish
                </button>
              </form>

              <p className="adm-hint adm-hint--plain">
                Avval mijoz ismi, mashina raqami va mashina nomini kiriting — «Kiritish»
                bosilganda mijoz kartasi yaratiladi. Keyin moy, antifriz va filtr sanalarini yozib,
                4–5 ta rasm qo'shib, «Saqlash» bilan saqlaysiz.
              </p>

              <div className="adm-vehlistbar">
                <label className="adm-vehsearch">
                  <Icon name="search" size={14} />
                  <input
                    value={vehicleSearch}
                    onChange={(event) => setVehicleSearch(event.target.value)}
                    placeholder="Raqam, mashina yoki ism bo'yicha qidirish"
                    aria-label="Mijoz qidirish"
                  />
                </label>
                <span>{shownVehicles.length} ta mijoz</span>
              </div>

              {vehicleLoading ? (
                <p className="adm-empty">Yuklanmoqda…</p>
              ) : shownVehicles.length === 0 ? (
                <p className="adm-empty">
                  Hozircha mijoz kartasi yo'q. Yuqoridagi forma orqali birinchisini kiriting.
                </p>
              ) : (
                <div className="adm-vehlist">
                  {shownVehicles.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      className={`adm-vehcard ${vehicleDraft?.id === row.id ? 'is-active' : ''}`}
                      onClick={() => openVehicle(row)}
                    >
                      <span className="adm-vehcard__top">
                        <b className="adm-vehcard__plate">{row.plate}</b>
                        <span className="adm-vehcard__photos">
                          {row.photos.length}/{MAX_VEHICLE_PHOTOS} rasm
                        </span>
                      </span>
                      <span className="adm-vehcard__car">{row.car}</span>
                      <span className="adm-vehcard__name">
                        {row.name}
                        {row.phone ? ` · ${row.phone}` : ''}
                      </span>
                      <span className="adm-vehcard__meta">
                        Moy: {row.oilAt || '—'}
                        {row.oilNext ? ` → ${row.oilNext}` : ''}
                      </span>
                      <span className="adm-vehcard__meta">
                        Antifriz: {row.antifreezeAt || '—'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {vehicleDraft && (
                <section className="adm-veh" key={vehicleDraft.id}>
                  <header className="adm-veh__head">
                    <div className="adm-veh__title">
                      <strong>{vehicleDraft.plate || 'Yangi karta'}</strong>
                      <span>
                        {vehicleDraft.car || 'Mashina nomi'} · {vehicleDraft.name || 'Mijoz'}
                      </span>
                    </div>
                    <div className="adm-veh__actions">
                      {vehicleNote && <span className="adm-veh__saved">{vehicleNote}</span>}
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={saveVehicleDraft}
                        disabled={vehicleSaving}
                      >
                        <Icon name="check" size={16} />
                        {vehicleSaving ? 'Saqlanmoqda…' : 'Saqlash'}
                      </button>
                      <button
                        type="button"
                        className="adm-del"
                        onClick={() => removeVehicle(vehicleDraft)}
                      >
                        <Icon name="close" size={13} /> O'chirish
                      </button>
                      <button type="button" className="adm-reset" onClick={closeVehicle}>
                        Yopish
                      </button>
                    </div>
                  </header>

                  <div className="adm-veh__block">
                    <h4>Mijoz va mashina</h4>
                    <div className="adm-veh__grid adm-veh__grid--4">
                      <label className="adm-vfield">
                        <span>Mijoz ismi</span>
                        <input
                          className="adm-input"
                          value={vehicleDraft.name}
                          onChange={(event) => patchVehicle({ name: event.target.value })}
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Telefon</span>
                        <input
                          className="adm-input"
                          inputMode="tel"
                          value={vehicleDraft.phone}
                          onChange={(event) => patchVehicle({ phone: event.target.value })}
                          placeholder="+998 90 000 00 00"
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Mashina raqami</span>
                        <input
                          className="adm-input"
                          value={vehicleDraft.plate}
                          onChange={(event) => patchVehicle({ plate: event.target.value })}
                          placeholder="01 A 123 BC"
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Mashina nomi</span>
                        <input
                          className="adm-input"
                          value={vehicleDraft.car}
                          onChange={(event) => patchVehicle({ car: event.target.value })}
                          placeholder="Chevrolet Cobalt"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="adm-veh__block">
                    <h4>
                      Moy almashtirish {dueBadge(daysLeft(vehicleDraft.oilNext))}
                    </h4>
                    <div className="adm-veh__grid adm-veh__grid--3">
                      <label className="adm-vfield">
                        <span>Oxirgi marta almashtirilgan</span>
                        <input
                          type="date"
                          className="adm-input"
                          value={vehicleDraft.oilAt}
                          onChange={(event) => patchVehicle({ oilAt: event.target.value })}
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Bosib o'tgan masofa (km)</span>
                        <input
                          className="adm-input"
                          inputMode="numeric"
                          value={vehicleDraft.oilKm}
                          onChange={(event) => patchVehicle({ oilKm: event.target.value })}
                          placeholder="120000"
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Keyingi almashtirish sanasi</span>
                        <input
                          type="date"
                          className="adm-input"
                          value={vehicleDraft.oilNext}
                          onChange={(event) => patchVehicle({ oilNext: event.target.value })}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="adm-veh__block">
                    <h4>Antifriz {dueBadge(daysLeft(vehicleDraft.antifreezeNext))}</h4>
                    <div className="adm-veh__grid adm-veh__grid--2">
                      <label className="adm-vfield">
                        <span>Oxirgi marta almashtirilgan</span>
                        <input
                          type="date"
                          className="adm-input"
                          value={vehicleDraft.antifreezeAt}
                          onChange={(event) => patchVehicle({ antifreezeAt: event.target.value })}
                        />
                      </label>
                      <label className="adm-vfield">
                        <span>Keyingi almashtirish sanasi</span>
                        <input
                          type="date"
                          className="adm-input"
                          value={vehicleDraft.antifreezeNext}
                          onChange={(event) => patchVehicle({ antifreezeNext: event.target.value })}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="adm-veh__block">
                    <h4>
                      Filtrlar <b>{vehicleDraft.filters.length}</b>
                    </h4>
                    <div className="adm-vehfilters">
                      {vehicleDraft.filters.length === 0 && (
                        <p className="adm-hint adm-hint--plain">
                          Filtr qo'shilmagan. «Filtr qo'shish» orqali moy, havo va salon filtrlari
                          sanasini yozing.
                        </p>
                      )}
                      {vehicleDraft.filters.map((row, index) => (
                        <div className="adm-vehfilter" key={index}>
                          <label className="adm-vfield">
                            <span>Filtr nomi</span>
                            <input
                              className="adm-input"
                              value={row.name}
                              onChange={(event) => patchFilter(index, { name: event.target.value })}
                              placeholder="Moy filtri"
                            />
                          </label>
                          <label className="adm-vfield">
                            <span>Almashtirilgan</span>
                            <input
                              type="date"
                              className="adm-input"
                              value={row.at}
                              onChange={(event) => patchFilter(index, { at: event.target.value })}
                            />
                          </label>
                          <label className="adm-vfield">
                            <span>Keyingi</span>
                            <input
                              type="date"
                              className="adm-input"
                              value={row.next}
                              onChange={(event) => patchFilter(index, { next: event.target.value })}
                            />
                          </label>
                          <span className="adm-vehfilter__due">{dueBadge(daysLeft(row.next))}</span>
                          <button
                            type="button"
                            className="adm-vehfilter__del"
                            onClick={() => removeFilterRow(index)}
                            aria-label="Filtrni o'chirish"
                          >
                            <Icon name="close" size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="adm-reset adm-veh__add"
                      onClick={addFilterRow}
                      disabled={vehicleDraft.filters.length >= MAX_VEHICLE_FILTERS}
                    >
                      + Filtr qo'shish
                    </button>
                  </div>

                  <div className="adm-veh__block">
                    <h4>
                      Rasmlar{' '}
                      <b>
                        {vehicleDraft.photos.length} / {MAX_VEHICLE_PHOTOS}
                      </b>
                    </h4>
                    <p className="adm-hint adm-hint--plain">
                      Mashina, davlat raqami, moy va filtr rasmlarini telefonda suratga oling — 4–5
                      ta rasm. Rasm ustiga bosib almashtirish, × bilan o'chirish mumkin.
                    </p>
                    <div className="adm-vehphotos">
                      {vehicleDraft.photos.map((src, index) => (
                        <div className="adm-vehphoto" key={`${src}-${index}`}>
                          <img src={src} alt="" />
                          <FilePick
                            className="adm-vehphoto__pick"
                            hint="Almashtirish"
                            onPick={(file) => replaceVehiclePhoto(index, file)}
                          >
                            <span className="adm-gallery__pickface" />
                          </FilePick>
                          <button
                            type="button"
                            className="adm-vehphoto__del"
                            onClick={() => removeVehiclePhoto(index)}
                            aria-label="Rasmni o'chirish"
                          >
                            <Icon name="close" size={13} />
                          </button>
                        </div>
                      ))}
                      {vehicleDraft.photos.length < MAX_VEHICLE_PHOTOS && (
                        <label className="adm-vehphoto adm-vehphoto--add">
                          <Icon name="info" size={18} />
                          <span>Rasm qo'shish</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="adm-pick__input"
                            onChange={(event) => {
                              addVehiclePhotos(event.target.files);
                              resetPicker(event.target);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="adm-veh__block">
                    <h4>Izoh</h4>
                    <label className="adm-vfield">
                      <span>Qo'shimcha ma'lumot</span>
                      <textarea
                        className="adm-input adm-input--note"
                        rows={3}
                        value={vehicleDraft.note}
                        onChange={(event) => patchVehicle({ note: event.target.value })}
                        placeholder="Moy markasi, kilometr, usta ismi va boshqa eslatmalar…"
                      />
                    </label>
                  </div>
                </section>
              )}
            </>
          )}

          {tab === 'buyers' && (
            <>
              <div className="adm-logs">
                <div className="adm-log">
                  <div className="adm-log__head">
                    <h3>
                      <Icon name="users" size={16} /> Kirgan mijozlar
                    </h3>
                    <b>{visitors.length}</b>
                  </div>
                  {logLoading ? (
                    <p className="adm-empty">Yuklanmoqda…</p>
                  ) : visitors.length === 0 ? (
                    <p className="adm-empty">Hozircha ma'lumot yo'q.</p>
                  ) : (
                    <ul className="adm-log__list">
                      {visitors.map((item) => (
                        <li key={item.key}>
                          <span className="adm-log__when">{formatAt(item.lastAt)}</span>
                          <span className="adm-log__name">{item.name || item.plate || 'Mijoz'}</span>
                          {item.phone && (
                            <a
                              className="adm-log__phone"
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            >
                              {item.phone}
                            </a>
                          )}
                          <span className="adm-log__meta">
                            {[item.plate, item.car].filter(Boolean).join(' · ') || 'Mashina yozilmagan'}
                          </span>
                          <strong className="adm-log__sum">{item.count} marta kirdi</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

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
                          <span className="adm-log__name">
                            {item.name || 'Ism yozilmagan'}
                          </span>
                          {item.phone && (
                            <a
                              className="adm-log__phone"
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            >
                              {item.phone}
                            </a>
                          )}
                          <span className="adm-log__meta">
                            {[item.plate, item.car].filter(Boolean).join(' · ') || 'Mashina yozilmagan'}
                          </span>
                          <span className="adm-log__meta">
                            {item.device || 'Qurilma'} · Sahifa: {item.path || '#/'} · {item.lang || '—'}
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
