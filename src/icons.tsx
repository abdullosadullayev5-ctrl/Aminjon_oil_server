import type { ReactNode } from 'react';

export type IconName =
  | 'home'
  | 'droplet'
  | 'filter'
  | 'wrench'
  | 'cart'
  | 'info'
  | 'phone'
  | 'pin'
  | 'clock'
  | 'calendar'
  | 'search'
  | 'check'
  | 'chevronRight'
  | 'chevronDown'
  | 'star'
  | 'shield'
  | 'users'
  | 'gift'
  | 'headset'
  | 'car'
  | 'flask'
  | 'box'
  | 'sliders'
  | 'arrowRight'
  | 'menu'
  | 'close'
  | 'telegram'
  | 'instagram'
  | 'youtube'
  | 'facebook'
  | 'sun'
  | 'moon';

const PATHS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3 10.2 12 3l9 7.2V21H3z" />
      <path d="M9.4 21v-6h5.2v6" />
    </>
  ),
  droplet: <path d="M12 3s6 6.2 6 10.2A6 6 0 0 1 6 13.2C6 9.2 12 3 12 3z" />,
  filter: <path d="M3.5 5h17l-6.4 8.4V20l-4.2-2.1v-4.5z" />,
  wrench: (
    <path d="M21 7.2a5.4 5.4 0 0 1-7.1 5.1l-8.4 8.4a2.3 2.3 0 0 1-3.2-3.2l8.4-8.4A5.4 5.4 0 0 1 16.8 2l-2.9 2.9 1.2 3.9 3.9 1.2z" />
  ),
  cart: (
    <>
      <circle cx="9.5" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2.5 3.5h3L8 16h11l2-9.2H6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.2" />
      <path d="M12 7.9h.01" />
    </>
  ),
  phone: (
    <path d="M6.6 3h3l1.6 4.2-2 1.4a12.5 12.5 0 0 0 5.2 5.2l1.4-2L20 13.4v3a3 3 0 0 1-3.3 3A16 16 0 0 1 3.6 6.3 3 3 0 0 1 6.6 3z" />
  ),
  pin: (
    <>
      <path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.3l3.3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.6" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
  check: <path d="m4.6 12.4 5 5 9.8-10.8" />,
  chevronRight: <path d="m9.5 5 7 7-7 7" />,
  chevronDown: <path d="m5 9 7 7 7-7" />,
  star: <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z" fill="currentColor" stroke="none" />,
  shield: (
    <>
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9.6C7.4 20.3 4 16.5 4 12V6z" />
      <path d="m8.6 12 2.4 2.4 4.4-4.6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.8 20a6.2 6.2 0 0 1 12.4 0" />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M17.6 20a6 6 0 0 0-2-4.4" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8.5" width="18" height="12.5" rx="2" />
      <path d="M3 13.5h18M12 8.5V21" />
      <path d="M12 8.5S10.5 4 8 4a2.4 2.4 0 0 0 0 4.8zM12 8.5S13.5 4 16 4a2.4 2.4 0 0 1 0 4.8z" />
    </>
  ),
  headset: (
    <>
      <path d="M4.2 14v-2a7.8 7.8 0 0 1 15.6 0v2" />
      <rect x="2.2" y="13" width="4" height="6.4" rx="2" />
      <rect x="17.8" y="13" width="4" height="6.4" rx="2" />
      <path d="M19.8 19.4a3 3 0 0 1-3 2.6h-2" />
    </>
  ),
  car: (
    <>
      <path d="M2.6 15.8v-2L4.7 8.6a2 2 0 0 1 1.9-1.3h10.8a2 2 0 0 1 1.9 1.3l2.1 5.2v2" />
      <rect x="2.6" y="13.6" width="18.8" height="4.2" rx="1.5" />
      <circle cx="7" cy="18.6" r="1.7" />
      <circle cx="17" cy="18.6" r="1.7" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6M10 3v5.2L5.4 18a2 2 0 0 0 1.8 3h9.6a2 2 0 0 0 1.8-3L14 8.2V3" />
      <path d="M7.6 14.6h8.8" />
    </>
  ),
  box: (
    <>
      <path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2z" />
      <path d="m4 7.2 8 4.3 8-4.3M12 11.5V21" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9.5M18.5 7H20M4 17h4M13 17h7" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="10.2" cy="17" r="2.2" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4 12h15" />
      <path d="m13.2 6 6 6-6 6" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  telegram: (
    <path
      d="M21.3 4.6 2.9 11.7c-1 .4-1 1.4.1 1.7l4.6 1.4 1.8 5.5c.3.9 1.2 1.1 1.8.4l2.5-2.6 4.7 3.5c.7.5 1.6.2 1.8-.8l3-14.1c.2-1-.6-1.7-1.9-1.1z"
      fill="currentColor"
      stroke="none"
    />
  ),
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.1" cy="6.9" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  youtube: (
    <>
      <rect x="2" y="5.5" width="20" height="13" rx="4" />
      <path d="m10.4 9.4 5.2 2.6-5.2 2.6z" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: (
    <path
      d="M15 3.2h-2.4A4.6 4.6 0 0 0 8 7.8v2.4H5.6v3.6H8V21h3.6v-7.2h2.5l.7-3.6h-3.2V8.2c0-.8.4-1.3 1.3-1.3H15z"
      fill="currentColor"
      stroke="none"
    />
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" />
    </>
  ),
  moon: <path d="M20.4 14.3A8.6 8.6 0 0 1 9.7 3.6 8.6 8.6 0 1 0 20.4 14.3z" />,
};

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
