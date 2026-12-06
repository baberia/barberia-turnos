'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Loader2,
  Scissors,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import { formatWaitDuration } from '@/lib/utils';
import type {
  AppointmentWithClient,
  BookAppointmentResult,
  ShopSettings,
} from '@/types/database';
import { ShopStatusBadge } from '@/components/ui/ShopStatusBadge';
import { ClosedShopView } from '@/components/client/ClosedShopView';
import { BookingForm } from '@/components/client/BookingForm';
import { LiveQueueTracker } from '@/components/client/LiveQueueTracker';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

const STORAGE_APPT_KEY = 'barberia_active_appointment_id';
const STORAGE_AHEAD_KEY = 'barberia_initial_turns_ahead';

export function ClientQueueApp() {
  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || 'Studio Barber';
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = useState(configured);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [sessionAppointments, setSessionAppointments] = useState<
    AppointmentWithClient[]
  >([]);
  const [trackedAppointmentId, setTrackedAppointmentId] = useState<
    string | null
  >(null);
  const [initialTurnsAhead, setInitialTurnsAhead] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'landing' | 'client' | 'barber'>(
    'landing'
  );

  const loadState = useCallback(async () => {
    if (!configured) return;

    const supabase = getSupabaseBrowserClient();

    const { data: settingsData } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (!settingsData) {
      setLoading(false);
      return;
    }

    const activeSettings = settingsData as ShopSettings;
    setSettings(activeSettings);

    const { data: apptsData } = await supabase
      .from('appointments')
      .select('*, clients(*)')
      .gte('created_at', activeSettings.session_started_at)
      .order('turn_number', { ascending: true });

    if (apptsData) {
      setSessionAppointments(apptsData as AppointmentWithClient[]);
    }

    setLoading(false);
  }, [configured]);

  // Cargar turno guardado + estado inicial + suscripción a Supabase Realtime
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        const savedId = window.localStorage.getItem(STORAGE_APPT_KEY);
        const savedAhead = window.localStorage.getItem(STORAGE_AHEAD_KEY);
        if (savedId) {
          setTrackedAppointmentId(savedId);
          setViewMode('client');
        }
        if (savedAhead) setInitialTurnsAhead(Number(savedAhead) || 0);
      }
      void loadState();
    }, 0);

    if (!configured) {
      return () => clearTimeout(timer);
    }
    const supabase = getSupabaseBrowserClient();

    const channel = supabase
      .channel('public-barber-queue')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shop_settings' },
        () => {
          void loadState();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments' },
        () => {
          void loadState();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'clients' },
        () => {
          void loadState();
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [configured, loadState]);

  const activeQueue = useMemo(
    () =>
      sessionAppointments.filter(
        (a) => a.status === 'waiting' || a.status === 'in_progress'
      ),
    [sessionAppointments]
  );

  const currentInChair = useMemo(
    () => sessionAppointments.find((a) => a.status === 'in_progress') ?? null,
    [sessionAppointments]
  );

  const trackedAppointment = useMemo(() => {
    if (!trackedAppointmentId) return null;
    return (
      sessionAppointments.find((a) => a.id === trackedAppointmentId) ?? null
    );
  }, [sessionAppointments, trackedAppointmentId]);

  const turnsAheadForTracker = useMemo(() => {
    if (!trackedAppointment) return 0;
    return activeQueue.filter(
      (a) =>
        a.id !== trackedAppointment.id &&
        a.turn_number < trackedAppointment.turn_number
    ).length;
  }, [activeQueue, trackedAppointment]);

  function handleBooked(booking: BookAppointmentResult) {
    setTrackedAppointmentId(booking.appointment_id);
    setInitialTurnsAhead(booking.turns_ahead);
    setViewMode('client');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_APPT_KEY, booking.appointment_id);
      window.localStorage.setItem(
        STORAGE_AHEAD_KEY,
        String(booking.turns_ahead)
      );
    }
    loadState();
  }

  function handleResetBooking() {
    setTrackedAppointmentId(null);
    setInitialTurnsAhead(0);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_APPT_KEY);
      window.localStorage.removeItem(STORAGE_AHEAD_KEY);
    }
  }

  if (viewMode === 'barber') {
    return <AdminDashboard onBack={() => setViewMode('landing')} />;
  }

  const estimatedWaitNow =
    activeQueue.length * (settings?.default_cut_minutes ?? 30);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#0F0F0F]">
      {/* Imagen de fondo de la barbería con overlay oscuro manteniendo silla y luces LED */}
      <div
        className="fixed inset-0 bg-cover bg-[center_35%] md:bg-[center_45%] bg-no-repeat"
        style={{ backgroundImage: "url('/images/barber-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        aria-hidden="true"
      />

      {/* Contenido Mobile-First */}
      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-md sm:max-w-lg flex-col justify-between px-3.5 py-4 sm:px-6 sm:py-8">
        {/* Header con estado arriba a la izquierda y acceso discreto de Barbero arriba a la derecha */}
        <header className="flex flex-col items-center text-center">
          <div className="mb-4 flex w-full items-center justify-between gap-2">
            <ShopStatusBadge isOpen={Boolean(settings?.is_open)} />
            <div className="flex items-center gap-2">
              {viewMode === 'client' && !trackedAppointment && (
                <button
                  type="button"
                  onClick={() => setViewMode('landing')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#2E2E2E] bg-[#1A1A1A]/85 px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-white/30 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Inicio</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('barber')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2E2E2E] bg-[#1A1A1A]/85 px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-white/30 hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Barbero</span>
              </button>
            </div>
          </div>

          <div className="mb-1.5 inline-flex max-w-full items-center gap-2 text-[11px] uppercase tracking-[0.22em] sm:tracking-[0.28em] text-neutral-300">
            <Scissors className="h-3.5 w-3.5 shrink-0 text-white" />
            <span className="truncate">{shopName}</span>
          </div>

          <h1 className="font-display text-[26px] font-bold leading-tight tracking-wide text-white drop-shadow-[0_0_18px_rgba(255,255,255,0.25)] sm:text-4xl">
            SISTEMA DE TURNOS
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-200">
            Atención personalizada sin esperas
          </p>
        </header>

        {/* Cuerpo principal */}
        <main className="my-5 sm:my-6 flex flex-1 flex-col items-center justify-center">
          {!configured ? (
            <div className="w-full rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/90 p-6 text-center backdrop-blur-md">
              <p className="text-sm font-semibold text-white">
                Configuración de Supabase pendiente
              </p>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                Agrega <code className="text-white">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                y <code className="text-white">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
                en <code className="text-white">.env.local</code> y ejecuta{' '}
                <code className="text-white">schema.sql</code> en Supabase.
              </p>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/85 px-8 py-10 backdrop-blur-md">
              <Loader2 className="h-7 w-7 animate-spin text-white" />
              <span className="text-xs uppercase tracking-widest text-neutral-300">
                Conectando fila en vivo...
              </span>
            </div>
          ) : viewMode === 'landing' && !trackedAppointment ? (
            <div className="w-full rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A]/90 p-6 sm:p-7 text-center shadow-2xl backdrop-blur-md led-glow">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/80 bg-[#0F0F0F] led-ring animate-led-pulse">
                <Scissors className="h-8 w-8 text-white" />
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-white">
                Tu turno en tiempo real
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                Pide tu turno desde el celular sin hacer fila y mira en vivo
                cuando sea tu momento de pasar a la silla.
              </p>

              {settings?.is_open ? (
                <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-[#2E2E2E] bg-[#0F0F0F]/90 px-4 py-2 text-xs text-neutral-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-white" />
                    <strong className="text-white">{activeQueue.length}</strong>{' '}
                    en fila
                  </span>
                  <span className="text-neutral-600">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-white" />
                    {activeQueue.length === 0
                      ? 'Sin espera'
                      : `~${formatWaitDuration(estimatedWaitNow)}`}
                  </span>
                </div>
              ) : (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#2E2E2E] bg-[#0F0F0F]/90 px-4 py-2 text-xs text-neutral-400">
                  <span>Barbería cerrada por el momento</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setViewMode('client')}
                className="group mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-white/25 bg-white px-6 py-4 text-base font-bold text-[#0F0F0F] shadow-[0_0_24px_rgba(255,255,255,0.28)] transition hover:scale-[1.01] hover:bg-neutral-100 active:scale-[0.99]"
              >
                <span>Soy cliente</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          ) : !settings?.is_open && !trackedAppointment ? (
            <ClosedShopView shopName={shopName} />
          ) : trackedAppointment ? (
            <LiveQueueTracker
              myAppointment={trackedAppointment}
              currentInChairTurn={currentInChair?.turn_number ?? null}
              turnsAhead={turnsAheadForTracker}
              initialTurnsAhead={initialTurnsAhead}
              defaultCutMinutes={settings?.default_cut_minutes ?? 30}
              onResetBooking={handleResetBooking}
            />
          ) : (
            <BookingForm
              turnsAhead={activeQueue.length}
              defaultCutMinutes={settings?.default_cut_minutes ?? 30}
              onBooked={handleBooked}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="text-center text-[11px] text-neutral-400">
          <span>Fila virtual actualizada en tiempo real</span>
        </footer>
      </div>
    </div>
  );
}
