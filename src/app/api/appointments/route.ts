import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { isValidPhone, normalizePhone } from '@/lib/utils';
import type { BookAppointmentResult } from '@/types/database';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      phone?: string;
      name?: string;
    };

    const phone = normalizePhone(body.phone || '');
    const name = (body.name || '').trim();

    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { error: 'Ingresa un número de celular válido.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();

    const { data, error } = await supabase.rpc('book_appointment', {
      p_phone: phone,
      p_name: name,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || 'No se pudo reservar el turno.' },
        { status: 400 }
      );
    }

    const row = Array.isArray(data)
      ? (data[0] as BookAppointmentResult | undefined)
      : (data as BookAppointmentResult | null);

    if (!row) {
      return NextResponse.json(
        { error: 'Respuesta inesperada al reservar el turno.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ booking: row }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error interno del servidor';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
