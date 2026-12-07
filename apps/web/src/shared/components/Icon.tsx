import type { CSSProperties } from 'react';

const paths = {
  clipboard: 'M9 4H5v17h14V4h-4M9 2h6v4H9ZM8 13l3 3 5-6',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  history: 'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2',
  layers: 'm3 7 9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',
  body: 'M12 3v1M8 7h8l3 7M8 7l-3 7M10 8v7l-2 6M14 8v7l2 6M10 15h4',
  back: 'm14 5-7 7 7 7M7 12h14',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  sort: 'M8 4v16m-4-4 4 4 4-4M15 5h6m-6 5h4m-4 5h2',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
  close: 'm6 6 12 12M6 18 18 6',
  pause: 'M8 4v16M16 4v16',
  play: 'm6 3 15 9-15 9Z',
  calendar: 'M3 5h18v16H3ZM7 2v6m10-6v6M3 11h18',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  dollar: 'M12 2v20M18 6H9a4 4 0 0 0 0 8h6a3 3 0 0 1 0 6H5',
  edit: 'm15 4 5 5M4 20l5-1L21 7l-5-5L4 14Zm0 0 1-6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  building: 'M4 22V3h16v19M8 7h2m4 0h2M8 11h2m4 0h2M8 15h2m4 0h2M10 22v-3h4v3',
  safe: 'M3 4h18v16H3ZM8 20v2m8-2v2M17 8v8M12 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bitcoin:
    'M8 5h6a3 3 0 0 1 0 6H8m0 0h7a3 3 0 0 1 0 6H8M9 5v12M11 2v3m3-3v3m-3 12v4m3-4v4',
  mountain: 'm2 20 6-8 3 3 5-9 6 14-6-5-3 3-4-3-7 5M16 6V2l5 1-5 2',
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  sword: 'm14 3 7 0 0 7-12 12-7-7Zm0 0 7 7M4 16l-2 2m4 0-3 3m-1-9 10 10',
  chart: 'M4 3v17h17M8 15v-4m5 4V7m5 8V4',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
  flame:
    'M12 3c2 5 7 6 7 11a7 7 0 0 1-14 0c0-3 2-6 4-7 0 3 1 4 2 4 2-2 1-5 1-8Z',
  bolt: 'm13 2-9 12h7l-1 8 10-13h-7Z',
  book: 'M12 5v16M3 3c4 0 6 0 9 2 3-2 5-2 9-2v16c-4 0-6 0-9 2-3-2-5-2-9-2Z',
  wallet: 'M20 8V5H5a2 2 0 0 1 0-4h13M3 3v16a2 2 0 0 0 2 2h15V8Zm17 4h-5v5h5',
  dumbbell: 'm6 6 12 12M3 8l5-5M2 5l3-3m11 19 5-5m-2 6 3-3M4 12l8-8m0 16 8-8',
  footprints:
    'M8 2c1.7 0 2.5 1.8 2.5 4.5S9.5 12 8 12 5.5 9.2 5.5 6.5 6.3 2 8 2ZM6 14h4v1.5a2 2 0 0 1-4 0ZM16.5 8c1.7 0 2.5 1.8 2.5 4.5S18 18 16.5 18 14 15.2 14 12.5 14.8 8 16.5 8ZM14.5 20h4v.5a2 2 0 0 1-4 0Z',
  heart:
    'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20ZM3 12h4l2-3 3 6 2-3h7',
  moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
  trophy:
    'M8 3h8v7a4 4 0 0 1-8 0Zm0 2H3v3a4 4 0 0 0 5 4m8-7h5v3a4 4 0 0 1-5 4m-4 2v6m-4 1h8',
  shield: 'm12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Zm-4 10 3 3 5-6',
  target:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5-1v2',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  check: 'm5 12 4 4L19 6',
  chevron: 'm9 5 7 7-7 7',
  sparkle: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  lock: 'M6 10h12v11H6Zm3 0V6a3 3 0 0 1 6 0v4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  eyeOff:
    'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  upload: 'M12 15V3M7 8l5-5 5 5M4 17v4h16v-4',
  settings:
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  size = 20,
  className = '',
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
