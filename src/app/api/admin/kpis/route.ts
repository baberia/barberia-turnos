import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { AdminKPIs } from '@/types/database';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const supabase = getSupabaseServerClient();

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).toISOString();

    // Lunes de la semana actual
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const startOfWeekDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - diffToMonday
    );
    const startOfWeek = startOfWeekDate.toISOString();

    const [
      todayRes,
      weekRes,
      allTimeRes,
      durationsRes,
      topClientsRes,
      historyRes,
    ] = await Promise.all([
      supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed')
        .gte('completed_at', startOfToday),
      supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed')
        .gte('completed_at', startOfWeek),
      supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed'),
      supabase
        .from('appointments')
        .select('duration_minutes')
        .eq('status', 'completed')
        .not('duration_minutes', 'is', null)
        .gt('duration_minutes', 0)
        .limit(500),
      supabase
        .from('clients')
        .select('id, name, phone, total_cuts')
        .gt('total_cuts', 0)
        .order('total_cuts', { ascending: false })
        .limit(5),
      supabase
        .from('appointments')
        .select('id, turn_number, completed_at, duration_minutes, clients(name, phone)')
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(12),
    ]);

    const durations = (durationsRes.data || [])
      .map((r) => r.duration_minutes as number)
      .filter((n) => typeof n === 'number' && n > 0);

    const avgDurationMinutes =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null;

    const recentHistory = (historyRes.data || []).map((row) => {
      const clientObj = row.clients as unknown as {
        name?: string;
        phone?: string;
      } | null;
      return {
        id: row.id as string,
        turn_number: row.turn_number as number,
        completed_at: row.completed_at as string,
        duration_minutes: row.duration_minutes as number | null,
        client_name: clientObj?.name || 'Cliente',
        client_phone: clientObj?.phone || '',
      };
    });

    const kpis: AdminKPIs = {
      cutsToday: todayRes.count ?? 0,
      cutsThisWeek: weekRes.count ?? 0,
      cutsAllTime: allTimeRes.count ?? 0,
      avgDurationMinutes,
      topClients: (topClientsRes.data || []) as AdminKPIs['topClients'],
      recentHistory,
    };

    return NextResponse.json({ kpis });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error calculando métricas';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
