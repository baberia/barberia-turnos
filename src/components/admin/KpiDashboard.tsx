'use client';

import React from 'react';
import {
  Award,
  CalendarDays,
  Clock,
  History,
  Scissors,
  TrendingUp,
} from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import type { AdminKPIs } from '@/types/database';

interface KpiDashboardProps {
  kpis: AdminKPIs | null;
  loading: boolean;
}

export function KpiDashboard({ kpis, loading }: KpiDashboardProps) {
  if (loading && !kpis) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-24 animate-pulse rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]"
          />
        ))}
      </div>
    );
  }

  if (!kpis) {
    return (
      <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-6 text-center text-sm text-neutral-400">
        No se pudieron cargar las métricas en este momento.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Tarjetas de KPIs principales */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Cortes Hoy</span>
            <Scissors className="h-4 w-4 shrink-0 text-white" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
            {kpis.cutsToday}
          </p>
        </div>

        <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Esta Semana</span>
            <CalendarDays className="h-4 w-4 shrink-0 text-white" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
            {kpis.cutsThisWeek}
          </p>
        </div>

        <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Histórico</span>
            <TrendingUp className="h-4 w-4 shrink-0 text-white" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
            {kpis.cutsAllTime}
          </p>
        </div>

        <div className="rounded-2xl border border-white/25 bg-[#1A1A1A] p-3.5 sm:p-4 led-glow">
          <div className="flex items-center justify-between text-xs text-neutral-300">
            <span>Prom. Real</span>
            <Clock className="h-4 w-4 shrink-0 text-white" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
            {kpis.avgDurationMinutes !== null
              ? `${kpis.avgDurationMinutes}m`
              : '--'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top 5 clientes más frecuentes */}
        <section className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-5">
          <h3 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-300">
            <Award className="h-4 w-4 text-white" />
            Top 5 Clientes Frecuentes
          </h3>

          {kpis.topClients.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              Aún no hay clientes con cortes completados.
            </p>
          ) : (
            <div className="space-y-2.5">
              {kpis.topClients.map((client, idx) => (
                <div
                  key={client.id}
                  className="flex items-center justify-between rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        idx === 0
                          ? 'bg-white text-[#0F0F0F] shadow-[0_0_12px_rgba(255,255,255,0.45)]'
                          : 'border border-[#2E2E2E] bg-[#1A1A1A] text-neutral-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {client.name}
                      </p>
                      <p className="font-mono text-[11px] text-neutral-400">
                        {client.phone}
                      </p>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">
                    {client.total_cuts}{' '}
                    {client.total_cuts === 1 ? 'corte' : 'cortes'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Historial reciente de cortes */}
        <section className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-5">
          <h3 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-300">
            <History className="h-4 w-4 text-white" />
            Historial Reciente
          </h3>

          {kpis.recentHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              Aún no hay cortes finalizados registrados.
            </p>
          ) : (
            <div className="space-y-2">
              {kpis.recentHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">
                      #{entry.turn_number} · {entry.client_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-400">
                      {formatDateTime(entry.completed_at)}
                    </p>
                  </div>
                  <span className="ml-2 shrink-0 rounded-lg border border-[#2E2E2E] bg-[#1A1A1A] px-2.5 py-1 font-mono text-xs text-neutral-200">
                    {entry.duration_minutes !== null
                      ? `${entry.duration_minutes} min`
                      : '--'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
