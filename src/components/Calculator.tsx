import { useEffect, useState } from 'react';
import { Icon } from '../icons';
import ProductArt from './ProductArt';
import { formatPrice } from '../data';
import { useLang } from '../i18n';
import type { CatalogItem, CarRecord, ServiceRecord } from '../catalog';
import type { CartInput } from '../cart';

type Props = {
  oils: CatalogItem[];
  filters: CatalogItem[];
  cars: CarRecord[];
  services: ServiceRecord[];
  onAdd: (items: CartInput[]) => void;
  onOpenCart: () => void;
};

export default function Calculator({
  oils,
  filters,
  cars,
  services,
  onAdd,
  onOpenCart,
}: Props) {
  const { t, label } = useLang();
  const currency = t('common.currency');

  const [carId, setCarId] = useState(() => cars[0]?.id ?? '');
  const [oilId, setOilId] = useState(() => oils[0]?.id ?? '');
  const [filterId, setFilterId] = useState(() => filters[0]?.id ?? '');
  const [serviceIds, setServiceIds] = useState<string[]>(() =>
    services[0] ? [services[0].id] : [],
  );

  useEffect(() => {
    if (cars.length > 0 && !cars.some((item) => item.id === carId)) setCarId(cars[0].id);
  }, [cars, carId]);

  useEffect(() => {
    if (oils.length > 0 && !oils.some((item) => item.id === oilId)) setOilId(oils[0].id);
  }, [oils, oilId]);

  useEffect(() => {
    if (filters.length > 0 && !filters.some((item) => item.id === filterId)) {
      setFilterId(filters[0].id);
    }
  }, [filters, filterId]);

  const car = cars.find((item) => item.id === carId) ?? cars[0] ?? null;
  const oil = oils.find((item) => item.id === oilId) ?? oils[0] ?? null;
  const filter = filters.find((item) => item.id === filterId) ?? filters[0] ?? null;

  const serviceTotal = services
    .filter((service) => serviceIds.includes(service.id))
    .reduce((sum, service) => sum + service.price, 0);
  const total = (oil?.price ?? 0) + (filter?.price ?? 0) + serviceTotal;

  const toggleService = (id: string) => {
    setServiceIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const buildLines = (): CartInput[] => {
    const carNote = car ? label('car', car.id, car.label) : undefined;
    const scope = car?.id ?? 'any';
    return [
      ...(oil
        ? [
            {
              key: `calc:${scope}:oil:${oil.id}`,
              name: oil.name,
              price: oil.price,
              note: carNote,
            },
          ]
        : []),
      ...(filter
        ? [
            {
              key: `calc:${scope}:filter:${filter.id}`,
              name: filter.name,
              price: filter.price,
              note: carNote,
            },
          ]
        : []),
      ...services
        .filter((service) => serviceIds.includes(service.id))
        .map((service) => ({
          key: `calc:${scope}:svc:${service.id}`,
          name: label('svc', service.id, service.name),
          price: service.price,
          note: carNote,
        })),
    ];
  };

  return (
    <section className="calc section-card" id="kalkulyator">
      <div className="calc__head">
        <div className="calc__title">
          <span className="calc__icon">
            <Icon name="sliders" size={20} />
          </span>
          <div>
            <h2>{t('calc.title')}</h2>
            <p>{t('calc.subtitle')}</p>
          </div>
        </div>
        <span className="pill pill--info">{t('calc.live')}</span>
      </div>

      <div className="calc__body">
        <div className="calc__step">
          <h3>
            <span className="stepnum">1</span> {t('calc.step1')}
          </h3>
          {car ? (
            <>
              <div className="calc__carimg">
                <img src={car.image || '/images/car-sedan.jpg'} alt={label('car', car.id, car.label)} />
              </div>
              <select
                className="select"
                value={car.id}
                onChange={(event) => setCarId(event.target.value)}
              >
                {cars.map((item) => (
                  <option key={item.id} value={item.id}>
                    {label('car', item.id, item.label)}
                    {item.note ? ` — ${item.note}` : ''}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className="calc__hint">
              {t('calc.emptyHint')} <a href="#/admin">{t('nav.admin')}</a>
            </p>
          )}
        </div>

        <div className="calc__step">
          <h3>
            <span className="stepnum">2</span> {t('calc.step2')}
          </h3>
          {oil ? (
            <>
              <div className="calc__product">
                <ProductArt item={oil} className="calc__art" />
                <div>
                  <b>{oil.name}</b>
                  <small>{oil.spec}</small>
                </div>
                <strong>{formatPrice(oil.price, currency)}</strong>
              </div>
              <select
                className="select"
                value={oil.id}
                onChange={(event) => setOilId(event.target.value)}
              >
                {oils.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.spec ? ` · ${item.spec.split(' · ')[0]}` : ''}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className="calc__hint">
              {t('calc.emptyOil')} <a href="#/admin">{t('calc.emptyHint')}</a>
            </p>
          )}
        </div>

        <div className="calc__step">
          <h3>
            <span className="stepnum">3</span> {t('calc.step3')}
          </h3>
          {filter ? (
            <>
              <div className="calc__product">
                <ProductArt item={filter} className="calc__art" />
                <div>
                  <b>{filter.name}</b>
                  <small>{filter.spec}</small>
                </div>
                <strong>{formatPrice(filter.price, currency)}</strong>
              </div>
              <select
                className="select"
                value={filter.id}
                onChange={(event) => setFilterId(event.target.value)}
              >
                {filters.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className="calc__hint">
              {t('calc.emptyFilter')} <a href="#/admin">{t('calc.emptyHint')}</a>
            </p>
          )}
        </div>

        <div className="calc__step">
          <h3>
            <span className="stepnum">4</span> {t('calc.step4')}
          </h3>
          {services.length > 0 ? (
            <div className="checklist">
              {services.map((service) => (
                <label className="check" key={service.id}>
                  <input
                    type="checkbox"
                    checked={serviceIds.includes(service.id)}
                    onChange={() => toggleService(service.id)}
                  />
                  <span className="check__box">
                    <Icon name="check" size={11} />
                  </span>
                  <span className="check__label">{label('svc', service.id, service.name)}</span>
                  <span className="check__price">{formatPrice(service.price, currency)}</span>
                </label>
              ))}
            </div>
          ) : (
            <p className="calc__hint">
              {t('calc.emptyHint')} <a href="#/admin">{t('nav.admin')}</a>
            </p>
          )}
        </div>

        <div className="calc__total">
          <span className="calc__totallabel">
            <Icon name="cart" size={17} /> {t('calc.total')}
          </span>
          <strong className="calc__sum">{formatPrice(total, currency)}</strong>
          <button className="btn btn--primary" type="button" onClick={() => onAdd(buildLines())}>
            <Icon name="cart" size={17} />
            {t('calc.add')}
          </button>
          <button
            className="btn btn--ghost-light"
            type="button"
            onClick={() => {
              onAdd(buildLines());
              onOpenCart();
            }}
          >
            <Icon name="telegram" size={16} />
            {t('calc.order')}
          </button>
          <small>{t('calc.note')}</small>
        </div>
      </div>
    </section>
  );
}
