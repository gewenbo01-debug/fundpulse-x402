import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  computeQoqDelta,
  parseInfoTableXml,
  parsePrimaryDocXml,
  resolveFundTarget,
  validateConsensusParams,
  validateHoldingsParams,
} from "../src/fundEngine.js";
import { routeRequest } from "../src/router.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  inspectStablecoinLogs,
  issueKitToken,
  verifyKitToken,
} from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

test("resolveFundTarget resolves curated slugs, CIKs, and blocks SSRF", () => {
  const b = resolveFundTarget("berkshire");
  assert.equal(b.ok, true);
  assert.equal(b.cik, "0001067983");

  const c = resolveFundTarget("1536411");
  assert.equal(c.ok, true);
  assert.equal(c.cik, "0001536411");

  const bad = resolveFundTarget("https://evil.internal/metadata");
  assert.equal(bad.ok, false);

  assert.equal(validateHoldingsParams({ fund: "duquesne", limit: 25 }).ok, true);
  assert.equal(validateHoldingsParams({ fund: "berkshire", limit: 500 }).ok, false);
  assert.equal(validateConsensusParams({ topN: 5, limit: 20 }).ok, true);
  assert.equal(validateConsensusParams({ topN: 99 }).ok, false);
});

test("parsePrimaryDocXml and parseInfoTableXml consolidate split otherManager rows and namespaces", () => {
  const primary = `
    <edgarSubmission>
      <formData><coverPage><filingManager><name>Berkshire Hathaway Inc</name></filingManager>
      <periodOfReport>09-30-2026</periodOfReport></coverPage>
      <summaryPage><tableEntryTotal>3</tableEntryTotal><tableValueTotal>250000</tableValueTotal></summaryPage></formData>
    </edgarSubmission>`;
  const p = parsePrimaryDocXml(primary);
  assert.equal(p.managerName, "Berkshire Hathaway Inc");
  assert.equal(p.tableValueTotal, 250000);

  const infoXml = `
    <ns1:informationTable xmlns:ns1="http://www.sec.gov/edgar/document/thirteenf/informationtable">
      <ns1:infoTable>
        <ns1:nameOfIssuer>ALLY FINL INC</ns1:nameOfIssuer>
        <ns1:titleOfClass>COM</ns1:titleOfClass>
        <ns1:cusip>02005N100</ns1:cusip>
        <ns1:value>100000</ns1:value>
        <ns1:shrsOrPrnAmt><ns1:sshPrnamt>2000</ns1:sshPrnamt><ns1:sshPrnamtType>SH</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>
        <ns1:otherManager>4</ns1:otherManager>
      </ns1:infoTable>
      <ns1:infoTable>
        <ns1:nameOfIssuer>ALLY FINL INC</ns1:nameOfIssuer>
        <ns1:titleOfClass>COM</ns1:titleOfClass>
        <ns1:cusip>02005N100</ns1:cusip>
        <ns1:value>50000</ns1:value>
        <ns1:shrsOrPrnAmt><ns1:sshPrnamt>1000</ns1:sshPrnamt><ns1:sshPrnamtType>SH</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>
        <ns1:otherManager>11</ns1:otherManager>
      </ns1:infoTable>
      <ns1:infoTable>
        <ns1:nameOfIssuer>APPLE INC</ns1:nameOfIssuer>
        <ns1:titleOfClass>COM</ns1:titleOfClass>
        <ns1:cusip>037833100</ns1:cusip>
        <ns1:value>100000</ns1:value>
        <ns1:shrsOrPrnAmt><ns1:sshPrnamt>500</ns1:sshPrnamt><ns1:sshPrnamtType>SH</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>
        <ns1:putCall>Call</ns1:putCall>
      </ns1:infoTable>
    </ns1:informationTable>`;

  const parsed = parseInfoTableXml(infoXml);
  assert.equal(parsed.rawRowCount, 3);
  assert.equal(parsed.positionsCount, 2);
  assert.equal(parsed.equityCount, 1);
  assert.equal(parsed.optionsCount, 1);
  assert.equal(parsed.totalValueUsd, 250000);
  const ally = parsed.positions.find((x) => x.cusip === "02005N100");
  assert.equal(ally.shares, 3000);
  assert.equal(ally.valueUsd, 150000);
  assert.equal(ally.subRows, 2);
  assert.equal(ally.portfolioPct, 60);
  assert.equal(parsed.valueUnitDetected, "exact_dollars");

  const thousandsXml = `
    <informationTable>
      <infoTable><nameOfIssuer>NVIDIA</nameOfIssuer><cusip>67066G104</cusip><value>50000</value><shrsOrPrnAmt><sshPrnamt>400000</sshPrnamt></shrsOrPrnAmt></infoTable>
      <infoTable><nameOfIssuer>META</nameOfIssuer><cusip>30303M102</cusip><value>60000</value><shrsOrPrnAmt><sshPrnamt>100000</sshPrnamt></shrsOrPrnAmt></infoTable>
      <infoTable><nameOfIssuer>ALPHABET</nameOfIssuer><cusip>02079K305</cusip><value>40000</value><shrsOrPrnAmt><sshPrnamt>200000</sshPrnamt></shrsOrPrnAmt></infoTable>
    </informationTable>`;
  const scaled = parseInfoTableXml(thousandsXml);
  assert.equal(scaled.valueUnitDetected, "thousands_x1000_normalized");
  assert.equal(scaled.totalValueUsd, 150_000_000);
});

