/**
 * Normaliza un número de celular conservando el prefijo '+' si existe y dígitos.
 */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Extrae solo dígitos para enlaces wa.me y API de WhatsApp Cloud.
 */
export function toWhatsAppDigits(phone: string, defaultCountryCode = '57'): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // Si tiene 10 dígitos (ej. número nacional estándar), anteponer código de país
  if (digits.length === 10 && !digits.startsWith(defaultCountryCode)) {
    return `${defaultCountryCode}${digits}`;
  }
  return digits;
}

export function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function formatTime(isoDate: string | null | undefined): string {
  if (!isoDate) return '--:--';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date
    .toLocaleTimeString('es-ES', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\s*a\.\s*m\./i, ' AM')
    .replace(/\s*p\.\s*m\./i, ' PM');
}

export function formatDateTime(isoDate: string | null | undefined): string {
  if (!isoDate) return '--';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatWaitDuration(minutes: number): string {
  if (minutes <= 0) return 'En breve';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs} h ${mins} min` : `${hrs} h`;
}

export function buildWhatsAppReminderUrl(
  phone: string,
  name: string,
  turnNumber: number,
  defaultCountryCode = '57'
): string {
  const digits = toWhatsAppDigits(phone, defaultCountryCode);
  const message = `Hola ${name}, ya casi te toca tu turno (#${turnNumber}) en la barbería. ¡Ve acercándote!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
