import { useId } from 'react';

export default function Logo({ className }: { className?: string }) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const gold = `gold-${uid}`;
  const bg = `bg-${uid}`;

  return (
    <svg
      className={className}
      viewBox="0 0 96 96"
      role="img"
      aria-label="Aminjon Oil Servis logotipi"
    >
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset="0.55" stopColor="#ffc61a" />
          <stop offset="1" stopColor="#d9a300" />
        </linearGradient>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#16273d" />
          <stop offset="1" stopColor="#060d18" />
        </linearGradient>
      </defs>

      <rect
        x="3"
        y="3"
        width="90"
        height="90"
        rx="26"
        fill={`url(#${bg})`}
        stroke={`url(#${gold})`}
        strokeWidth="2.6"
      />
      <rect
        x="9"
        y="9"
        width="78"
        height="78"
        rx="21"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.08"
      />

      <path
        d="M15 66.5c0-4.4 2.8-7.3 7-7.3h7.4l6.6-10.6c1.9-3 4.2-4.3 7.4-4.3h16.2c3.2 0 5.5 1.3 7.4 4.3l6.6 10.6h4.2c4.2 0 6.8 2.9 6.8 7.3v3.2H15z"
        fill={`url(#${gold})`}
      />
      <path d="M37.5 56.6l5.2-8.4h9.3v8.4z" fill="#0b1524" opacity="0.86" />
      <path d="M54.6 48.2h8.8c1 0 1.8 0.5 2.4 1.4l4.6 7H54.6z" fill="#0b1524" opacity="0.86" />

      <circle cx="31.5" cy="68" r="6.6" fill="#060d18" />
      <circle cx="31.5" cy="68" r="2.3" fill={`url(#${gold})`} />
      <circle cx="66.5" cy="68" r="6.6" fill="#060d18" />
      <circle cx="66.5" cy="68" r="2.3" fill={`url(#${gold})`} />

      <path
        d="M70.5 20.5c0 0 8.6 9.2 8.6 14.4a8.6 8.6 0 1 1-17.2 0c0-5.2 8.6-14.4 8.6-14.4z"
        fill={`url(#${gold})`}
        stroke="#060d18"
        strokeWidth="2.4"
      />
      <path
        d="M67.6 37.4a3.1 3.1 0 0 1 3.1-3.1"
        stroke="#ffffff"
        strokeOpacity="0.7"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
