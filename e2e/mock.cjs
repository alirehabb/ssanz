// Mock integrations for the e2e run: lead webhook (verifies the HMAC signature), Supabase REST (upsert by lead_id), and a stub calendar page.
const http = require("node:http");
const crypto = require("node:crypto");

const SECRET = "e2e-secret", SB_KEY = "e2e-service-key";
const state = { webhook: [], supabase: {}, fail: false, calendarHits: [] };

function start(port) {
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      const url = new URL(req.url, "http://x");
      const json = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
      if (url.pathname === "/__state") return json(200, state);
      if (url.pathname === "/__reset") { state.webhook = []; state.supabase = {}; state.fail = false; state.calendarHits = []; return json(200, {}); }
      if (url.pathname === "/__fail") { state.fail = url.searchParams.get("on") === "1"; return json(200, { fail: state.fail }); }
      if (url.pathname.startsWith("/cal")) { state.calendarHits.push(url.search); res.writeHead(200, { "content-type": "text/html" }); return res.end("<h1>Stub calendar</h1>"); }
      if (url.pathname === "/lead" && req.method === "POST") {
        if (state.fail) return json(500, { error: "down" });
        const sigOk = req.headers["x-flintolabs-signature"] === "sha256=" + crypto.createHmac("sha256", SECRET).update(body).digest("hex");
        state.webhook.push({ sigOk, body: JSON.parse(body) });
        return json(200, { ok: true });
      }
      if (url.pathname === "/rest/v1/funnel_leads" && req.method === "POST") {
        if (state.fail) return json(500, { error: "down" });
        if (req.headers.apikey !== SB_KEY || req.headers.authorization !== `Bearer ${SB_KEY}`) return json(401, {});
        const row = JSON.parse(body);
        // PostgREST merge-duplicates: only supplied columns are updated
        state.supabase[row.lead_id] = { ...(state.supabase[row.lead_id] ?? {}), ...row };
        res.writeHead(201); return res.end();
      }
      json(404, {});
    });
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}
module.exports = { start, SECRET, SB_KEY };
if (require.main === module) start(4010).then(() => console.log("mock on 4010"));
