// Finds the chat the bot should write to and saves it into .env.local.
// First send any message to your bot (or add it to a group), then run:
//   node scripts/telegram-chat-id.mjs
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../.env.local", import.meta.url);
const text = readFileSync(file, "utf8");
const token = text.match(/^TELEGRAM_BOT_TOKEN=(.+)$/m)?.[1].trim();
if (!token) throw new Error("TELEGRAM_BOT_TOKEN is empty in .env.local");

const { ok, result, description } = await fetch(`https://api.telegram.org/bot${token}/getUpdates`).then((r) => r.json());
if (!ok) throw new Error(`Telegram: ${description}`);
const chat = result.map((u) => (u.message ?? u.my_chat_member)?.chat).filter(Boolean).at(-1);
if (!chat) throw new Error("No messages yet: open your bot in Telegram, press Start, then run this again");

writeFileSync(file, text.replace(/^TELEGRAM_CHAT_ID=.*$/m, `TELEGRAM_CHAT_ID=${chat.id}`));
console.log(`Saved chat "${chat.title ?? chat.first_name ?? chat.id}"`);
