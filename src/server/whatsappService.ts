export async function sendWhatsAppCloudMessage(params: {
  toE164Digits: string;
  messageText: string;
}): Promise<{ ok: boolean; messageId?: string; error?: string; configRequired?: boolean }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return {
      ok: false,
      configRequired: true,
      error: 'Configuration requise : WHATSAPP_ACCESS_TOKEN et WHATSAPP_PHONE_NUMBER_ID absents. Utilisez le lien direct wa.me.',
    };
  }

  const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: params.toE164Digits.replace(/\D/g, ''),
      type: 'text',
      text: { body: params.messageText },
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  };

  if (!resp.ok) {
    return {
      ok: false,
      error: data.error?.message || `Erreur WhatsApp Cloud API (HTTP ${resp.status})`,
    };
  }

  return {
    ok: true,
    messageId: data.messages?.[0]?.id || '',
  };
}
