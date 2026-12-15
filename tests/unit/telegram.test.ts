import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notifyNewLead } from "@/lib/telegram";
import { makeLead } from "../helpers/lead";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "bot-token");
  vi.stubEnv("TELEGRAM_CHAT_ID", "42");
  vi.stubEnv("APP_URL", "https://inbox.example.com");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
  fetchMock.mockResolvedValue({ ok: true, text: async () => "" });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.useRealTimers());

/** The message that was sent to Telegram. */
function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call];
  return { url: url as string, body: JSON.parse(init.body as string) };
}

describe("Telegram notification", () => {
  it("goes to the configured bot and chat", async () => {
    await notifyNewLead(makeLead());
    const { url, body } = sent();
    expect(url).toBe("https://api.telegram.org/botbot-token/sendMessage");
    expect(body.chat_id).toBe("42");
    expect(body.parse_mode).toBe("HTML");
  });

  it("shows the rating, the contact details, the reason and the opener", async () => {
    await notifyNewLead(
      makeLead({
        score: "hot",
        score_reason: "Konkrēts mērķis.",
        opener: "Labdien, Jāni!",
        phone: "20000001",
        goal: "40 pieprasījumi",
      }),
    );
    const { text } = sent().body;
    expect(text).toContain("🔥 <b>KARSTS līds</b>");
    expect(text).toContain("<b>Jānis Bērziņš</b>, SIA Baltijas Mēbeles");
    expect(text).toContain("📞 +37120000001");
    expect(text).toContain("✉️ janis@example.com");
    expect(text).toContain("40 pieprasījumi");
    expect(text).toContain("<b>Kāpēc:</b> Konkrēts mērķis.");
    expect(text).toContain("<b>Sāc sarunu:</b> Labdien, Jāni!");
  });

  it.each([
    ["hot", "🔥", "KARSTS"],
    ["warm", "🟠", "SILTS"],
    ["cold", "🔵", "AUKSTS"],
  ] as const)("marks a %s lead", async (score, badge, label) => {
    await notifyNewLead(makeLead({ score }));
    expect(sent().body.text).toContain(`${badge} <b>${label} līds</b>`);
  });

  it("is sent even before the AI has an answer", async () => {
    await notifyNewLead(makeLead({ score: null }));
    const { text } = sent().body;
    expect(text).toContain("Jauns līds");
    expect(text).toContain("AI vērtējums vēl nav gatavs");
    expect(text).not.toContain("Kāpēc");
  });

  it("cannot be broken by HTML typed into the form", async () => {
    await notifyNewLead(makeLead({ name: "<b>Hack</b> & Co", goal: "<script>alert(1)</script>" }));
    const { text } = sent().body;
    expect(text).toContain("&lt;b&gt;Hack&lt;/b&gt; &amp; Co");
    expect(text).toContain("&lt;script&gt;");
    expect(text).not.toContain("<script>");
  });

  it("shortens a very long goal", async () => {
    await notifyNewLead(makeLead({ goal: "x".repeat(1500) }));
    const { text } = sent().body;
    expect(text).toContain(`${"x".repeat(600)}…`);
    expect(text).not.toContain("x".repeat(601));
  });

  it("has buttons for the inbox and WhatsApp", async () => {
    await notifyNewLead(makeLead({ phone: "+371 20000001" }));
    expect(sent().body.reply_markup.inline_keyboard[0]).toEqual([
      { text: "Atvērt inbox", url: "https://inbox.example.com/inbox" },
      { text: "WhatsApp", url: "https://wa.me/37120000001" },
    ]);
  });

  it("takes the inbox address from the Vercel production domain when APP_URL is not set", async () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "my-app.vercel.app");
    await notifyNewLead(makeLead());
    expect(sent().body.reply_markup.inline_keyboard[0][0].url).toBe("https://my-app.vercel.app/inbox");
  });

  it("leaves out the inbox button when there is no https address, because Telegram rejects those", async () => {
    vi.stubEnv("APP_URL", "http://localhost:3000");
    await notifyNewLead(makeLead());
    expect(sent().body.reply_markup.inline_keyboard[0].map((button: { text: string }) => button.text)).toEqual(["WhatsApp"]);
  });

  describe("when Telegram is slow or down", () => {
    beforeEach(() => vi.useFakeTimers());

    it("tries again and succeeds", async () => {
      fetchMock.mockRejectedValueOnce(new Error("network")).mockRejectedValueOnce(new Error("network"));
      const result = notifyNewLead(makeLead());
      await vi.advanceTimersByTimeAsync(3000);
      await expect(result).resolves.toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it("counts an error response as a failure", async () => {
      fetchMock.mockResolvedValueOnce({ ok: false, status: 502, text: async () => "bad gateway" });
      const result = notifyNewLead(makeLead());
      await vi.advanceTimersByTimeAsync(3000);
      await expect(result).resolves.toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("gives up after three attempts", async () => {
      fetchMock.mockRejectedValue(new Error("down"));
      const result = notifyNewLead(makeLead());
      const failure = expect(result).rejects.toThrow("down");
      await vi.advanceTimersByTimeAsync(3000);
      await failure;
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
  });
});
