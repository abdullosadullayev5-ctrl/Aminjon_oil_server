import { useState, type FormEvent } from 'react';
import Logo from './Logo';
import { checkIn, type CustomerEntry } from '../checkin';

type Props = {
  onDone: (entry: CustomerEntry) => void;
};

/**
 * Sayt ochilishidan oldingi qisqa forma: mijoz ismini, mashina raqami va
 * nomini yozadi. Raqam bo'yicha mijoz kartasi topilsa, u yangilanadi.
 */
export default function CheckIn({ onDone }: Props) {
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [car, setCar] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const customer = name.trim();
    const plateText = plate.trim().toUpperCase();
    const carText = car.trim();

    if (customer.length < 2) {
      setError('Ismingizni kiriting.');
      return;
    }
    if (plateText.length < 3) {
      setError('Mashina raqamini kiriting.');
      return;
    }
    if (carText.length < 2) {
      setError('Mashina nomini kiriting.');
      return;
    }

    setBusy(true);
    setError('');
    void checkIn({ name: customer, plate: plateText, car: carText, phone: phone.trim() })
      .then(onDone)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Ma'lumotni saqlab bo'lmadi."),
      )
      .finally(() => setBusy(false));
  };

  return (
    <div className="checkin">
      <div className="checkin__card">
        <a className="checkin__brand" href="#/">
          <Logo className="brand__logo" />
          <span>
            <strong>
              Aminjon_oil_servis<span>.uz</span>
            </strong>
            <em>Moy va filtrlar do'koni</em>
          </span>
        </a>

        <h1>Xush kelibsiz!</h1>
        <p>
          Saytga kirishdan oldin mashinangizni tanishtiramiz — keyingi xizmat va moy
          almashtirish eslatmalari shu ma'lumot bo'yicha yuboriladi.
        </p>

        <form onSubmit={submit}>
          <label className="checkin__field">
            <span>Ismingiz</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Masalan: Ali Valiyev"
              autoComplete="name"
            />
          </label>

          <div className="checkin__row">
            <label className="checkin__field">
              <span>Mashina raqami</span>
              <input
                value={plate}
                onChange={(event) => setPlate(event.target.value.toUpperCase())}
                placeholder="01 A 123 BC"
                inputMode="text"
              />
            </label>

            <label className="checkin__field">
              <span>Mashina nomi</span>
              <input
                value={car}
                onChange={(event) => setCar(event.target.value)}
                placeholder="Cobalt"
                autoComplete="off"
              />
            </label>
          </div>

          <label className="checkin__field">
            <span>Telefon raqami (ixtiyoriy)</span>
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+998 90 000 00 00"
              inputMode="tel"
              autoComplete="tel"
            />
          </label>

          <p className="checkin__hint">
            Telefon qoldirsangiz, moyni almashtirish vaqti kelganda SMS eslatma yuboramiz.
          </p>

          {error && <p className="checkin__error">{error}</p>}

          <button className="checkin__btn" type="submit" disabled={busy}>
            {busy ? 'Yuborilmoqda…' : 'Saytga kirish'}
          </button>
        </form>
      </div>
    </div>
  );
}
