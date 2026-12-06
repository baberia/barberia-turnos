import React from 'react';

interface ShopStatusBadgeProps {
  isOpen: boolean;
  size?: 'sm' | 'md';
}

export function ShopStatusBadge({
  isOpen,
  size = 'md',
}: ShopStatusBadgeProps) {
  const padding = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs';

  if (isOpen) {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full border border-[#25D366]/40 bg-[#25D366]/15 font-medium tracking-wide text-[#25D366] ${padding}`}
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#25D366] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#25D366]" />
        </span>
        Local Abierto
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-[#2E2E2E] bg-[#1A1A1A] font-medium tracking-wide text-neutral-400 ${padding}`}
    >
      <span className="h-2 w-2 rounded-full bg-neutral-500" />
      Local Cerrado
    </span>
  );
}
