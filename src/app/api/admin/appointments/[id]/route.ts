import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { recalculateWaitingTimes } from '@/lib/queue-service';
import { getSupabaseServerClient } from '@/lib/supabase/server';

type ActionType = 'start' | 'complete' | 'cancel';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { action?: ActionType };
    const action = body.action;

    if (!action || !['start', 'complete', 'cancel'].includes(action)) {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();

    const { data: appointment, error: fetchError } = await supabase
      .from('appointments')
      .select('*, clients(*)')
      .eq('id', id)
      .single();

    if (fetchError || !appointment) {
      return NextResponse.json(
        { error: 'Turno no encontrado' },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();

    if (action === 'start') {
      if (appointment.status !== 'waiting') {
        return NextResponse.json(
          { error: 'Solo se pueden iniciar turnos en espera' },
          { status: 400 }
        );
      }

      const { data: inProgressList } = await supabase
        .from('appointments')
        .select('id')
        .eq('status', 'in_progress')
        .limit(1);

      if (inProgressList && inProgressList.length > 0) {
        return NextResponse.json(
          {
            error:
              'Ya hay un cliente en silla. Finaliza o cancela el corte actual primero.',
          },
          { status: 409 }
        );
      }

      const { error: updateError } = await supabase
        .from('appointments')
        .update({
          status: 'in_progress',
          started_at: nowIso,
        })
        .eq('id', id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 400 }
        );
      }
    } else if (action === 'complete') {
      if (
        appointment.status !== 'in_progress' &&
        appointment.status !== 'waiting'
      ) {
        return NextResponse.json(
          { error: 'El turno ya fue cerrado previamente' },
          { status: 400 }
        );
      }

      const startedTime = appointment.started_at
        ? new Date(appointment.started_at).getTime()
        : Date.now();
      const durationMinutes = Math.max(
        1,
        Math.round((Date.now() - startedTime) / 60000)
      );

      const { error: updateError } = await supabase
        .from('appointments')
        .update({
          status: 'completed',
          started_at: appointment.started_at || nowIso,
          completed_at: nowIso,
          duration_minutes: durationMinutes,
        })
        .eq('id', id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 400 }
        );
      }

      const currentCuts =
        (appointment.clients as { total_cuts?: number } | null)?.total_cuts ?? 0;

      await supabase
        .from('clients')
        .update({ total_cuts: currentCuts + 1 })
        .eq('id', appointment.client_id);
    } else if (action === 'cancel') {
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 400 }
        );
      }
    }

    await recalculateWaitingTimes(supabase);

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error interno del servidor';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