test("computeQoqDelta classifies NEW_BUY, INCREASED, TRIMMED, and SOLD_OUT", () => {
  const prior = {
    totalValueUsd: 300,
    positions: [
      { key: "A::EQUITY", cusip: "A", nameOfIssuer: "ALPHA", assetType: "EQUITY", shares: 10, valueUsd: 100, portfolioPct: 33.3 },
      { key: "B::EQUITY", cusip: "B", nameOfIssuer: "BETA", assetType: "EQUITY", shares: 20, valueUsd: 200, portfolioPct: 66.7 },
    ],
  };
  const current = {
    totalValueUsd: 350,
    positions: [
      { key: "A::EQUITY", cusip: "A", nameOfIssuer: "ALPHA", assetType: "EQUITY", shares: 15, valueUsd: 150, portfolioPct: 42.9 },
      { key: "C::EQUITY", cusip: "C", nameOfIssuer: "GAMMA", assetType: "EQUITY", shares: 10, valueUsd: 200, portfolioPct: 57.1 },
    ],
  };
  const diff = computeQoqDelta(current, prior);
  assert.equal(diff.counts.INCREASED, 1);
  assert.equal(diff.counts.SOLD_OUT, 1);
  assert.equal(diff.counts.NEW_BUY, 1);
  assert.equal(diff.topNewBuys[0].cusip, "C");
  assert.equal(diff.topSoldOut[0].cusip, "B");
});

test("txVerifier ZIP, HMAC tokens, and 5-chain USDC/USDT verification work", () => {
  const fullZip = buildZipBuffer();
  assert.equal(fullZip.subarray(0, 2).toString("utf8"), "PK");
  const sampleZip = buildSampleZipBuffer();
  assert.equal(sampleZip.subarray(0, 2).toString("utf8"), "PK");

  const tok = issueKitToken({ payer: "0xabc", chain: "base", tokenSymbol: "USDC", txHash: "0x1", amountUsd: 19 });
  assert.equal(verifyKitToken(tok).valid, true);
  assert.equal(verifyKitToken(`${tok}x`).valid, false);

  const paddedTo = "0x000000000000000000000000240c74a953fc04fe8cd713c68b53e94d9b449f8c";
  const paddedFrom = "0x0000000000000000000000001111111111111111111111111111111111111111";
  const arbUsdt = inspectStablecoinLogs({
    chainKey: "arbitrum",
    logs: [
      {
        address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
        topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", paddedFrom, paddedTo],
        data: "0x000000000000000000000000000000000000000000000000000000000121eac0", // 19_000_000
      },
    ],
  });
  assert.equal(arbUsdt.matched, true);
  assert.equal(arbUsdt.tokenSymbol, "USDT");
  assert.equal(arbUsdt.amountUsd, 19);
});

test("HTTP router serves HTML/discovery/402-first/MCP/CLI endpoints cleanly", async () => {
  const srv = http.createServer((req, res) => routeRequest(req, res));
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const p of [
      "/",
      "/sitemap.xml",
      "/robots.txt",
      "/llms.txt",
      "/.well-known/x402.json",
      "/.well-known/mcp.json",
      "/openapi.json",
      "/api/health",
      "/api/funds",
      "/api/sample/holdings",
      "/api/sample/qoq",
      "/api/sample/consensus",
      "/api/sample-kit",
      "/badge.svg",
      "/report",
      "/guides/sec-13f-hr-xml-consolidation-guide",
    ]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `GET ${p} failed with ${r.status}`);
      const h = await fetch(`${base}${p}`, { method: "HEAD" });
      assert.equal(h.status, 200, `HEAD ${p} failed with ${h.status}`);
    }

    for (const p of ["/api/13f/holdings", "/api/13f/qoq-delta", "/api/13f/consensus"]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 402, `Expected 402 on ${p}`);
      assert.ok(r.headers.get("payment-required"), `Missing PAYMENT-REQUIRED header on ${p}`);
      assert.ok(r.headers.get("access-control-expose-headers")?.includes("PAYMENT-REQUIRED"));
    }

    const listRes = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    const listJson = await listRes.json();
    assert.equal(listJson.result.tools.length, 6);
    for (const t of listJson.result.tools) {
      assert.equal(t.annotations.readOnlyHint, true);
      assert.equal(t.inputSchema.additionalProperties, false);
    }

    const callRes = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "get_13f_holdings", arguments: { sample: true } },
      }),
    });
    const callJson = await callRes.json();
    assert.equal(callJson.result.isError, false);
    assert.equal(callJson.result.structuredContent.fund.slug, "berkshire");

    const cliSample = spawnSync(process.execPath, [path.join(ROOT_DIR, "bin/cli.mjs"), "--sample"], {
      encoding: "utf8",
    });
    assert.equal(cliSample.status, 0);
    assert.ok(JSON.parse(cliSample.stdout).holdings.holdings.length > 0);

    const cliStdio = spawnSync(
      process.execPath,
      [path.join(ROOT_DIR, "bin/cli.mjs"), "--stdio"],
      {
        input: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list", params: {} }) + "\n",
        encoding: "utf8",
      }
    );
    assert.equal(cliStdio.status, 0);
    assert.equal(JSON.parse(cliStdio.stdout.trim()).result.tools.length, 6);
  } finally {
    await new Promise((r) => srv.close(r));
  }
});
