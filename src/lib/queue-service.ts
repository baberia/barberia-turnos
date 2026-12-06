import type { SupabaseClient } from '@supabase/supabase-js';
import type { ShopSettings } from '@/types/database';

/**
 * Recalcula `estimated_start_time` para todos los turnos en estado `waiting`
 * de la sesión activa usando `default_cut_minutes` y el corte `in_progress` actual.
 */
export async function recalculateWaitingTimes(
  supabase: SupabaseClient,
  settings?: ShopSettings
): Promise<void> {
  let activeSettings = settings;
  if (!activeSettings) {
    const { data, error } = await supabase
      .from('shop_settings')
      .select('*')
      .eq('id', 1)
      .single();
    if (error || !data) return;
    activeSettings = data as ShopSettings;
  }

  const { data: activeAppointments, error: apptError } = await supabase
    .from('appointments')
    .select('id, status, started_at, turn_number')
    .gte('created_at', activeSettings.session_started_at)
    .in('status', ['in_progress', 'waiting'])
    .order('turn_number', { ascending: true });

  if (apptError || !activeAppointments) return;

  const now = Date.now();
  const inProgress = activeAppointments.find((a) => a.status === 'in_progress');
  const waitingList = activeAppointments.filter((a) => a.status === 'waiting');

  let baseDelayMinutes = 0;
  if (inProgress) {
    if (inProgress.started_at) {
      const elapsedMinutes = Math.max(
        0,
        Math.round((now - new Date(inProgress.started_at).getTime()) / 60000)
      );
      baseDelayMinutes = Math.max(
        2,
        activeSettings.default_cut_minutes - elapsedMinutes
      );
    } else {
      baseDelayMinutes = activeSettings.default_cut_minutes;
    }
  }

  await Promise.all(
    waitingList.map((appt, index) => {
      const offsetMinutes =
        baseDelayMinutes + index * activeSettings.default_cut_minutes;
      const estimatedStart = new Date(
        now + offsetMinutes * 60000
      ).toISOString();

      return supabase
        .from('appointments')
        .update({ estimated_start_time: estimatedStart })
        .eq('id', appt.id);
    })
  );
}
