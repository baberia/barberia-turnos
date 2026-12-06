'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  Clock,
  Loader2,
  Phone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatTime, formatWaitDuration, isValidPhone, normalizePhone } from '@/lib/utils';
import type { BookAppointmentResult, Client } from '@/types/database';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';

interface BookingFormProps {
  turnsAhead: number;
  defaultCutMinutes: number;
  onBooked: (booking: BookAppointmentResult) => void;
}

export function BookingForm({
  turnsAhead,
  defaultCutMinutes,
  onBooked,
}: BookingFormProps) {
  const [phoneInput, setPhoneInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'searching' | 'found' | 'new'
  >('idle');
  const [recognizedClient, setRecognizedClient] = useState<Client | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const normalizedPhone = normalizePhone(phoneInput);
  const digitsOnly = normalizedPhone.replace(/\D/g, '');

  // Reconocimiento inteligente de cliente al escribir celular
  useEffect(() => {
    if (digitsOnly.length < 7) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      setLookupStatus('searching');
      try {
        const supabase = getSupabaseBrowserClient();

        // Buscar coincidencia exacta o por últimos 10 dígitos
        const { data: exactMatch } = await supabase
          .from('clients')
          .select('*')
          .eq('phone', normalizedPhone)
          .maybeSingle();

        let matched = exactMatch as Client | null;

        if (!matched && digitsOnly.length >= 10) {
          const tail = digitsOnly.slice(-10);
          const { data: suffixMatches } = await supabase
            .from('clients')
            .select('*')
            .ilike('phone', `%${tail}`)
            .limit(1);
          if (suffixMatches && suffixMatches.length > 0) {
            matched = suffixMatches[0] as Client;
          }
        }

        if (cancelled) return;

        if (matched) {
          setRecognizedClient(matched);
          setNameInput(matched.name);
          setLookupStatus('found');
        } else {
          setRecognizedClient(null);
          setLookupStatus('new');
        }
      } catch {
        if (!cancelled) {
          setRecognizedClient(null);
          setLookupStatus('new');
        }
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [digitsOnly, normalizedPhone]);

  const estimatedWaitMinutes = turnsAhead * defaultCutMinutes;
  const estimatedStartIso = new Date(
    nowMs + estimatedWaitMinutes * 60000
  ).toISOString();

  const isFrequent = recognizedClient ? recognizedClient.total_cuts > 0 : false;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const targetPhone = recognizedClient?.phone || normalizedPhone;

    if (!isValidPhone(targetPhone)) {
      setErrorMsg('Ingresa un número de celular válido (mínimo 7 dígitos).');
      return;
    }

    if (!recognizedClient && nameInput.trim().length < 2) {
      setErrorMsg('Por favor ingresa tu nombre completo para registrarte.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: targetPhone,
          name: recognizedClient ? recognizedClient.name : nameInput.trim(),
        }),
      });

      const payload = await res.json();

      if (!res.ok || !payload.booking) {
        setErrorMsg(payload.error || 'No se pudo confirmar tu turno.');
        setIsSubmitting(false);
        return;
      }

      const booking = payload.booking as BookAppointmentResult;

      // Disparar notificación por WhatsApp Cloud API (con fallback silencioso en dev)
      fetch('/api/whatsapp/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: booking.client_phone,
          name: booking.client_name,
          turnNumber: booking.turn_number,
          estimatedStartTime: booking.estimated_start_time,
          turnsAhead: booking.turns_ahead,
          waitMinutes: booking.wait_minutes,
        }),
      }).catch(() => {
        // Silencioso para no interrumpir la experiencia del cliente
      });

      onBooked(booking);
    } catch {
      setErrorMsg('Error de conexión. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/90 p-4 sm:p-6 shadow-2xl backdrop-blur-md led-glow">
      {/* Vista previa de fila actual */}
      <div className="mb-5 grid grid-cols-3 rounded-xl border border-[#2E2E2E] bg-[#0F0F0F]/85 py-2.5 sm:py-3 text-center">
        <div className="flex min-w-0 flex-col items-center justify-between px-1.5">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400">
            <Users className="h-3 w-3 shrink-0" />
            <span className="truncate">Delante</span>
          </div>
          <span className="mt-1 text-base sm:text-lg font-bold tabular-nums text-white whitespace-nowrap">
            {turnsAhead}
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-center justify-between border-x border-[#2E2E2E] px-1.5">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400">
            <Clock className="h-3 w-3 shrink-0" />
            <span className="truncate">Espera</span>
          </div>
          <span className="mt-1 text-base sm:text-lg font-bold tabular-nums text-white whitespace-nowrap">
            {formatWaitDuration(estimatedWaitMinutes)}
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-center justify-between px-1.5">
          <span className="truncate text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-400">
            Hora est.
          </span>
          <span className="mt-1 text-base sm:text-lg font-bold tabular-nums text-white whitespace-nowrap">
            {formatTime(estimatedStartIso)}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Campo de Celular */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
            <label
              htmlFor="client-phone"
              className="text-xs font-medium uppercase tracking-wider text-neutral-300"
            >
              Número de celular
            </label>

            {lookupStatus === 'searching' && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                Buscando...
              </span>
            )}

            {lookupStatus === 'found' && recognizedClient && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isFrequent
                    ? 'border border-white/40 bg-white/15 text-white shadow-[0_0_12px_rgba(255,255,255,0.2)]'
                    : 'border border-[#2E2E2E] bg-[#0F0F0F] text-neutral-300'
                }`}
              >
                {isFrequent ? (
                  <>
                    <Award className="h-3 w-3" />
                    Cliente Frecuente ({recognizedClient.total_cuts})
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3" />
                    Cliente Nuevo
                  </>
                )}
              </span>
            )}

            {lookupStatus === 'new' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#2E2E2E] bg-[#0F0F0F] px-2.5 py-0.5 text-[11px] font-medium text-neutral-300">
                <Sparkles className="h-3 w-3" />
                Cliente Nuevo
              </span>
            )}
          </div>

          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              id="client-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Ej: 300 123 4567"
              value={phoneInput}
              onChange={(e) => {
                const next = e.target.value;
                setPhoneInput(next);
                setErrorMsg(null);
                if (next.replace(/\D/g, '').length < 7) {
                  setLookupStatus('idle');
                  setRecognizedClient(null);
                }
              }}
              className="w-full rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] py-3.5 pl-10 pr-4 text-base text-white placeholder-neutral-500 outline-none transition focus:border-white/70 focus:shadow-[0_0_15px_rgba(255,255,255,0.12)]"
              required
            />
          </div>
        </div>

        {/* Nombre: autocompletado si existe o habilitado para registro si es nuevo */}
        {(lookupStatus === 'found' || lookupStatus === 'new') && (
          <div className="transition-all">
            <label
              htmlFor="client-name"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-neutral-300"
            >
              {lookupStatus === 'found'
                ? 'Cliente reconocido'
                : 'Tu nombre completo'}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="client-name"
                type="text"
                autoComplete="name"
                placeholder="Ej: Carlos Mendoza"
                value={nameInput}
                readOnly={lookupStatus === 'found'}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setErrorMsg(null);
                }}
                className={`w-full rounded-xl border py-3.5 pl-10 pr-4 text-base outline-none transition ${
                  lookupStatus === 'found'
                    ? 'border-white/25 bg-[#0F0F0F]/70 text-white font-medium'
                    : 'border-[#2E2E2E] bg-[#0F0F0F] text-white placeholder-neutral-500 focus:border-white/70 focus:shadow-[0_0_15px_rgba(255,255,255,0.12)]'
                }`}
                required={lookupStatus === 'new'}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Botón principal inspirado en la barra inferior del afiche */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="group flex w-full items-center justify-center gap-2.5 sm:gap-3 rounded-full border border-white/25 bg-white px-4 py-3.5 sm:px-6 sm:py-4 text-sm sm:text-base font-bold text-[#0F0F0F] shadow-[0_0_24px_rgba(255,255,255,0.25)] transition hover:scale-[1.01] hover:bg-neutral-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Reservando turno...</span>
            </>
          ) : (
            <>
              <span>Reserva tu turno ahora</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366] text-white whatsapp-glow transition group-hover:scale-105">
                <WhatsAppIcon className="h-4 w-4" />
              </span>
            </>
          )}
        </button>

        <p className="text-center text-[11px] text-neutral-400">
          Recibirás confirmación con tu número de turno y seguimiento en vivo.
        </p>
      </form>
    </div>
  );
}
