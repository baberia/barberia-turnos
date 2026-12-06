import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

export const metadata: Metadata = {
  title: 'Panel del Barbero — Administración de Fila y Métricas',
  description:
    'Control de apertura, cola en vivo, recordatorios por WhatsApp y KPIs del local.',
};

export default function AdminPage() {
  return <AdminDashboard />;
}
