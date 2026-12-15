// Checks a running site without logging in and without creating any lead.
// Usage: node scripts/smoke.mjs [https://your-site.example]
const base = (process.argv[2] || "https://sharpify-lead-inbox.vercel.app").replace(/\/$/, "");

const checks = [];
const check = (name, run) => checks.push({ name, run });

async function get(path, init) {
  const response = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000), ...init });
  return { response, text: await response.text() };
}
function expect(condition, message) {
  if (!condition) throw new Error(message);
}

check("form page opens and has every field", async () => {
  const { response, text } = await get("/");
  expect(response.status === 200, `status ${response.status}`);
  for (const label of ["Piesaki konsultāciju", "Vārds", "Telefons", "E-pasts", "Uzņēmums", "Nozare", "Ko vēlies sasniegt?"]) {
    expect(text.includes(label), `missing "${label}"`);
  }
});

check("inbox page opens and asks for the PIN", async () => {
  const { response, text } = await get("/inbox");
  expect(response.status === 200, `status ${response.status}`);
  expect(text.includes("PIN kods"), "no PIN field");
  expect(!text.includes("Gaida zvanu"), "the inbox is visible without a PIN");
});

check("the lead list is closed without the PIN", async () => {
  const { response } = await get("/api/leads");
  expect(response.status === 401, `status ${response.status}`);
});

check("a lead cannot be changed without the PIN", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const { response } = await get(`/api/leads/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "called" }),
  });
  expect(response.status === 401, `status ${response.status}`);
});

check("an incomplete application is rejected with field messages", async () => {
  const { response, text } = await get("/api/leads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "J" }),
  });
  expect(response.status === 422, `status ${response.status}`);
  expect(Object.keys(JSON.parse(text).fields).includes("phone"), "no phone message");
});

check("a wrong PIN is refused", async () => {
  const { response } = await get("/api/auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pin: "not-the-pin" }),
  });
  expect([401, 429].includes(response.status), `status ${response.status}`);
  expect(!response.headers.get("set-cookie"), "a cookie was set");
});

check("the database answers (the keep-alive endpoint)", async () => {
  const { response, text } = await get("/api/ping");
  expect(response.status === 200, `status ${response.status}`);
  expect(JSON.parse(text).ok === true, "database not reachable");
});

check("security headers are present", async () => {
  const { response } = await get("/");
  expect(response.headers.get("x-frame-options") === "DENY", "x-frame-options");
  expect(response.headers.get("x-content-type-options") === "nosniff", "x-content-type-options");
});

check("unknown pages give 404", async () => {
  const { response } = await get("/no-such-page");
  expect(response.status === 404, `status ${response.status}`);
});

console.log(`Checking ${base}\n`);
let failed = 0;
for (const { name, run } of checks) {
  const started = Date.now();
  try {
    await run();
    console.log(`  ok    ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}: ${error.message}`);
  }
}
console.log(failed ? `\n${failed} of ${checks.length} checks failed` : `\nAll ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
