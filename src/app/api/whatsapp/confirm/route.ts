import { NextResponse } from 'next/server';
import { formatTime, toWhatsAppDigits } from '@/lib/utils';

interface ConfirmPayload {
  phone?: string;
  name?: string;
  turnNumber?: number;
  estimatedStartTime?: string | null;
  turnsAhead?: number;
  waitMinutes?: number;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ConfirmPayload;
    const { phone, name, turnNumber, estimatedStartTime, waitMinutes } = body;

    if (!phone || !turnNumber) {
      return NextResponse.json(
        { ok: false, error: 'Faltan datos requeridos (phone, turnNumber)' },
        { status: 400 }
      );
    }

    const token = process.env.WHATSAPP_API_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const defaultCountryCode =
      process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '57';
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
    const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || 'Barbería';

    const recipient = toWhatsAppDigits(phone, defaultCountryCode);
    const estimatedTimeFormatted = formatTime(estimatedStartTime);

    // Fallback silencioso en modo desarrollo si no existen credenciales de Meta
    if (!token || !phoneNumberId) {
      if (process.env.NODE_ENV !== 'production') {
        console.info('[WhatsApp Dev Fallback]', {
          to: recipient,
          name,
          turnNumber,
          estimatedTimeFormatted,
          waitMinutes,
        });
      }
      return NextResponse.json({
        ok: true,
        mode: 'dev_fallback',
        delivered: false,
        message:
          'Credenciales de WhatsApp Cloud API no configuradas; fallback silencioso ejecutado.',
      });
    }

    const endpoint = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;

    const payload = templateName
      ? {
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'es' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: name || 'Cliente' },
                  { type: 'text', text: `#${turnNumber}` },
                  { type: 'text', text: estimatedTimeFormatted },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipient,
          type: 'text',
          text: {
            preview_url: false,
            body:
              `¡Hola ${name || 'Cliente'}! Tu turno en *${shopName}* ha sido confirmado.\n\n` +
              `💈 *Turno:* #${turnNumber}\n` +
              `🕒 *Hora estimada:* ${estimatedTimeFormatted}\n` +
              (typeof waitMinutes === 'number'
                ? `⏳ *Espera aproximada:* ${waitMinutes} min\n\n`
                : '\n') +
              `Sigue tu turno en vivo desde el enlace de la barbería. ¡Te esperamos!`,
          },
        };

    const metaResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const metaData = await metaResponse.json();

    if (!metaResponse.ok) {
      console.error('[WhatsApp Cloud API Error]', metaData);
      return NextResponse.json(
        {
          ok: false,
          mode: 'whatsapp_cloud_api',
          delivered: false,
          error: metaData?.error?.message || 'Error enviando WhatsApp',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: 'whatsapp_cloud_api',
      delivered: true,
      messageId: metaData?.messages?.[0]?.id ?? null,
    });
  } catch (error) {
    console.error('[WhatsApp Confirm Exception]', error);
    // Fallback silencioso para no bloquear la experiencia del cliente
    return NextResponse.json({
      ok: true,
      mode: 'silent_fallback',
      delivered: false,
    });
  }
}
