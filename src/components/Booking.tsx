import { useEffect, useState } from 'react';
import { Icon } from '../icons';
import { ADDRESS, PHONE, PHONE_HREF, formatPrice } from '../data';
import { useLang } from '../i18n';
import { cartTotal, type CartLine } from '../cart';
import { orderTelegramLink, sendOrderToTelegram } from '../telegram';
import { saveCustomerRecord } from '../records';

type Props = {
  lines: CartLine[];
  onClose: () => void;
  onSent: (message: string) => void;
};

type Status = '' | 'sent' | 'opened' | 'error' | 'needName' | 'needPhone' | 'needVisit';

const localNow = (): string => {
  const now = new Date();
  const shifted = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
};

const formatVisit = (value: string): string => {
  const [date, time] = value.split('T');
  const parts = (date ?? '').split('-');
  if (parts.length !== 3) return value;
  return `${parts[2]}.${parts[1]}.${parts[0]} ${time ?? ''}`.trim();
};

export default function Booking({ lines, onClose, onSent }: Props) {
  const { t } = useLang();
  const currency = t('common.currency');
  const total = cartTotal(lines);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [visit, setVisit] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<Status>('');
  const [minVisit] = useState(localNow);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  /* Savatdagi hamma narsa xabarga o'zi qo'shiladi — qo'lda yozish kerak emas. */
  const cartBlock =
    lines.length > 0
      ? [
          '',
          `🛒 ${t('cart.title')}:`,
          ...lines.map(
            (line, index) =>
              `${index + 1}) ${line.name} × ${line.qty} — ${formatPrice(line.price * line.qty, currency)}`,
          ),
          `${t('cart.total')}: ${formatPrice(total, currency)}`,
        ]
      : [];

  const orderText = [
    `🗓 ${t('booking.title')} — Aminjon Oil Servis`,
    '',
    `${t('cart.name')}: ${name.trim() || '—'}`,
    `${t('cart.phone')}: ${phone.trim() || '—'}`,
    `${t('booking.visit')}: ${visit ? formatVisit(visit) : '—'}`,
    ...cartBlock,
    '',
    `${t('about.address')}: ${ADDRESS}`,
    `${t('about.phone')}: ${PHONE}`,
    window.location.href,
  ].join('\n');

  const submit = async () => {
    if (sending) return;
    if (!name.trim()) {
      setStatus('needName');
      return;
    }
    if (!phone.trim()) {
      setStatus('needPhone');
      return;
    }
    if (!visit) {
      setStatus('needVisit');
      return;
    }
    setSending(true);
    setStatus('');
    await saveCustomerRecord({
      kind: lines.length > 0 ? 'order' : 'booking',
      name,
      phone,
      visit: visit ? formatVisit(visit) : '',
      total,
      items: lines.map((line) => ({ name: line.name, qty: line.qty, price: line.price })),
    });
    const result = await sendOrderToTelegram(orderText);
    setSending(false);
    if (result === 'sent') {
      onSent(t('booking.sent'));
      setName('');
      setPhone('');
      setVisit('');
      onClose();
      return;
    }
    setStatus(result);
  };

  const message =
    status === 'opened'
      ? { tone: 'info', text: t('booking.opened') }
      : status === 'needName'
        ? { tone: 'error', text: t('booking.needName') }
        : status === 'needPhone'
          ? { tone: 'error', text: t('booking.needPhone') }
          : status === 'needVisit'
            ? { tone: 'error', text: t('booking.needVisit') }
            : status === 'error'
              ? { tone: 'error', text: t('booking.error') }
              : null;

  return (
    <div className="cartdrawer" role="dialog" aria-modal="true" aria-label={t('booking.title')}>
      <button
        className="cartdrawer__backdrop"
        type="button"
        aria-label={t('cart.close')}
        onClick={onClose}
      />

      <aside className="cartpanel">
        <div className="cartpanel__head">
          <h2>
            <Icon name="calendar" size={19} />
            {t('booking.title')}
          </h2>
          <button
            className="cartpanel__close"
            type="button"
            onClick={onClose}
            aria-label={t('cart.close')}
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="cartpanel__body">
          <p className="booking__lead">{t('booking.lead')}</p>

          {count > 0 && (
            <p className="booking__cart">
              <Icon name="cart" size={14} />
              {t('booking.cartIncluded')}: {count} · {t('cart.total')}:{' '}
              {formatPrice(total, currency)}
            </p>
          )}

          <div className="cartform cartform--stack">
            <label>
              <span>{t('cart.name')}</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('cart.name')}
              />
            </label>
            <label>
              <span>{t('cart.phone')}</span>
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+998 91 241 94 68"
              />
            </label>
            <label>
              <span>{t('booking.visit')}</span>
              <input
                type="datetime-local"
                value={visit}
                min={minVisit}
                onChange={(event) => setVisit(event.target.value)}
              />
            </label>
          </div>

          {message && <p className={`cartmsg cartmsg--${message.tone}`}>{message.text}</p>}
        </div>

        <div className="cartpanel__foot">
          <button
            className="btn btn--primary cartpanel__send"
            type="button"
            onClick={submit}
            disabled={sending}
          >
            <Icon name="telegram" size={17} />
            {sending ? t('booking.sending') : t('booking.send')}
          </button>

          <a className="cartpanel__wa" href={orderTelegramLink(orderText)} target="_blank" rel="noreferrer">
            {t('booking.telegram')}
          </a>

          <div className="cartpanel__bottom">
            <small>{t('booking.note')}</small>
            <a className="cartpanel__clear" href={PHONE_HREF}>
              {PHONE}
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
