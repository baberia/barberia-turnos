'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Clock,
  ExternalLink,
  ListOrdered,
  Loader2,
  LogOut,
  Power,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import type {
  AdminKPIs,
  AppointmentWithClient,
  ShopSettings,
} from '@/types/database';
import { ShopStatusBadge } from '@/components/ui/ShopStatusBadge';
import { AdminPinGate } from '@/components/admin/AdminPinGate';
import { QueueManager } from '@/components/admin/QueueManager';
import { KpiDashboard } from '@/components/admin/KpiDashboard';

const QUICK_MINUTES = [20, 25, 30, 45];

interface AdminDashboardProps {
  onBack?: () => void;
}

export function AdminDashboard({ onBack }: AdminDashboardProps = {}) {
  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || 'Studio Barber';
  const configured = isSupabaseConfigured();

  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [appointments, setAppointments] = useState<AppointmentWithClient[]>([]);
  const [kpis, setKpis] = useState<AdminKPIs | null>(null);
  const [loadingData, setLoadingData] = useState(configured);
  const [loadingKpis, setLoadingKpis] = useState(false);

  const [cutMinutesInput, setCutMinutesInput] = useState<number>(30);
  const [savingSettings, setSavingSettings] = useState(false);
  const [busyAppointmentId, setBusyAppointmentId] = useState<string | null>(
    null
  );
  const [toastError, setToastError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'queue' | 'kpis'>('queue');

  // Verificar sesión existente
  useEffect(() => {
    fetch('/api/admin/auth')
      .then((res) => res.json())
      .then((data) => {
        setAuthenticated(Boolean(data.authenticated));
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadKPIs = useCallback(async () => {
    if (!authenticated || !configured) return;
    try {
      const res = await fetch('/api/admin/kpis');
      if (res.ok) {
        const data = await res.json();
        setKpis(data.kpis ?? null);
      }
    } finally {
      setLoadingKpis(false);
    }
  }, [authenticated, configured]);

  const loadQueue = useCallback(async () => {
    if (!authenticated || !configured) return;

    const supabase = getSupabaseBrowserClient();

    const { data: settingsData } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (settingsData) {
      const s = settingsData as ShopSettings;
      setSettings(s);
      setCutMinutesInput(s.default_cut_minutes);

      const { data: apptsData } = await supabase
        .from('appointments')
        .select('*, clients(*)')
        .gte('created_at', s.session_started_at)
        .in('status', ['in_progress', 'waiting'])
        .order('turn_number', { ascending: true });

      if (apptsData) {
        setAppointments(apptsData as AppointmentWithClient[]);
      }
    }

    setLoadingData(false);
  }, [authenticated, configured]);

  useEffect(() => {
    if (!authenticated) return;

    const timer = setTimeout(() => {
      void loadQueue();
      void loadKPIs();
    }, 0);

    if (!configured) {
      return () => clearTimeout(timer);
    }
    const supabase = getSupabaseBrowserClient();

    const channel = supabase
      .channel('admin-barber-queue')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shop_settings' },
        () => {
          void loadQueue();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments' },
        () => {
          void loadQueue();
          void loadKPIs();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'clients' },
        () => {
          void loadQueue();
          void loadKPIs();
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [authenticated, configured, loadKPIs, loadQueue]);

  const inProgress = useMemo(
    () => appointments.find((a) => a.status === 'in_progress') ?? null,
    [appointments]
  );

  const waitingList = useMemo(
    () => appointments.filter((a) => a.status === 'waiting'),
    [appointments]
  );

  async function handleToggleShop() {
    if (!settings || savingSettings) return;
    setSavingSettings(true);
    setToastError(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_open: !settings.is_open }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'Error cambiando el estado del local');
      } else if (data.settings) {
        setSettings(data.settings);
        await loadQueue();
      }
    } catch {
      setToastError('Error de red actualizando el local');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResetDay() {
    if (savingSettings) return;
    const confirmed = window.confirm(
      '¿Reiniciar la fila y el contador de turnos a #1 para un nuevo día?'
    );
    if (!confirmed) return;

    setSavingSettings(true);
    setToastError(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset_day: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'No se pudo reiniciar la fila');
      } else {
        await loadQueue();
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleUpdateMinutes(minutes: number) {
    const clamped = Math.min(180, Math.max(5, Math.round(minutes)));
    setCutMinutesInput(clamped);
    setSavingSettings(true);
    setToastError(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ default_cut_minutes: clamped }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'No se pudo actualizar el tiempo');
      } else if (data.settings) {
        setSettings(data.settings);
        await loadQueue();
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAppointmentAction(
    id: string,
    action: 'start' | 'complete' | 'cancel'
  ) {
    setBusyAppointmentId(id);
    setToastError(null);
    try {
      const res = await fetch(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'No se pudo actualizar el turno');
      } else {
        await Promise.all([loadQueue(), loadKPIs()]);
      }
    } catch {
      setToastError('Error de conexión procesando el turno');
    } finally {
      setBusyAppointmentId(null);
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F0F0F]">
        <Loader2 className="h-7 w-7 animate-spin text-white" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminPinGate
        onAuthenticated={() => setAuthenticated(true)}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#0F0F0F] text-white">
      {/* Barra superior */}
      <header className="sticky top-0 z-20 border-b border-[#2E2E2E] bg-[#0F0F0F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-3 sm:px-4 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/40 bg-[#1A1A1A] shadow-[0_0_14px_rgba(255,255,255,0.2)]">
              <Scissors className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-bold tracking-wide text-white sm:text-lg">
                {shopName} · Admin
              </h1>
              <div className="mt-0.5">
                <ShopStatusBadge
                  isOpen={Boolean(settings?.is_open)}
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E2E] bg-[#1A1A1A] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-neutral-300 transition hover:border-white/30 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Vista Cliente</span>
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E2E] bg-[#1A1A1A] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-neutral-300 transition hover:border-white/30 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Vista Cliente</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E2E] bg-[#1A1A1A] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-neutral-300 transition hover:border-red-500/40 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 sm:space-y-6 px-3.5 py-4 sm:px-4 sm:py-6">
        {!configured && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            Configura <code className="text-white">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
            y las claves de Supabase en <code className="text-white">.env.local</code>{' '}
            para operar la cola en vivo.
          </div>
        )}

        {toastError && (
          <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="ml-4 font-semibold text-white underline"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Controles maestros: Interruptor Abrir/Cerrar + Tiempo por corte */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Interruptor Maestro */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              <div className="min-w-0">
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                  Interruptor Maestro
                </span>
                <h2 className="mt-1 text-base sm:text-lg font-bold text-white">
                  {settings?.is_open
                    ? 'Recepción de turnos activa'
                    : 'Barbería cerrada al público'}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Al abrir un nuevo día, el contador de turnos inicia en #1.
                </p>
              </div>

              <button
                type="button"
                disabled={savingSettings || !settings}
                onClick={handleToggleShop}
                aria-pressed={Boolean(settings?.is_open)}
                className={`relative flex h-11 w-20 sm:h-12 sm:w-24 shrink-0 items-center rounded-full border p-1 transition-all duration-300 disabled:opacity-50 ${
                  settings?.is_open
                    ? 'border-[#25D366] bg-[#25D366]/20 whatsapp-glow'
                    : 'border-[#2E2E2E] bg-[#0F0F0F]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-transform duration-300 ${
                    settings?.is_open
                      ? 'translate-x-9 sm:translate-x-12 bg-[#25D366] text-[#0F0F0F]'
                      : 'translate-x-0 bg-neutral-700 text-neutral-200'
                  }`}
                >
                  <Power className="h-4 w-4" />
                </span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2E2E2E] pt-3">
              <span className="text-[11px] text-neutral-400">
                Sesión actual:{' '}
                {settings?.last_opened_date || 'Sin iniciar'}
              </span>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleResetDay}
                className="inline-flex items-center gap-1.5 text-xs text-neutral-300 transition hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar contador (#1)
              </button>
            </div>
          </div>

          {/* Configuración Rápida de Tiempo por Corte */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                  Configuración Rápida
                </span>
                <h2 className="mt-1 flex items-center gap-2 text-base sm:text-lg font-bold text-white">
                  <Clock className="h-4 w-4 shrink-0 text-white" />
                  <span className="truncate">Tiempo por corte</span>
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-white/25 bg-[#0F0F0F] px-3 py-1 font-mono text-xs sm:text-sm font-bold text-white">
                {settings?.default_cut_minutes ?? 30} min
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid grid-cols-4 gap-2 sm:flex sm:items-center">
                {QUICK_MINUTES.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleUpdateMinutes(mins)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      settings?.default_cut_minutes === mins
                        ? 'border-white bg-white text-[#0F0F0F]'
                        : 'border-[#2E2E2E] bg-[#0F0F0F] text-neutral-300 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={cutMinutesInput}
                  onChange={(e) =>
                    setCutMinutesInput(Number(e.target.value) || 5)
                  }
                  aria-label="Minutos por corte"
                  className="w-20 rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] px-2.5 py-2 text-center font-mono text-xs text-white outline-none focus:border-white/60"
                />
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => handleUpdateMinutes(cutMinutesInput)}
                  className="flex-1 sm:flex-initial rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white hover:text-[#0F0F0F]"
                >
                  Aplicar
                </button>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-neutral-400">
              Al modificar este valor se recalculan en vivo los tiempos de toda
              la fila.
            </p>
          </div>
        </section>

        {/* Tabs de navegación */}
        <div className="grid grid-cols-2 gap-2 border-b border-[#2E2E2E] pb-3 sm:flex">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-3 sm:px-4 py-2.5 sm:py-2 text-xs font-semibold transition ${
              activeTab === 'queue'
                ? 'bg-white text-[#0F0F0F] shadow-[0_0_16px_rgba(255,255,255,0.2)]'
                : 'border border-[#2E2E2E] bg-[#1A1A1A] text-neutral-300 hover:text-white'
            }`}
          >
            <ListOrdered className="h-4 w-4 shrink-0" />
            <span>Cola Activa ({waitingList.length + (inProgress ? 1 : 0)})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kpis')}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-3 sm:px-4 py-2.5 sm:py-2 text-xs font-semibold transition ${
              activeTab === 'kpis'
                ? 'bg-white text-[#0F0F0F] shadow-[0_0_16px_rgba(255,255,255,0.2)]'
                : 'border border-[#2E2E2E] bg-[#1A1A1A] text-neutral-300 hover:text-white'
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span>Métricas y KPIs</span>
          </button>
        </div>

        {/* Contenido según pestaña */}
        {loadingData ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        ) : activeTab === 'queue' ? (
          <QueueManager
            inProgress={inProgress}
            waitingList={waitingList}
            busyId={busyAppointmentId}
            onAction={handleAppointmentAction}
          />
        ) : (
          <KpiDashboard kpis={kpis} loading={loadingKpis} />
        )}
      </main>
    </div>
  );
}
