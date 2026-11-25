import { Icon, type IconName } from '../icons';
import { useLang } from '../i18n';

const ITEMS: { icon: IconName; key: string }[] = [
  { icon: 'shield', key: 'f1' },
  { icon: 'clock', key: 'f2' },
  { icon: 'users', key: 'f3' },
  { icon: 'car', key: 'f4' },
  { icon: 'gift', key: 'f5' },
];

export default function Features() {
  const { t } = useLang();

  return (
    <section className="features">
      {ITEMS.map((item) => (
        <div className="feature" key={item.key}>
          <span className="feature__icon">
            <Icon name={item.icon} size={20} />
          </span>
          <div>
            <b>{t(`feat.${item.key}t`)}</b>
            <small>{t(`feat.${item.key}s`)}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
