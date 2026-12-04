import React from 'react';

const SOCIAL_LINKS = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@DJSIMTONY',
    href: 'https://www.instagram.com/DJSIMTONY/',
    accentClass:
      'hover:border-pink-400/50 hover:shadow-[0_6px_22px_rgba(236,72,153,0.28)]',
    iconColorClass: 'text-pink-400'
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@DJSIMTONY',
    href: 'https://www.youtube.com/@DJSIMTONY',
    accentClass:
      'hover:border-red-400/55 hover:shadow-[0_6px_22px_rgba(239,68,68,0.28)]',
    iconColorClass: 'text-red-400'
  },
  {
    id: 'soundcloud',
    label: 'SoundCloud',
    handle: '@DJSIMTONY',
    href: 'https://soundcloud.com/djsimtony',
    accentClass:
      'hover:border-orange-400/55 hover:shadow-[0_6px_22px_rgba(249,115,22,0.28)]',
    iconColorClass: 'text-orange-400'
  }
] as const;

function SocialBrandIcon({ id }: { id: (typeof SOCIAL_LINKS)[number]['id'] }) {
  if (id === 'instagram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M11.56 8.87V17h8.76c1.46-.03 2.68-1.22 2.68-2.68 0-1.44-1.15-2.62-2.59-2.67-.28-2.32-2.25-4.12-4.65-4.12-1.74 0-3.25.95-4.05 2.36-.05.09-.1.19-.15.29v-1.31zm-1.45 1.19v6.94H8.65v-6.37c.44-.27.93-.47 1.46-.57zM7.2 11.4v5.6H5.75v-5.3c.45-.18.94-.28 1.45-.3zm-2.9.65v4.95H2.85v-4.27c.42-.37.9-.61 1.45-.68zm-2.9 1.6v3.35H1v-2.46c.1-.35.23-.65.4-.89z" />
    </svg>
  );
}

export const SocialDock: React.FC = () => {
  return (
    <nav
      aria-label="DJSIMTONY Social Channels"
      className="pointer-events-none fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 px-3 sm:bottom-5 sm:gap-2.5"
    >
      {SOCIAL_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={`${item.label} (${item.handle})`}
          className={`stage-glass-surface pointer-events-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[11px] font-semibold text-white/90 transition duration-200 touch-manipulation hover:-translate-y-0.5 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8] sm:gap-2 sm:px-3.5 sm:text-xs ${item.accentClass}`}
        >
          <span className={item.iconColorClass}>
            <SocialBrandIcon id={item.id} />
          </span>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  );
};
