import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function getSupabaseServerClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceOrAnonKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !serviceOrAnonKey) {
    throw new Error(
      'Faltan credenciales de Supabase (NEXT_PUBLIC_SUPABASE_URL y clave) en .env.local'
    );
  }

  return createClient(url, serviceOrAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
