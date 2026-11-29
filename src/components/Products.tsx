import { Icon } from '../icons';
import ProductArt from './ProductArt';
import { formatPrice } from '../data';
import { useLang } from '../i18n';
import type { CatalogItem } from '../catalog';
import type { CartInput } from '../cart';

type Props = {
  items: CatalogItem[];
  query: string;
  onQueryChange: (value: string) => void;
  onAdd: (item: CartInput) => void;
  title?: string;
  showAll?: boolean;
};

export default function Products({
  items,
  query,
  onQueryChange,
  onAdd,
  title,
  showAll = true,
}: Props) {
  const { t } = useLang();
  const currency = t('common.currency');
  const needle = query.trim().toLowerCase();
  const list = items.filter((item) =>
    `${item.name} ${item.spec}`.toLowerCase().includes(needle),
  );

  return (
    <section className="products section-card" id="mahsulotlar">
      <div className="section-head">
        <h2>
          <Icon name="star" size={18} className="section-head__icon" />
          {title ?? t('prod.title')}
        </h2>
        <label className="prodsearch">
          <Icon name="search" size={15} />
          <input
            type="search"
            placeholder={t('nav.search')}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            aria-label={t('nav.search')}
          />
        </label>
        {showAll && (
          <a className="link-all" href="#mahsulotlar">
            {t('prod.all')} <Icon name="arrowRight" size={15} />
          </a>
        )}
      </div>

      {list.length === 0 ? (
        <p className="empty">{t('prod.empty')}</p>
      ) : (
        <div className="productgrid">
          {list.map((product) => (
            <article className="product" key={product.id}>
              {product.badge && <span className="product__badge">{product.badge}</span>}
              <div className="product__media">
                <ProductArt item={product} />
              </div>
              <h3>{product.name}</h3>
              <p>{product.spec}</p>
              <div className="product__footer">
                <span className="product__price">{formatPrice(product.price, currency)}</span>
                <button
                  className="btn btn--mini"
                  type="button"
                  onClick={() =>
                    onAdd({
                      key: `product:${product.id}`,
                      name: product.name,
                      price: product.price,
                      note: product.spec,
                    })
                  }
                >
                  {t('prod.add')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
