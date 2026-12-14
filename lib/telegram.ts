import "server-only";
import { env } from "./env";
import { phoneDigits, SCORES, type Lead } from "./leads";

const BADGE = { hot: "🔥", warm: "🟠", cold: "🔵" } as const;

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function inboxUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.APP_URL || (host ? `https://${host}` : "");
  return base.startsWith("https://") ? `${base.replace(/\/$/, "")}/inbox` : null;
}

export async function notifyNewLead(lead: Lead) {
  const goal = lead.goal.length > 600 ? `${lead.goal.slice(0, 600)}…` : lead.goal;
  const title = lead.score
    ? `${BADGE[lead.score]} <b>${SCORES[lead.score].toUpperCase()} līds</b>`
    : "⚪ <b>Jauns līds</b> (AI vērtējums vēl nav gatavs)";

  const lines = [
    title,
    "",
    `<b>${escape(lead.name)}</b>, ${escape(lead.company)}`,
    `📞 +${phoneDigits(lead.phone)}`,
    `✉️ ${escape(lead.email)}`,
    `🏷 ${escape(lead.industry)}`,
    `💶 ${escape(lead.revenue)} mēnesī`,
    `🎯 ${escape(goal)}`,
  ];
  if (lead.score_reason) lines.push("", `<b>Kāpēc:</b> ${escape(lead.score_reason)}`);
  if (lead.opener) lines.push(`<b>Sāc sarunu:</b> ${escape(lead.opener)}`);

  const url = inboxUrl();
  const buttons = [{ text: "WhatsApp", url: `https://wa.me/${phoneDigits(lead.phone)}` }];
  if (url) buttons.unshift({ text: "Atvērt inbox", url });

  const body = JSON.stringify({
    chat_id: env("TELEGRAM_CHAT_ID"),
    text: lines.join("\n"),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [buttons] },
  });

  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`Telegram ${response.status}: ${await response.text()}`);
      return;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
    }
  }
}
