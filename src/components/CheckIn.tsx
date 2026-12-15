import { useState, type FormEvent } from 'react';
import Logo from './Logo';
import { checkIn, type CustomerEntry } from '../checkin';

type Props = {
  onDone: (entry: CustomerEntry) => void;
};

/**
 * Sayt ochilishidan oldingi qisqa forma: mijoz ismi, mashina raqami, mashina
 * nomi va telefon raqamini yozadi. Barcha maydonlar ixtiyoriy — bo'sh qoldirib
 * ham saytga kirish mumkin.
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
    if (busy) return;

    const input = {
      name: name.trim(),
      plate: plate.trim().toUpperCase(),
      car: car.trim(),
      phone: phone.trim(),
    };

    setBusy(true);
    setError('');
    void checkIn(input)
      .then(onDone)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Ma'lumotni saqlab bo'lmadi."),
      )
      .finally(() => setBusy(false));
  };

  /** Maydonlarni to'ldirmasdan saytga o'tish. */
  const skip = () => {
    if (busy) return;
    onDone({
      name: '',
      plate: '',
      car: '',
      phone: '',
      at: new Date().toISOString(),
    });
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
          Mashinangizni tanishtirsangiz, keyingi xizmat va moy almashtirish eslatmalari shu
          ma'lumot bo'yicha yuboriladi. Barcha maydonlar ixtiyoriy.
        </p>

        <form onSubmit={submit}>
          <label className="checkin__field">
            <span>Ismingiz (ixtiyoriy)</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Masalan: Ali Valiyev"
              autoComplete="name"
            />
          </label>

          <div className="checkin__row">
            <label className="checkin__field">
              <span>Mashina raqami (ixtiyoriy)</span>
              <input
                value={plate}
                onChange={(event) => setPlate(event.target.value.toUpperCase())}
                placeholder="01 A 123 BC"
                inputMode="text"
              />
            </label>

            <label className="checkin__field">
              <span>Mashina nomi (ixtiyoriy)</span>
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

          <button className="checkin__skip" type="button" onClick={skip} disabled={busy}>
            Bo'sh qoldirib kirish
          </button>
        </form>
      </div>
    </div>
  );
}
