import { useEffect, useState } from 'react';
import { Icon } from '../icons';
import { ADDRESS, PHONE, formatPrice } from '../data';
import { useLang } from '../i18n';
import { cartTotal, type CartLine } from '../cart';
import { orderTelegramLink, sendOrderToTelegram } from '../telegram';
import { saveCustomerRecord } from '../records';

type Props = {
  lines: CartLine[];
  onClose: () => void;
  onInc: (key: string) => void;
  onDec: (key: string) => void;
  onRemove: (key: string) => void;
  onClear: () => void;
};

type Status = '' | 'sent' | 'opened' | 'error' | 'needPhone';

export default function Cart({ lines, onClose, onInc, onDec, onRemove, onClear }: Props) {
  const { t } = useLang();
  const currency = t('common.currency');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<Status>('');

  const total = cartTotal(lines);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);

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

  const orderText = [
    `🛒 ${t('cart.title')} — Aminjon Oil Servis`,
    '',
    ...lines.map((line, index) => {
      const row = `${index + 1}) ${line.name} × ${line.qty} — ${formatPrice(line.price * line.qty, currency)}`;
      return line.note ? `${row}\n    ${line.note}` : row;
    }),
    '',
    `${t('cart.total')}: ${formatPrice(total, currency)}`,
    `${t('cart.name')}: ${name.trim() || '—'}`,
    `${t('cart.phone')}: ${phone.trim() || '—'}`,
    `${t('about.address')}: ${ADDRESS}`,
    `${t('about.phone')}: ${PHONE}`,
    window.location.href,
  ].join('\n');

  const submit = async () => {
    if (lines.length === 0 || sending) return;
    if (!phone.trim()) {
      setStatus('needPhone');
      return;
    }
    setSending(true);
    setStatus('');
    await saveCustomerRecord({
      kind: 'order',
      name,
      phone,
      total,
      items: lines.map((line) => ({ name: line.name, qty: line.qty, price: line.price })),
    });
    const result = await sendOrderToTelegram(orderText);
    setSending(false);
    setStatus(result);
    if (result === 'sent') {
      onClear();
      setName('');
      setPhone('');
    }
  };

  const message =
    status === 'sent'
      ? { tone: 'ok', text: t('cart.sent') }
      : status === 'opened'
        ? { tone: 'info', text: t('cart.opened') }
        : status === 'needPhone'
          ? { tone: 'error', text: t('cart.needPhone') }
          : status === 'error'
            ? { tone: 'error', text: t('cart.error') }
            : null;

  return (
    <div className="cartdrawer" role="dialog" aria-modal="true" aria-label={t('cart.title')}>
      <button
        className="cartdrawer__backdrop"
        type="button"
        aria-label={t('cart.close')}
        onClick={onClose}
      />

      <aside className="cartpanel">
        <div className="cartpanel__head">
          <h2>
            <Icon name="cart" size={19} />
            {t('cart.title')}
            {count > 0 && <b>{count}</b>}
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
          {lines.length === 0 ? (
            <div className="cartempty">
              <span className="cartempty__icon">
                <Icon name="cart" size={28} />
              </span>
              <b>{t('cart.empty')}</b>
              <p>{t('cart.emptyHint')}</p>
              <a className="btn btn--primary" href="#mahsulotlar" onClick={onClose}>
                {t('prod.title')}
              </a>
            </div>
          ) : (
            <ul className="cartlist">
              {lines.map((line) => (
                <li className="cartitem" key={line.key}>
                  <div className="cartitem__top">
                    <b>{line.name}</b>
                    <strong>{formatPrice(line.price * line.qty, currency)}</strong>
                  </div>
                  {line.note && <small className="cartitem__note">{line.note}</small>}
                  <div className="cartitem__controls">
                    <div className="qty">
                      <button type="button" onClick={() => onDec(line.key)} aria-label="−">
                        −
                      </button>
                      <span>{line.qty}</span>
                      <button type="button" onClick={() => onInc(line.key)} aria-label="+">
                        +
                      </button>
                    </div>
                    <span className="cartitem__unit">{formatPrice(line.price, currency)}</span>
                    <button
                      className="cartitem__remove"
                      type="button"
                      onClick={() => onRemove(line.key)}
                    >
                      <Icon name="close" size={12} />
                      {t('cart.remove')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cartpanel__foot">
          <div className="carttotal">
            <span>{t('cart.total')}</span>
            <strong>{formatPrice(total, currency)}</strong>
          </div>

          <div className="cartform">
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
          </div>

          {message && <p className={`cartmsg cartmsg--${message.tone}`}>{message.text}</p>}

          <button
            className="btn btn--primary cartpanel__send"
            type="button"
            onClick={submit}
            disabled={lines.length === 0 || sending}
          >
            <Icon name="telegram" size={17} />
            {sending ? t('cart.sending') : t('cart.send')}
          </button>

          {lines.length > 0 && (
            <a
              className="cartpanel__wa"
              href={orderTelegramLink(orderText)}
              target="_blank"
              rel="noreferrer"
            >
              {t('cart.telegram')}
            </a>
          )}

          <div className="cartpanel__bottom">
            <small>{t('cart.note')}</small>
            <button
              className="cartpanel__clear"
              type="button"
              onClick={onClear}
              disabled={lines.length === 0}
            >
              {t('cart.clear')}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
