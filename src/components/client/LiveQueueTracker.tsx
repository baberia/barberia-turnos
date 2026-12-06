'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Radio,
  Scissors,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { formatTime, formatWaitDuration } from '@/lib/utils';
import type { AppointmentWithClient } from '@/types/database';

interface LiveQueueTrackerProps {
  myAppointment: AppointmentWithClient;
  currentInChairTurn: number | null;
  turnsAhead: number;
  initialTurnsAhead: number;
  defaultCutMinutes: number;
  onResetBooking: () => void;
}

export function LiveQueueTracker({
  myAppointment,
  currentInChairTurn,
  turnsAhead,
  initialTurnsAhead,
  defaultCutMinutes,
  onResetBooking,
}: LiveQueueTrackerProps) {
  const isWaiting = myAppointment.status === 'waiting';
  const isInProgress = myAppointment.status === 'in_progress';
  const isCompleted = myAppointment.status === 'completed';
  const isCancelled = myAppointment.status === 'cancelled';

  const isFrequent = myAppointment.clients?.total_cuts > 0;

  // Cálculo de barra de progreso visual
  let progressPercent = 0;
  if (isInProgress || isCompleted) {
    progressPercent = 100;
  } else if (isWaiting) {
    const baseline = Math.max(initialTurnsAhead, turnsAhead, 1);
    if (turnsAhead === 0) {
      progressPercent = 90;
    } else {
      progressPercent = Math.min(
        90,
        Math.max(12, Math.round(((baseline - turnsAhead + 0.3) / baseline) * 85))
      );
    }
  }

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const dynamicWaitMinutes = turnsAhead * defaultCutMinutes;
  const estimatedIso =
    myAppointment.estimated_start_time ||
    new Date(nowMs + dynamicWaitMinutes * 60000).toISOString();

  return (
    <div className="w-full space-y-4">
      <div className="rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/90 p-4 sm:p-6 shadow-2xl backdrop-blur-md led-glow">
        {/* Encabezado en vivo */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-neutral-300">
            <Radio className="h-3.5 w-3.5 animate-pulse text-white" />
            <span>Seguimiento en vivo</span>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isFrequent
                ? 'border border-white/40 bg-white/15 text-white'
                : 'border border-[#2E2E2E] bg-[#0F0F0F] text-neutral-300'
            }`}
          >
            {isFrequent ? (
              <>
                <Award className="h-3 w-3" />
                Cliente Frecuente
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" />
                Cliente Nuevo
              </>
            )}
          </span>
        </div>

        {/* Estado principal según estatus del turno */}
        {isInProgress && (
          <div className="mb-5 rounded-xl border border-white/50 bg-white/10 p-4 text-center led-ring">
            <Scissors className="mx-auto mb-1.5 h-6 w-6 text-white" />
            <p className="font-display text-lg font-bold tracking-wide text-white">
              ¡Es tu turno! Pasa a la silla
            </p>
            <p className="mt-1 text-xs text-neutral-200">
              {myAppointment.clients?.name}, el barbero te está atendiendo ahora.
            </p>
          </div>
        )}

        {isCompleted && (
          <div className="mb-5 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 p-4 text-center">
            <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-[#25D366]" />
            <p className="font-display text-lg font-bold text-white">
              ¡Corte finalizado!
            </p>
            <p className="mt-1 text-xs text-neutral-300">
              Gracias por visitarnos, {myAppointment.clients?.name}. Llevas{' '}
              <strong className="text-white">
                {myAppointment.clients?.total_cuts ?? 1}
              </strong>{' '}
              {(myAppointment.clients?.total_cuts ?? 1) === 1
                ? 'corte'
                : 'cortes'}{' '}
              con nosotros.
            </p>
          </div>
        )}

        {isCancelled && (
          <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-center">
            <XCircle className="mx-auto mb-1.5 h-6 w-6 text-red-400" />
            <p className="font-display text-lg font-bold text-white">
              Turno cancelado
            </p>
            <p className="mt-1 text-xs text-neutral-300">
              Este turno fue cancelado o expiró. Puedes solicitar un nuevo turno
              cuando gustes.
            </p>
          </div>
        )}

        {/* Espejo LED circular con "Tu turno: #Y" */}
        <div className="my-4 flex flex-col items-center">
          <div className="relative flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-white/85 bg-[#0F0F0F]/95 led-ring animate-led-pulse">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-neutral-400">
              Tu turno
            </span>
            <span className="mt-0.5 font-display text-4xl font-bold tracking-tight text-white">
              #{myAppointment.turn_number}
            </span>
            <span className="mt-1 max-w-[110px] truncate text-xs text-neutral-300">
              {myAppointment.clients?.name}
            </span>
          </div>
        </div>

        {/* Métricas en tiempo real */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="flex flex-col justify-between rounded-xl border border-[#2E2E2E] bg-[#0F0F0F]/90 p-3 sm:p-3.5 text-center">
            <span className="block text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400">
              Turno actual en silla
            </span>
            <span className="mt-1.5 block font-display text-2xl font-bold tabular-nums text-white">
              {currentInChairTurn !== null ? `#${currentInChairTurn}` : '--'}
            </span>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#2E2E2E] bg-[#0F0F0F]/90 p-3 sm:p-3.5 text-center">
            <span className="block text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400">
              Turnos delante de ti
            </span>
            <span className="mt-1.5 block font-display text-2xl font-bold tabular-nums text-white">
              {isWaiting ? turnsAhead : 0}
            </span>
          </div>
        </div>

        {/* Barra de progreso visual */}
        {!isCancelled && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-neutral-300">
              <span>Progreso en la fila</span>
              <span className="font-mono text-white">{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#2E2E2E] bg-[#0F0F0F]">
              <div
                className="h-full rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.7)] transition-all duration-700 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Hora estimada y espera */}
        {isWaiting && (
          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[#2E2E2E] bg-[#0F0F0F]/80 px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex items-center gap-2 text-neutral-300">
              <Clock className="h-4 w-4 shrink-0 text-white" />
              <span>
                Espera aprox:{' '}
                <strong className="text-white">
                  {formatWaitDuration(dynamicWaitMinutes)}
                </strong>
              </span>
            </div>
            <div className="text-neutral-300 sm:text-right">
              Hora est:{' '}
              <strong className="text-white">{formatTime(estimatedIso)}</strong>
            </div>
          </div>
        )}

        {(isCompleted || isCancelled) && (
          <button
            type="button"
            onClick={onResetBooking}
            className="mt-5 w-full rounded-full bg-white py-3.5 text-sm font-bold text-[#0F0F0F] shadow-[0_0_20px_rgba(255,255,255,0.2)] transition hover:bg-neutral-200"
          >
            Reservar otro turno
          </button>
        )}
      </div>

      {isWaiting && (
        <div className="text-center">
          <button
            type="button"
            onClick={onResetBooking}
            className="text-xs text-neutral-400 underline-offset-4 transition hover:text-white hover:underline"
          >
            Consultar o reservar con otro número
          </button>
        </div>
      )}
    </div>
  );
}
