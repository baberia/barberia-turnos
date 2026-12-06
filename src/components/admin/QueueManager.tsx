'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Play,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { buildWhatsAppReminderUrl, formatTime } from '@/lib/utils';
import type { AppointmentWithClient } from '@/types/database';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';

interface QueueManagerProps {
  inProgress: AppointmentWithClient | null;
  waitingList: AppointmentWithClient[];
  busyId: string | null;
  onAction: (id: string, action: 'start' | 'complete' | 'cancel') => void;
}

function ElapsedTimer({ startedAt }: { startedAt: string | null }) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const startMs = new Date(startedAt).getTime();

    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  return (
    <span className="font-mono text-sm font-semibold text-white">
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
}

function ClientTypeBadge({ totalCuts }: { totalCuts: number }) {
  if (totalCuts > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
        <Award className="h-3 w-3" />
        Frecuente ({totalCuts})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#2E2E2E] bg-[#0F0F0F] px-2.5 py-0.5 text-[11px] font-medium text-neutral-300">
      <Sparkles className="h-3 w-3" />
      Nuevo
    </span>
  );
}

export function QueueManager({
  inProgress,
  waitingList,
  busyId,
  onAction,
}: QueueManagerProps) {
  return (
    <div className="space-y-6">
      {/* Turno actual en silla */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-300">
            <Scissors className="h-4 w-4 text-white" />
            En silla ahora
          </h2>
          {inProgress && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-xs text-white">
              <Clock className="h-3 w-3" />
              <ElapsedTimer startedAt={inProgress.started_at} />
            </span>
          )}
        </div>

        {inProgress ? (
          <div className="rounded-2xl border border-white/40 bg-[#1A1A1A] p-4 sm:p-5 led-glow">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/80 bg-[#0F0F0F] font-display text-xl font-bold text-white led-ring">
                  #{inProgress.turn_number}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base sm:text-lg font-bold text-white">
                      {inProgress.clients?.name}
                    </h3>
                    <ClientTypeBadge
                      totalCuts={inProgress.clients?.total_cuts ?? 0}
                    />
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-neutral-400">
                    {inProgress.clients?.phone} · Inicio:{' '}
                    {formatTime(inProgress.started_at)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busyId === inProgress.id}
                onClick={() => onAction(inProgress.id, 'complete')}
                className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#0F0F0F] shadow-[0_0_18px_rgba(255,255,255,0.2)] transition hover:bg-neutral-200 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Finalizar Corte
              </button>

              <button
                type="button"
                disabled={busyId === inProgress.id}
                onClick={() => onAction(inProgress.id, 'cancel')}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] px-4 py-3 text-sm font-medium text-neutral-300 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
                Cancelar / No asistió
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#2E2E2E] bg-[#1A1A1A]/50 p-6 text-center">
            <p className="text-sm text-neutral-400">
              No hay ningún cliente en la silla en este momento.
            </p>
            {waitingList.length > 0 && (
              <p className="mt-1 text-xs text-neutral-500">
                Presiona <strong className="text-white">Iniciar Corte</strong>{' '}
                en el siguiente turno de la fila.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Cola de clientes en espera */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-300">
            Fila en espera ({waitingList.length})
          </h2>
        </div>

        {waitingList.length === 0 ? (
          <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-8 text-center">
            <p className="text-sm text-neutral-400">
              No hay clientes esperando turno en la cola.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {waitingList.map((item, idx) => {
              const clientName = item.clients?.name || 'Cliente';
              const clientPhone = item.clients?.phone || '';
              const waUrl = buildWhatsAppReminderUrl(
                clientPhone,
                clientName,
                item.turn_number
              );
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-[#1A1A1A] p-4 transition ${
                    idx === 0
                      ? 'border-white/30 shadow-[0_0_18px_rgba(255,255,255,0.08)]'
                      : 'border-[#2E2E2E]'
                  }`}
                >
                  <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/30 bg-[#0F0F0F] font-display text-lg font-bold text-white">
                        #{item.turn_number}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-base font-semibold text-white">
                            {clientName}
                          </span>
                          <ClientTypeBadge
                            totalCuts={item.clients?.total_cuts ?? 0}
                          />
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-400">
                          <span className="font-mono">{clientPhone}</span>
                          <span>·</span>
                          <span>
                            Est. {formatTime(item.estimated_start_time)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Acciones por turno */}
                    <div className="grid grid-cols-3 items-center gap-2 md:flex md:shrink-0">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Avisar por WhatsApp"
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-2.5 py-2 text-xs font-bold text-[#0F0F0F] whatsapp-glow transition hover:brightness-110 md:px-3.5"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        disabled={isBusy || Boolean(inProgress)}
                        onClick={() => onAction(item.id, 'start')}
                        title={
                          inProgress
                            ? 'Finaliza el corte actual antes de iniciar otro'
                            : 'Iniciar corte'
                        }
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-[#0F0F0F] transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40 md:px-3.5"
                      >
                        <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                        <span>Iniciar</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAction(item.id, 'cancel')}
                        title="Cancelar / No asistió"
                        className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] px-2.5 py-2 text-xs font-medium text-neutral-300 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-50 md:px-3"
                      >
                        <X className="h-3.5 w-3.5 shrink-0" />
                        <span>Cancelar</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
