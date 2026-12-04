import { useEffect, useState } from 'react';
import { Icon } from '../icons';
import Lightbox from './Lightbox';
import { formatPrice } from '../data';
import { useLang } from '../i18n';
import type { CarRecord, ServiceRecord } from '../catalog';
import type { CartInput } from '../cart';

type Props = {
  cars: CarRecord[];
  services: ServiceRecord[];
  onAdd: (items: CartInput[]) => void;
  onOpenCart: () => void;
};

export default function CarTypes({ cars, services, onAdd, onOpenCart }: Props) {
  const { t, label } = useLang();
  const currency = t('common.currency');
  const [activeId, setActiveId] = useState(() => cars[0]?.id ?? '');
  const [enlarged, setEnlarged] = useState<string | null>(null);

  useEffect(() => {
    if (cars.length > 0 && !cars.some((item) => item.id === activeId)) setActiveId(cars[0].id);
  }, [cars, activeId]);

  const car = cars.find((item) => item.id === activeId) ?? cars[0] ?? null;

  return (
    <section className="carpick section-card" id="mashinalar">
      <div className="section-head">
        <h2>
          <Icon name="car" size={19} className="section-head__icon" />
          {t('cars.title')}
        </h2>
        <a className="link-all" href="#kalkulyator">
          {t('cars.calc')} <Icon name="arrowRight" size={15} />
        </a>
      </div>

      {car ? (
        <div className="carpick__body">
          <div className="carpick__grid">
            {cars.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`carcard ${item.id === car.id ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveId(item.id)}
                onFocus={() => setActiveId(item.id)}
                onClick={() => setActiveId(item.id)}
              >
                <span className="carcard__media">
                  <button
                    type="button"
                    className="carcard__media-btn"
                    onClick={(event) => {
                      event.stopPropagation();
                      setEnlarged(item.image || '/images/car-sedan.jpg');
                    }}
                    aria-label="Kattalashtirish"
                  >
                    <img
                      src={item.image || '/images/car-sedan.jpg'}
                      alt={label('car', item.id, item.label)}
                      loading="lazy"
                    />
                  </button>
                </span>
                <b>{label('car', item.id, item.label)}</b>
                <small>{item.note}</small>
              </button>
            ))}
          </div>

          <div className="carpick__panel">
            <h3>{t('cars.panel')}</h3>
            <p className="carpick__car">
              <Icon name="car" size={16} /> {label('car', car.id, car.label)}
              {car.note ? ` · ${car.note}` : ''}
            </p>
            <ul>
              {services.map((service) => (
                <li key={service.id}>
                  <Icon name="check" size={13} />
                  {label('svc', service.id, service.name)}
                </li>
              ))}
            </ul>
            <div className="carpick__total">
              <span>{t('cars.total')}</span>
              <strong>{formatPrice(car.price, currency)}</strong>
            </div>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => {
                onAdd([
                  {
                    key: `car:${car.id}`,
                    name: `${label('car', car.id, car.label)} — ${t('svc.title')}`,
                    price: car.price,
                    note: car.note,
                  },
                ]);
                onOpenCart();
              }}
            >
              <Icon name="cart" size={16} />
              {t('cars.order')}
            </button>
          </div>
        </div>
      ) : (
        <p className="empty">{t('calc.emptyHint')}</p>
      )}
      {enlarged && (
        <Lightbox images={[enlarged]} index={0} onClose={() => setEnlarged(null)} onIndex={() => {}} />
      )}
    </section>
  );
}
