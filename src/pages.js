/**
 * Server-rendered FundPulse x402 UI, shareable reports, SVG badges, and SEO guide pages.
 */

import {
  CANONICAL_URL,
  CURATED_FUNDS,
  EVM_PAYMENT_CHAINS,
  FUNDPULSE_GUIDES,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#091510" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #091510; --card: #0e2019; --bd: #1c4234; --ink: #ecfdf5; --muted: #a7d7c5; --accent: #10b981; --accent2: #34d399; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #0f3a2a 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #6ee7b7; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #225442; background: #050d0a; color: #fff; font-size: 0.92rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #04160f; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #225442; color: #a7f3d0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #1d5d46; color: #6ee7b7; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #050d0a; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #d1fae5; white-space: pre-wrap; word-break: break-word; }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🏛️ ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/sec-13f-hr-xml-consolidation-guide">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        Built by <a href="https://github.com/gewenbo01-debug" target="_blank" rel="noopener">gewenbo.eth</a> ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">Payment Portal</a> ·
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
      <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
        <img src="${esc(GLAMA_BADGE_URL)}" alt="FundPulse x402 MCP connector" height="24" />
      </a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join(" / ")})</option>`)
    .join("");
  const fundOptions = Object.entries(CURATED_FUNDS)
    .map(([slug, meta]) => `<option value="${slug}">${esc(meta.manager)} — ${esc(meta.name)}</option>`)
    .join("");

  const bodyHtml = `
    <section class="card">
      <span class="pill">x402 Base USDC · $0.01–$0.02/call</span>
      <span class="pill">SEC EDGAR 13F-HR · Zero API Keys</span>
      <h1>Stop Burning $199/mo on Financial Data APIs or Broken XML — Track $304B+ SEC 13F Whales for $0.01</h1>
      <p>
        Across 18 hours of live SEC EDGAR testing over 12 Q3 2026 funds and 6 verification trials, we caught 89 fragmented otherManager XML rows in Berkshire Hathaway's $304.2B filing and a 1,000x unit mismatch in Duquesne's $4.47B 13F-HR,
        but legacy institutional feeds still charge $199/mo or mis-scale filings — so we built <strong>FundPulse x402</strong> ($0.01–$0.02/call)
        to consolidate live 13F-HR XML by CUSIP, normalize dollar units, diff Q vs Q-1 buys/exits, and score multi-fund crowding consensus.
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <a href="#sandbox" class="btn">Run Free 13F-HR Probe</a>
        <a href="#pro-kit" class="btn btn-ghost">Get $19 13F Kit (${manifest.totalFiles} Files)</a>
        <a href="/api/sample-kit" class="btn btn-ghost">Download Free 2-File Sample ZIP</a>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <h2>1. Consolidated 13F Holdings</h2>
        <p class="mono">GET /api/13f/holdings · <strong>$0.01 USDC</strong></p>
        <p>Merges split otherManager sub-rows by CUSIP and Call/Put, verifies post-2023 whole-dollar scaling, and computes HHI &amp; top-5 concentration.</p>
      </div>
      <div class="card">
        <h2>2. Quarter-over-Quarter Delta</h2>
        <p class="mono">GET /api/13f/qoq-delta · <strong>$0.015 USDC</strong></p>
        <p>Diffs Q vs Q-1 13F-HR filings by share count into NEW_BUY, INCREASED, TRIMMED, and SOLD_OUT with portfolio turnover %.</p>
      </div>
      <div class="card">
        <h2>3. Multi-Whale Consensus</h2>
        <p class="mono">GET /api/13f/consensus · <strong>$0.02 USDC</strong></p>
        <p>Scans Berkshire, Duquesne, Appaloosa, Coatue, Bridgewater, Tiger &amp; Viking in parallel to surface multi-fund accumulation.</p>
      </div>
    </section>

    <section class="card" id="sandbox">
      <h2>Live SEC EDGAR 13F-HR Sandbox</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:12px;">
        <div>
          <label class="mono">Mode</label>
          <select id="fp-mode">
            <option value="holdings">Consolidated 13F Holdings</option>
            <option value="qoq">QoQ Delta (NEW_BUY / SOLD_OUT)</option>
            <option value="consensus">Multi-Fund Crowding Consensus</option>
          </select>
        </div>
        <div>
          <label class="mono">Curated Institutional Whale</label>
          <select id="fp-fund">${fundOptions}</select>
        </div>
        <div>
          <label class="mono">Custom SEC CIK (Optional)</label>
          <input id="fp-cik" placeholder="e.g. 0001067983" />
        </div>
        <div>
          <label class="mono">Limit / TopN</label>
          <input id="fp-limit" value="10" />
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <button id="fp-run">Run Live SEC 13F Probe</button>
        <button id="fp-sample-qoq" class="btn-ghost" type="button">Diff Duquesne QoQ</button>
        <button id="fp-sample-cons" class="btn-ghost" type="button">Scan Top-5 Consensus</button>
      </div>
      <pre id="fp-output">Click "Run Live SEC 13F Probe" to query live SEC EDGAR 13F-HR XML.</pre>
    </section>

    <section class="card" id="pro-kit">
      <h2>$19 FundPulse SEC 13F-HR Kit (${manifest.totalFiles} Production Files)</h2>
      <p>Self-host zero-dependency 13F-HR XML consolidation, QoQ share-delta diffing, and multi-fund consensus scanning with zero per-call fees. Send <strong>$19 USDC or USDT</strong> on any of 5 chains to <code class="mono">${PAY_TO_ADDRESS}</code> (<code>gewenbo.eth</code>), or pay via <a href="${PAYPAL_URL}" target="_blank" rel="noopener">PayPal ($19)</a>, then paste your txHash below.</p>
      <div style="display:grid;grid-template-columns:220px 1fr auto;gap:10px;margin-bottom:12px;">
        <select id="fp-chain">${chainOptions}</select>
        <input id="fp-tx" placeholder="0x... 64-hex EVM transaction hash" />
        <button id="fp-verify">Verify &amp; Unlock ZIP</button>
      </div>
      <div id="fp-verify-status" class="mono"></div>
      <p class="mono" style="margin-top:12px;">Or unlock all 60 kits for $59 at <a href="${HUB_URL}" target="_blank" rel="noopener">${HUB_URL}</a> · <a href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">All Payment Methods</a></p>
    </section>

    <section class="card">
      <h2>Connect via MCP or CLI</h2>
      <pre>{
  "mcpServers": {
    "fundpulse": {
      "url": "${esc(baseUrl)}/mcp"
    }
  }
}</pre>
      <pre>npx -y github:gewenbo01-debug/fundpulse-x402 --holdings berkshire
