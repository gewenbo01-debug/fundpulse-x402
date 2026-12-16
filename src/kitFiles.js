/**
 * Production files packaged into the $19 FundPulse 13F-HR Kit ZIP & 2-file free sample ZIP.
 */

export function buildFundPulseKitFiles() {
  return [
    {
      name: "README.md",
      content: `# FundPulse 13F-HR Institutional Whale Kit (v1.0)
Zero-API-key SEC EDGAR Form 13F-HR parser, split-otherManager consolidator, QoQ diff engine, and multi-fund consensus scanner.
Live API & MCP: https://fundpulse.psyverse.fun
All 60+ Psyverse Kits Bundle ($59): https://sovereign-ai.psyverse.fun
`,
    },
    {
      name: "fundpulse-13f-parser.mjs",
      content: `// Pure Node 18+ SEC EDGAR 13F-HR infotable.xml consolidator (zero dependencies)
const SEC_UA = "YourResearchApp contact@example.com";

export function parse13fXml(xml) {
  const rowRe = /<(?:[a-zA-Z0-9_-]+:)?infoTable(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?infoTable>/gi;
  const tag = (b, name) => {
    const m = b.match(new RegExp(\`<(?:[a-zA-Z0-9_-]+:)?\${name}(?:\\\\s[^>]*)?>([\\\\s\\\\S]*?)<\\\\/(?:[a-zA-Z0-9_-]+:)?\${name}>\`, "i"));
    return m ? m[1].trim() : "";
  };
  const map = new Map();
  let m;
  while ((m = rowRe.exec(xml)) !== null) {
    const b = m[1];
    const cusip = tag(b, "cusip").toUpperCase();
    const putCall = tag(b, "putCall").toUpperCase() || "EQUITY";
    const key = \`\${cusip}::\${putCall}\`;
    const cur = map.get(key) || { cusip, name: tag(b, "nameOfIssuer"), putCall, shares: 0, valueUsd: 0 };
    cur.shares += Number(tag(b, "sshPrnamt") || 0);
    cur.valueUsd += Number(tag(b, "value") || 0);
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.valueUsd - a.valueUsd);
}
`,
    },
    {
      name: "qoq-diff-engine.mjs",
      content: `// Quarter-over-Quarter 13F-HR share diff classifier
export function diff13fQuarters(currentPositions, priorPositions) {
  const cur = new Map(currentPositions.map((p) => [\`\${p.cusip}::\${p.putCall}\`, p]));
  const prev = new Map(priorPositions.map((p) => [\`\${p.cusip}::\${p.putCall}\`, p]));
  const keys = new Set([...cur.keys(), ...prev.keys()]);
  const out = [];
  for (const k of keys) {
    const c = cur.get(k);
    const p = prev.get(k);
    const action = !p && c ? "NEW_BUY" : p && !c ? "SOLD_OUT" : c.shares > p.shares ? "INCREASED" : c.shares < p.shares ? "TRIMMED" : "UNCHANGED";
    out.push({ key: k, name: (c || p).name, action, shareDelta: (c?.shares || 0) - (p?.shares || 0), valueDeltaUsd: (c?.valueUsd || 0) - (p?.valueUsd || 0) });
  }
  return out;
}
`,
    },
    {
      name: "curated-whale-ciks.json",
      content: JSON.stringify(
        {
          berkshire: "0001067983",
          duquesne: "0001536411",
          appaloosa: "0001656456",
          coatue: "0001135730",
          bridgewater: "0001350694",
          tiger: "0001167483",
          viking: "0001103804",
          lonepine: "0001061165",
          altimeter: "0001541617",
          baupost: "0001061768",
          point72: "0001603466",
          thirdpoint: "0001040273",
        },
        null,
        2
      ),
    },
    {
      name: "consensus-scanner.py",
      content: `#!/usr/bin/env python3
"""Minimal zero-dependency Python client for FundPulse x402."""
import json, urllib.request

def fetch_sample(kind="holdings"):
    url = f"https://fundpulse.psyverse.fun/api/sample/{kind}"
    return json.loads(urllib.request.urlopen(url, timeout=15).read())

if __name__ == "__main__":
    print(json.dumps(fetch_sample("holdings"), indent=2))
`,
    },
    {
      name: "x402-client-example.mjs",
      content: `// Example: Inspect x402 PAYMENT-REQUIRED challenge headers on FundPulse
const res = await fetch("https://fundpulse.psyverse.fun/api/13f/holdings?fund=berkshire");
if (res.status === 402) {
  const challenge = await res.json();
  console.log("x402 payment requirement:", challenge.accepts[0]);
}
`,
    },
    {
      name: "mcp-claude-desktop-config.json",
      content: JSON.stringify(
        {
          mcpServers: {
            fundpulse: {
              command: "npx",
              args: ["-y", "github:gewenbo01-debug/fundpulse-x402", "--stdio"],
            },
          },
        },
        null,
        2
      ),
    },
    {
      name: "hhi-concentration-guard.mjs",
      content: `// Compute Herfindahl-Hirschman concentration index (0-10000) across a 13F portfolio
export function computeHhi(positions) {
  const total = positions.reduce((a, p) => a + p.valueUsd, 0);
  if (total <= 0) return 0;
  return Number(positions.reduce((acc, p) => acc + ((p.valueUsd / total) * 100) ** 2, 0).toFixed(1));
}
`,
    },
  ];
}

export function buildSampleKitFiles() {
  return buildFundPulseKitFiles().slice(0, 2);
}
