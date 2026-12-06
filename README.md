# Studio Barber — Sistema de Turnos y Fila Virtual en Tiempo Real

Aplicación web full-stack mobile-first para gestionar la fila virtual de una barbería en tiempo real, construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + Realtime)** y lista para **Meta WhatsApp Cloud API**.

## Estructura del Proyecto

- `schema.sql` — Esquema SQL completo (tablas `shop_settings`, `clients`, `appointments`, RPC atómica `book_appointment`, políticas RLS y publicación `supabase_realtime`).
- `public/images/barber-bg.jpg` — Fotografía de la barbería usada como fondo en la vista del cliente.
- `src/app/page.tsx` — Vista pública del cliente (`/`) con reconocimiento por celular, cálculo de espera y seguimiento en vivo.
- `src/app/admin/page.tsx` — Panel del barbero (`/admin`) protegido por PIN, con interruptor maestro, configuración de minutos, cola activa, enlaces WhatsApp y KPIs.
- `src/app/api/appointments/route.ts` — Reserva atómica de turnos usando la función RPC `book_appointment`.
- `src/app/api/whatsapp/confirm/route.ts` — Integración con Meta WhatsApp Cloud API (`v21.0`) con fallback silencioso en desarrollo.
- `src/app/api/admin/*` — Endpoints protegidos por cookie HttpOnly firmada (`auth`, `settings`, `appointments/[id]`, `kpis`).

## Puesta en Marcha

1. **Crear proyecto en Supabase** y ejecutar el contenido de `schema.sql` en el **SQL Editor**.
2. **Configurar variables de entorno**: copia `.env.local.example` a `.env.local` y completa tus credenciales:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PIN` (PIN de acceso a `/admin`, por defecto `1234`)
   - Opcional para WhatsApp automático: `WHATSAPP_API_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`
3. **Ejecutar en desarrollo**:
   ```bash
   npm install
   npm run dev
   ```
   - Vista del cliente: `http://localhost:3000/`
   - Panel del barbero: `http://localhost:3000/admin`
