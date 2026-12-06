'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Loader2, Lock } from 'lucide-react';

interface AdminPinGateProps {
  onAuthenticated: () => void;
  onBack?: () => void;
}

export function AdminPinGate({ onAuthenticated, onBack }: AdminPinGateProps) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pin.trim() }),
      });

      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setError(data.error || 'PIN incorrecto');
        setLoading(false);
        return;
      }

      onAuthenticated();
    } catch {
      setError('Error de conexión verificando el PIN.');
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0F0F0F] px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-[#2E2E2E] bg-[#1A1A1A] p-6 sm:p-7 led-glow">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-white/40 bg-[#0F0F0F] led-ring">
          <Lock className="h-6 w-6 text-white" />
        </div>

        <h1 className="text-center font-display text-2xl font-bold tracking-wide text-white">
          Panel del Barbero
        </h1>
        <p className="mt-1.5 text-center text-xs text-neutral-400">
          Ingresa tu PIN de acceso para gestionar la fila
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-pin" className="sr-only">
              PIN de acceso
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="admin-pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                placeholder="PIN (ej. 1234)"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-xl border border-[#2E2E2E] bg-[#0F0F0F] py-3.5 pl-10 pr-4 text-center font-mono text-lg tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:text-neutral-500 outline-none transition focus:border-white/70"
                autoFocus
                required
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-center text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3.5 text-sm font-bold text-[#0F0F0F] shadow-[0_0_20px_rgba(255,255,255,0.2)] transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verificando...</span>
              </>
            ) : (
              <span>Ingresar al Panel</span>
            )}
          </button>
        </form>

        <div className="mt-5 text-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al inicio
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a vista del cliente
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
