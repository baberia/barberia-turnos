import React from 'react';
import { Clock, Lock } from 'lucide-react';

interface ClosedShopViewProps {
  shopName: string;
}

export function ClosedShopView({ shopName }: ClosedShopViewProps) {
  return (
    <div className="w-full rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/90 p-7 text-center shadow-2xl backdrop-blur-md">
      {/* Motivo circular LED apagado / en reposo */}
      <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-[#0F0F0F] shadow-[0_0_24px_rgba(255,255,255,0.08)]">
        <Lock className="h-8 w-8 text-neutral-300" />
      </div>

      <h2 className="font-display text-2xl font-semibold tracking-wide text-white">
        Barbería Cerrada por el momento
      </h2>

      <p className="mt-3 text-sm leading-relaxed text-neutral-300">
        En este momento {shopName} no está recibiendo turnos en línea. Vuelve a
        intentarlo cuando el barbero abra la jornada del día.
      </p>

      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#2E2E2E] bg-[#0F0F0F]/80 px-4 py-2 text-xs text-neutral-400">
        <Clock className="h-3.5 w-3.5 text-neutral-400" />
        <span>Esta pantalla se actualizará automáticamente al abrir</span>
      </div>
    </div>
  );
}
