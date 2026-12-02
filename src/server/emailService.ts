export async function sendEmailViaResend(params: {
  to: string;
  subject: string;
  body: string;
  fromEmail?: string;
  replyTo?: string;
}): Promise<{ ok: boolean; provider: string; messageId?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      provider: 'Resend',
      error: 'Configuration requise : RESEND_API_KEY absent des secrets serveur. Le brouillon est conservé dans le CRM.',
    };
  }

  const from = params.fromEmail || process.env.RESEND_FROM_EMAIL || '3ADev Innovation <onboarding@resend.dev>';
  const html = params.body
    .split('\n')
    .map((line) => `<p style="margin:0 0 12px 0;font-family:sans-serif;font-size:14px;line-height:1.5;color:#191B20;">${escapeHtml(line)}</p>`)
    .join('');

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      text: params.body,
      html,
      reply_to: params.replyTo || 'aryusayi2@gmail.com',
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!resp.ok) {
    return {
      ok: false,
      provider: 'Resend',
      error: data.message || `Erreur fournisseur Resend (HTTP ${resp.status})`,
    };
  }

  return {
    ok: true,
    provider: 'Resend',
    messageId: data.id || '',
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
