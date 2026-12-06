import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { recalculateWaitingTimes } from '@/lib/queue-service';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { ShopSettings } from '@/types/database';

function getLocalTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      is_open?: boolean;
      default_cut_minutes?: number;
      reset_day?: boolean;
    };

    const supabase = getSupabaseServerClient();

    const { data: current, error: fetchError } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (fetchError || !current) {
      return NextResponse.json(
        { error: 'No se encontró la configuración del local' },
        { status: 404 }
      );
    }

    const currentSettings = current as ShopSettings;
    const todayDate = getLocalTodayDate();
    const updates: Partial<ShopSettings> = {};

    if (typeof body.is_open === 'boolean') {
      updates.is_open = body.is_open;

      // Al abrir un nuevo día (o si se solicita reset explícito), reiniciar contador diario
      const isNewDay = currentSettings.last_opened_date !== todayDate;
      if (body.is_open && (isNewDay || body.reset_day)) {
        updates.session_started_at = new Date().toISOString();
        updates.last_opened_date = todayDate;

        // Cancelar turnos huérfanos de sesiones anteriores para mantener la cola limpia
        await supabase
          .from('appointments')
          .update({ status: 'cancelled' })
          .lt('created_at', updates.session_started_at)
          .in('status', ['waiting', 'in_progress']);
      }
    } else if (body.reset_day) {
      const resetAt = new Date().toISOString();
      updates.session_started_at = resetAt;
      updates.last_opened_date = todayDate;

      await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .lt('created_at', resetAt)
        .in('status', ['waiting', 'in_progress']);
    }

    if (typeof body.default_cut_minutes === 'number') {
      const clamped = Math.min(
        180,
        Math.max(5, Math.round(body.default_cut_minutes))
      );
      updates.default_cut_minutes = clamped;
    }

    const { data: updated, error: updateError } = await supabase
      .from('shop_settings')
      .update(updates)
      .eq('id', 1)
      .select('*')
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: updateError?.message || 'Error actualizando configuración' },
        { status: 400 }
      );
    }

    const updatedSettings = updated as ShopSettings;

    if (typeof body.default_cut_minutes === 'number') {
      await recalculateWaitingTimes(supabase, updatedSettings);
    }

    return NextResponse.json({ settings: updatedSettings });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error interno del servidor';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
