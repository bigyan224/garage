// Minimal Ionicons-style stroke icons (24px viewBox) matching the
// mobile app's @expo/vector-icons set. Keep paths close to Ionicons.
function base(props) {
  return {
    width: 24,
    height: 24,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...props,
  };
}

export function IconHome(props) {
  return (
    <svg {...base(props)}>
      <path d="m3 10.5 9-7 9 7" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}
export function IconSearch(props) {
  return (
    <svg {...base(props)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}
export function IconChart(props) {
  return (
    <svg {...base(props)}>
      <path d="M5 20V10" /><path d="M12 20V4" /><path d="M19 20v-7" />
    </svg>
  );
}
export function IconWallet(props) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function IconSettings(props) {
  // Cog with 8 teeth (Ionicons settings-outline style).
  return (
    <svg {...base(props)}>
      <path d="M10.2 2.6h3.6l.5 3.1 2.4 1.1 2.7-1.3 2.5 2.5-1.6 2.4 1 2.6 2.9 1.1v3.8l-3 1.1-1 2.6 1.5 2.3-2.6 2.6-2.6-1.4-2.5 1.1-.6 3.1H9.7l-.5-3-2.4-1.2-2.7 1.3-2.5-2.5 1.6-2.4-1-2.6L-.1 13.5V9.7l3-1.1 1-2.6L2.4 3.7l2.6-2.6 2.6 1.4 2.6-1.1.6-3Z" transform="translate(0.6 0.4) scale(0.95)" />
      <circle cx="12" cy="12" r="3.1" />
    </svg>
  );
}
export function IconPlus(props) {
  return (
    <svg {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
export function IconCash(props) {
  return (
    <svg {...base(props)}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.2h.01M18 14.8h.01" />
    </svg>
  );
}
export function IconTrending(props) {
  return (
    <svg {...base(props)}>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </svg>
  );
}
export function IconClock(props) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}
export function IconConstruct(props) {
  return (
    <svg {...base(props)}>
      <path d="M14.7 6.3a4.5 4.5 0 0 0-6 5.6L3 17.6V21h3.4l5.7-5.7a4.5 4.5 0 0 0 5.6-6l-3 3-2.1-.6-.6-2.1 3-3Z" />
    </svg>
  );
}
export function IconCart(props) {
  return (
    <svg {...base(props)}>
      <circle cx="9" cy="20" r="1.6" />
      <circle cx="17" cy="20" r="1.6" />
      <path d="M2.5 3h2l2.6 12.4a1 1 0 0 0 1 .6h8.9a1 1 0 0 0 1-.8L19.8 7H6" />
    </svg>
  );
}
export function IconCalendar(props) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}
export function IconBell(props) {
  return (
    <svg {...base(props)}>
      <path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 3h16l-2-3Z" />
      <path d="M10 21a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}
export function IconClose(props) {
  return (
    <svg {...base(props)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}
export function IconCheck(props) {
  return (
    <svg {...base(props)}>
      <path d="m5 13 4 4L19 7" />
    </svg>
  );
}