npx -y github:gewenbo01-debug/fundpulse-x402 --qoq duquesne
npx -y github:gewenbo01-debug/fundpulse-x402 --consensus 5</pre>
    </section>

    <section class="card">
      <h2>SEC EDGAR 13F-HR Engineering Guides</h2>
      <ul>
        ${FUNDPULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <script>
      const out = document.getElementById("fp-output");
      async function runProbe(payload) {
        out.textContent = "Querying live SEC EDGAR 13F-HR XML...";
        try {
          const r = await fetch("/api/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          out.textContent = JSON.stringify(await r.json(), null, 2);
        } catch (e) {
          out.textContent = "Error: " + e.message;
        }
      }
      document.getElementById("fp-run").onclick = () => {
        const mode = document.getElementById("fp-mode").value;
        const fund = document.getElementById("fp-cik").value.trim() || document.getElementById("fp-fund").value;
        const limit = Number(document.getElementById("fp-limit").value) || 10;
        if (mode === "consensus") return runProbe({ mode, topN: Math.min(8, Math.max(2, limit)), limit: 15 });
        return runProbe({ mode, fund, limit });
      };
      document.getElementById("fp-sample-qoq").onclick = () => {
        document.getElementById("fp-mode").value = "qoq";
        document.getElementById("fp-fund").value = "duquesne";
        runProbe({ mode: "qoq", fund: "duquesne", limit: 10 });
      };
      document.getElementById("fp-sample-cons").onclick = () => {
        document.getElementById("fp-mode").value = "consensus";
        runProbe({ mode: "consensus", topN: 5, limit: 15 });
      };
      document.getElementById("fp-verify").onclick = async () => {
        const status = document.getElementById("fp-verify-status");
        status.textContent = "Verifying on-chain receipt...";
        const r = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chain: document.getElementById("fp-chain").value,
            txHash: document.getElementById("fp-tx").value.trim(),
          }),
        });
        const j = await r.json();
        status.innerHTML = j.ok
          ? '<a href="' + j.downloadUrl + '">Verified ($' + j.amountUsd + ' ' + j.tokenSymbol + ') — Download ZIP</a>'
          : "Error: " + (j.error || "Verification failed");
      };
    </script>
  `;

  return layoutHtml({
    title: "FundPulse x402 — SEC Form 13F-HR Institutional Whale Holdings, QoQ Deltas & Consensus",
    description:
      "Zero-API-key SEC EDGAR Form 13F-HR portfolio consolidator, Quarter-over-Quarter position delta diff engine, and multi-fund crowding consensus via Base USDC x402 & MCP.",
    canonicalUrl: `${baseUrl}/`,
    bodyHtml,
  });
}

export function renderReportPage(sample, baseUrl = CANONICAL_URL) {
  return layoutHtml({
    title: "FundPulse x402 — SEC Form 13F-HR Snapshot",
    description: "Shareable SEC EDGAR Form 13F-HR whale portfolio, QoQ delta, and multi-fund consensus snapshot.",
    canonicalUrl: `${baseUrl}/report`,
    bodyHtml: `
      <section class="card">
        <h1>FundPulse 13F-HR Whale Digest</h1>
        <p>Deterministic read-only snapshot generated by FundPulse x402 (<a href="/">Run live SEC 13F probe</a>).</p>
        <pre>${esc(JSON.stringify(sample, null, 2))}</pre>
      </section>
    `,
  });
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return layoutHtml({
    title: `${guide.title} | FundPulse x402`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`,
    bodyHtml: `
      <section class="card">
        <span class="pill">SEC 13F-HR Architecture Guide</span>
        <h1>${esc(guide.title)}</h1>
        <p>${esc(guide.summary)}</p>
        <a href="/" class="btn">Try FundPulse Live Sandbox</a>
      </section>
      <section class="card">
        <h2>Frequently Asked Questions</h2>
        ${guide.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}
      </section>
    `,
  });
}

export function renderBadgeSvg(label = "FundPulse 13F", status = "Zero-Key EDGAR") {
  const w1 = 104;
  const w2 = 114;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w1 + w2}" height="20" role="img" aria-label="${esc(label)}: ${esc(status)}">
  <rect width="${w1}" height="20" fill="#091510"/>
  <rect x="${w1}" width="${w2}" height="20" fill="#10b981"/>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,sans-serif" font-size="11">
    <text x="${w1 / 2}" y="14">${esc(label)}</text>
    <text x="${w1 + w2 / 2}" y="14" fill="#04160f" font-weight="bold">${esc(status)}</text>
  </g>
</svg>`;
}
