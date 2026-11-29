import type { CatalogItem } from '../catalog';

function FilterArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Yog' filtri">
      <ellipse cx="60" cy="104" rx="30" ry="6" fill="#e0e8f1" />
      <rect x="40" y="22" width="40" height="12" rx="5" fill="#2b3442" />
      <rect x="36" y="32" width="48" height="68" rx="13" fill="#1b2430" />
      <rect x="36" y="52" width="48" height="13" fill="#ffc619" />
      <g stroke="#8b98a8" strokeWidth="2.4" strokeLinecap="round" opacity="0.65">
        <path d="M46 74h28M46 82h28M46 90h18" />
      </g>
    </svg>
  );
}

function OilArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Motor moyi">
      <ellipse cx="60" cy="106" rx="26" ry="5" fill="#e0e8f1" />
      <rect x="50" y="12" width="20" height="9" rx="3" fill="#1b2430" />
      <rect x="52" y="21" width="16" height="12" rx="3" fill="#2b3442" />
      <path
        d="M42 33h36a8 8 0 0 1 8 8v50a12 12 0 0 1-12 12H46a12 12 0 0 1-12-12V41a8 8 0 0 1 8-8z"
        fill="#ffc619"
      />
      <path d="M38 38h44v6H38z" fill="#ffe28a" opacity="0.8" />
      <rect x="44" y="56" width="32" height="30" rx="5" fill="#0b1524" />
      <g stroke="#ffc619" strokeWidth="2.6" strokeLinecap="round">
        <path d="M50 64h20M50 70h20M50 76h12" />
      </g>
      <path
        d="M35 46v42a10 10 0 0 0 3 7"
        stroke="#fff"
        strokeOpacity="0.45"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function AntifreezeArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Antifriz">
      <ellipse cx="60" cy="106" rx="26" ry="5" fill="#e0e8f1" />
      <rect x="48" y="10" width="24" height="10" rx="3" fill="#1b2430" />
      <rect x="53" y="20" width="14" height="10" rx="2" fill="#2b3442" />
      <path
        d="M40 30h40a8 8 0 0 1 8 8v50a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12V38a8 8 0 0 1 8-8z"
        fill="#f3f7fb"
        stroke="#a9bccf"
        strokeWidth="2"
      />
      <path d="M34 54h52v24a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z" fill="#2fa8d8" />
      <path d="M34 54h52v6H34z" fill="#7fd0ee" opacity="0.8" />
      <rect x="44" y="64" width="32" height="18" rx="3" fill="#0b2a3a" opacity="0.85" />
      <g stroke="#ffc619" strokeWidth="2.6" strokeLinecap="round">
        <path d="M50 70h20M50 76h12" />
      </g>
      <path
        d="M35 44v44a10 10 0 0 0 3 7"
        stroke="#fff"
        strokeOpacity="0.7"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export default function ProductArt({
  item,
  className,
}: {
  item: CatalogItem;
  className?: string;
}) {
  if (item.image) {
    return <img className={className} src={item.image} alt={item.name} loading="lazy" />;
  }
  if (item.kind === 'filter') return <FilterArt className={className} />;
  if (item.kind === 'antifreeze') return <AntifreezeArt className={className} />;
  return <OilArt className={className} />;
}
