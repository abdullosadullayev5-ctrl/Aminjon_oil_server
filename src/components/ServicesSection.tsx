import { Icon } from '../icons';
import { formatPrice } from '../data';
import { useLang } from '../i18n';
import type { ServiceRecord } from '../catalog';

export default function ServicesSection({ services }: { services: ServiceRecord[] }) {
  const { t, label } = useLang();
  const currency = t('common.currency');

  return (
    <section className="services section-card" id="xizmatlar">
      <div className="section-head">
        <h2>
          <Icon name="wrench" size={18} className="section-head__icon" />
          {t('svc.title')}
        </h2>
        <a className="link-all" href="#xizmatlar">
          {t('svc.all')} <Icon name="arrowRight" size={15} />
        </a>
      </div>

      {services.length === 0 ? (
        <p className="empty">{t('calc.emptyHint')}</p>
      ) : (
        <ul className="pricelist">
          {services.map((service) => (
            <li key={service.id}>
              <Icon name="wrench" size={17} />
              <span>{label('svc', service.id, service.name)}</span>
              <b>{formatPrice(service.price, currency)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
