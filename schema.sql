-- ============================================================================
-- BARBERIA TURNOS - Esquema SQL Completo para Supabase (PostgreSQL + Realtime)
-- ============================================================================
-- Ejecuta este script completo en el SQL Editor de tu proyecto en Supabase.
-- ============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Tipo ENUM para el estado de los turnos
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'appointment_status') THEN
    CREATE TYPE public.appointment_status AS ENUM (
      'waiting',
      'in_progress',
      'completed',
      'cancelled'
    );
  END IF;
END $$;

-- 3. Tabla: shop_settings (Configuración global del local - registro único id=1)
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_open BOOLEAN NOT NULL DEFAULT FALSE,
  default_cut_minutes INTEGER NOT NULL DEFAULT 30 CHECK (default_cut_minutes BETWEEN 5 AND 180),
  session_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_opened_date DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insertar configuración inicial si no existe
INSERT INTO public.shop_settings (id, is_open, default_cut_minutes)
VALUES (1, TRUE, 30)
ON CONFLICT (id) DO NOTHING;

-- 4. Tabla: clients (Directorio y fidelidad de clientes)
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  total_cuts INTEGER NOT NULL DEFAULT 0 CHECK (total_cuts >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_phone ON public.clients (phone);
CREATE INDEX IF NOT EXISTS idx_clients_total_cuts ON public.clients (total_cuts DESC);

-- 5. Tabla: appointments (Cola diaria e historial de cortes)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL CHECK (turn_number > 0),
  status public.appointment_status NOT NULL DEFAULT 'waiting',
  estimated_start_time TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_status ON public.appointments (status);
CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON public.appointments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_client_id ON public.appointments (client_id);

-- 6. Trigger para actualizar updated_at en shop_settings
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shop_settings_updated_at ON public.shop_settings;
CREATE TRIGGER trg_shop_settings_updated_at
BEFORE UPDATE ON public.shop_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 7. Función atómica para reservar turno (calcula turn_number secuencial diario y hora estimada)
CREATE OR REPLACE FUNCTION public.book_appointment(
  p_phone TEXT,
  p_name TEXT
)
RETURNS TABLE (
  appointment_id UUID,
  client_id UUID,
  client_name TEXT,
  client_phone TEXT,
  client_total_cuts INTEGER,
  turn_number INTEGER,
  estimated_start_time TIMESTAMPTZ,
  turns_ahead INTEGER,
  wait_minutes INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.shop_settings%ROWTYPE;
  v_client public.clients%ROWTYPE;
  v_clean_phone TEXT;
  v_clean_name TEXT;
  v_next_turn INTEGER;
  v_ahead INTEGER;
  v_wait_minutes INTEGER;
  v_est_start TIMESTAMPTZ;
  v_appt_id UUID;
BEGIN
  v_clean_phone := regexp_replace(trim(p_phone), '[^0-9+]', '', 'g');
  v_clean_name := trim(p_name);

  IF length(regexp_replace(v_clean_phone, '[^0-9]', '', 'g')) < 7 THEN
    RAISE EXCEPTION 'Número de celular inválido';
  END IF;

  SELECT * INTO v_settings
  FROM public.shop_settings
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND OR v_settings.is_open = FALSE THEN
    RAISE EXCEPTION 'La barbería se encuentra cerrada por el momento';
  END IF;

  -- Buscar o crear cliente
  SELECT * INTO v_client
  FROM public.clients
  WHERE phone = v_clean_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    IF length(v_clean_name) < 2 THEN
      RAISE EXCEPTION 'Ingresa tu nombre para registrarte';
    END IF;

    INSERT INTO public.clients (phone, name, total_cuts)
    VALUES (v_clean_phone, v_clean_name, 0)
    RETURNING * INTO v_client;
  ELSE
    -- Si el cliente ya existe y ya tiene un turno activo en esta sesión, devolver error controlado
    IF EXISTS (
      SELECT 1
      FROM public.appointments a
      WHERE a.client_id = v_client.id
        AND a.created_at >= v_settings.session_started_at
        AND a.status IN ('waiting', 'in_progress')
    ) THEN
      RAISE EXCEPTION 'Ya tienes un turno activo en la fila';
    END IF;
  END IF;

  -- Turno secuencial de la sesión/día actual
  SELECT COALESCE(MAX(a.turn_number), 0) + 1
  INTO v_next_turn
  FROM public.appointments a
  WHERE a.created_at >= v_settings.session_started_at;

  -- Turnos delante (waiting + in_progress)
  SELECT COUNT(*)::INTEGER
  INTO v_ahead
  FROM public.appointments a
  WHERE a.created_at >= v_settings.session_started_at
    AND a.status IN ('waiting', 'in_progress');

  v_wait_minutes := v_ahead * v_settings.default_cut_minutes;
  v_est_start := NOW() + make_interval(mins => v_wait_minutes);

  INSERT INTO public.appointments (
    client_id,
    turn_number,
    status,
    estimated_start_time
  )
  VALUES (
    v_client.id,
    v_next_turn,
    'waiting',
    v_est_start
  )
  RETURNING id INTO v_appt_id;

  RETURN QUERY
  SELECT
    v_appt_id,
    v_client.id,
    v_client.name,
    v_client.phone,
    v_client.total_cuts,
    v_next_turn,
    v_est_start,
    v_ahead,
    v_wait_minutes;
END;
$$;

-- 8. Políticas de Seguridad (RLS)
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Lectura pública para la vista en tiempo real (Realtime + estado del local + cola)
DROP POLICY IF EXISTS "Public read shop_settings" ON public.shop_settings;
CREATE POLICY "Public read shop_settings"
  ON public.shop_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read clients" ON public.clients;
CREATE POLICY "Public read clients"
  ON public.clients FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read appointments" ON public.appointments;
CREATE POLICY "Public read appointments"
  ON public.appointments FOR SELECT
  TO anon, authenticated
  USING (true);

-- Permitir inserciones controladas desde clientes públicos (complementado por RPC book_appointment)
DROP POLICY IF EXISTS "Public insert clients" ON public.clients;
CREATE POLICY "Public insert clients"
  ON public.clients FOR INSERT
  TO anon, authenticated
  WITH CHECK (total_cuts = 0);

DROP POLICY IF EXISTS "Public insert appointments" ON public.appointments;
CREATE POLICY "Public insert appointments"
  ON public.appointments FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'waiting');

-- Permisos explícitos de tabla y esquema para proyectos nuevos de Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.shop_settings, public.clients, public.appointments TO anon, authenticated;
GRANT INSERT ON public.clients, public.appointments TO anon, authenticated;
GRANT ALL PRIVILEGES ON public.shop_settings, public.clients, public.appointments TO service_role;

-- Permitir ejecución de la función RPC de reserva al rol anon, authenticated y service_role
GRANT EXECUTE ON FUNCTION public.book_appointment(TEXT, TEXT) TO anon, authenticated, service_role;

-- Nota: Las mutaciones administrativas (abrir/cerrar local, iniciar/finalizar/cancelar turnos,
-- actualizar tiempos) se ejecutan desde los Route Handlers de Next.js (/api/admin/*)
-- utilizando SUPABASE_SERVICE_ROLE_KEY (que omite RLS de forma segura en el servidor).

-- 9. Activación de Supabase Realtime (REPLICA IDENTITY FULL + publicación)
ALTER TABLE public.shop_settings REPLICA IDENTITY FULL;
ALTER TABLE public.clients REPLICA IDENTITY FULL;
ALTER TABLE public.appointments REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_settings;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'clients'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clients;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'appointments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
  END IF;
END $$;
