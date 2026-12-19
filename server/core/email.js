/**
 * Optional email reminder sender powered by Resend REST API (zero dependencies).
 * Reminder emails NEVER contain letter content — only the opening link.
 */

const TEMPLATES = {
  tr: {
    subject: 'Dear Future — Mektubunun açılma zamanı geldi',
    heading: 'Mektubun artık açılmaya hazır',
    body: 'Zamanı mühürlediğin mektubun açılış tarihine ulaştı. Aşağıdaki bağlantıyı açıp parolanı girerek mektubunu yalnızca tarayıcında çözebilirsin.',
    cta: 'Mektubu Aç',
    footer: 'Bu e-posta tek seferlik hatırlatma olarak gönderildi. Dear Future mektup içeriğini asla görmez.',
  },
  en: {
    subject: 'Dear Future — Your letter is ready to open',
    heading: 'Your letter is now unlocked',
    body: 'The opening date you chose has arrived. Open the link below and enter your password to decrypt your letter privately inside your browser.',
    cta: 'Open Letter',
    footer: 'Sent as a one-time opening-day reminder. Dear Future never sees your letter content.',
  },
};

export async function sendUnlockReminderEmail({ to, openUrl, lang = 'en', env = process.env }) {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: 'RESEND_NOT_CONFIGURED' };
  }

  const from = env.RESEND_FROM_EMAIL || 'Dear Future <noreply@example.com>';
  const tpl = TEMPLATES[lang] || TEMPLATES.en;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#F6EFE2; color:#3B2A1E; padding:32px 20px;">
      <div style="max-width:520px; margin:0 auto; background:#FBF7F0; border-radius:16px; padding:28px 24px; border:1px solid rgba(59,42,30,0.14);">
        <h1 style="margin:0 0 12px; font-size:22px; color:#3B2A1E;">${escapeHtml(tpl.heading)}</h1>
        <p style="margin:0 0 22px; font-size:15px; line-height:1.6; color:#5D4737;">${escapeHtml(tpl.body)}</p>
        <p style="margin:0 0 24px;">
          <a href="${escapeAttr(openUrl)}" style="display:inline-block; padding:12px 24px; border-radius:999px; background:#B5573A; color:#FFFFFF; text-decoration:none; font-weight:700; font-size:15px;">
            ${escapeHtml(tpl.cta)}
          </a>
        </p>
        <p style="margin:0; font-size:12px; color:#66503F;">${escapeHtml(tpl.footer)}</p>
      </div>
    </div>
  `;

  const text = `${tpl.heading}\n\n${tpl.body}\n\n${openUrl}\n\n${tpl.footer}`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: tpl.subject,
      html,
      text,
    }),
  });

  if (!res.ok) {
    return { sent: false, reason: `RESEND_HTTP_${res.status}` };
  }
  return { sent: true };
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}
