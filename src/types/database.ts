export type AppointmentStatus =
  | 'waiting'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ShopSettings {
  id: number;
  is_open: boolean;
  default_cut_minutes: number;
  session_started_at: string;
  last_opened_date: string;
  updated_at: string;
}

export interface Client {
  id: string;
  phone: string;
  name: string;
  total_cuts: number;
  created_at: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  turn_number: number;
  status: AppointmentStatus;
  estimated_start_time: string | null;
  started_at: string | null;
  completed_at: string | null;
  duration_minutes: number | null;
  created_at: string;
}

export interface AppointmentWithClient extends Appointment {
  clients: Client;
}

export interface BookAppointmentResult {
  appointment_id: string;
  client_id: string;
  client_name: string;
  client_phone: string;
  client_total_cuts: number;
  turn_number: number;
  estimated_start_time: string;
  turns_ahead: number;
  wait_minutes: number;
}

export interface AdminKPIs {
  cutsToday: number;
  cutsThisWeek: number;
  cutsAllTime: number;
  avgDurationMinutes: number | null;
  topClients: Pick<Client, 'id' | 'name' | 'phone' | 'total_cuts'>[];
  recentHistory: {
    id: string;
    turn_number: number;
    completed_at: string;
    duration_minutes: number | null;
    client_name: string;
    client_phone: string;
  }[];
}
