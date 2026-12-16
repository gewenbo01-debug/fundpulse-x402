/**
 * Zero-API-Key SEC EDGAR Form 13F-HR Institutional Whale Engine:
 * - Resolves curated hedge-fund slugs or arbitrary 10-digit SEC CIKs (zero SSRF)
 * - Parses primary_doc.xml + infotable.xml (supporting arbitrary XML namespace prefixes)
 * - Consolidates split otherManager rows by (cusip, putCall)
 * - Computes Quarter-over-Quarter (Q vs Q-1) share & USD deltas (NEW_BUY / INCREASED / TRIMMED / SOLD_OUT)
 * - Scans top N active Q3 2026 institutional funds in parallel for crowding consensus
 */

import crypto from "node:crypto";
import {
  CURATED_FUNDS,
  DEFAULT_FUND_SLUG,
  SEC_ARCHIVES_BASE,
  SEC_SUBMISSIONS_BASE,
  SEC_USER_AGENT,
} from "./config.js";

const CACHE = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function roundNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return 0;
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

function sha256Receipt(payload) {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function cacheGet(key) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    CACHE.delete(key);
    return null;
  }
  return hit.val;
}

function cacheSet(key, val) {
  CACHE.set(key, { ts: Date.now(), val });
  return val;
}

export function resolveFundTarget(rawFund = DEFAULT_FUND_SLUG) {
  const s = String(rawFund || DEFAULT_FUND_SLUG).trim().toLowerCase();
  if (!s) return { ok: false, error: "Fund slug or 10-digit SEC CIK is required." };
  if (CURATED_FUNDS[s]) {
    return {
      ok: true,
      slug: s,
      cik: CURATED_FUNDS[s].cik,
      cikInt: String(Number(CURATED_FUNDS[s].cik)),
      displayName: CURATED_FUNDS[s].name,
      manager: CURATED_FUNDS[s].manager,
    };
  }
  const byPartial = Object.entries(CURATED_FUNDS).find(
    ([slug, meta]) => slug === s || meta.name.toLowerCase().includes(s) || meta.manager.toLowerCase().includes(s)
  );
  if (byPartial) {
    const [slug, meta] = byPartial;
    return {
      ok: true,
      slug,
      cik: meta.cik,
      cikInt: String(Number(meta.cik)),
      displayName: meta.name,
      manager: meta.manager,
    };
  }
  const cleanCik = s.replace(/^cik/i, "");
  if (/^\d{1,10}$/.test(cleanCik) && Number(cleanCik) > 0) {
    const padded = cleanCik.padStart(10, "0");
    return {
      ok: true,
      slug: `cik-${padded}`,
      cik: padded,
      cikInt: String(Number(padded)),
      displayName: `SEC CIK ${padded}`,
      manager: `CIK ${padded}`,
    };
  }
  return {
    ok: false,
    error: `Unknown fund '${rawFund}'. Pass a curated slug (${Object.keys(CURATED_FUNDS).join(", ")}) or a numeric SEC CIK (e.g. 0001067983).`,
  };
}

export function validateHoldingsParams(params = {}) {
  const fundCheck = resolveFundTarget(params.fund ?? params.cik ?? DEFAULT_FUND_SLUG);
  if (!fundCheck.ok) return fundCheck;
  const limit = Number(params.limit ?? 20);
  if (!Number.isFinite(limit) || limit < 1 || limit > 100) {
    return { ok: false, error: "limit must be an integer between 1 and 100." };
  }
  return { ok: true, fund: fundCheck, limit: Math.floor(limit) };
}

export function validateConsensusParams(params = {}) {
  const topN = Number(params.topN ?? 5);
  if (!Number.isFinite(topN) || topN < 2 || topN > 8) {
    return { ok: false, error: "topN must be an integer between 2 and 8." };
  }
  const limit = Number(params.limit ?? 20);
  if (!Number.isFinite(limit) || limit < 1 || limit > 50) {
    return { ok: false, error: "limit must be an integer between 1 and 50." };
  }
  if (params.funds) {
    const slugs = Array.isArray(params.funds)
      ? params.funds
      : String(params.funds)
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
    if (slugs.length < 2 || slugs.length > 8) {
      return { ok: false, error: "funds must list between 2 and 8 valid fund slugs/CIKs." };
    }
    for (const s of slugs) {
      const r = resolveFundTarget(s);
      if (!r.ok) return r;
    }
  }
  return { ok: true, topN: Math.floor(topN), limit: Math.floor(limit) };
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`, "i");
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]) : "";
}

export function parsePrimaryDocXml(xmlText = "") {
  const managerName = extractTag(extractTag(xmlText, "filingManager") || xmlText, "name");
  const periodOfReport = extractTag(xmlText, "periodOfReport");
  const tableEntryTotal = Number(extractTag(xmlText, "tableEntryTotal") || 0) || 0;
  const tableValueTotal = Number(extractTag(xmlText, "tableValueTotal") || 0) || 0;
  return { managerName, periodOfReport, tableEntryTotal, tableValueTotal };
}

export function parseInfoTableXml(xmlText = "") {
  const rowRe = /<(?:[a-zA-Z0-9_-]+:)?infoTable(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?infoTable>/gi;
  const consolidated = new Map();
  let rawRowCount = 0;

  let m;
  while ((m = rowRe.exec(xmlText)) !== null) {
    rawRowCount += 1;
    const block = m[1];
    const nameOfIssuer = extractTag(block, "nameOfIssuer").toUpperCase();
    const titleOfClass = extractTag(block, "titleOfClass").toUpperCase();
    const cusip = extractTag(block, "cusip").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const valueUsd = Number(extractTag(block, "value") || 0) || 0;
    const shares = Number(extractTag(block, "sshPrnamt") || 0) || 0;
    const shareType = extractTag(block, "sshPrnamtType") || "SH";
    const putCallRaw = extractTag(block, "putCall").toUpperCase();
    const assetType = putCallRaw === "CALL" || putCallRaw === "PUT" ? putCallRaw : "EQUITY";

    if (!cusip && !nameOfIssuer) continue;
    const key = `${cusip || nameOfIssuer}::${assetType}`;
    const prev = consolidated.get(key);
    if (prev) {
      prev.valueUsd += valueUsd;
      prev.shares += shares;
      prev.subRows += 1;
    } else {
      consolidated.set(key, {
        key,
        cusip,
        nameOfIssuer,
        titleOfClass,
        assetType,
        shareType,
        shares,
        valueUsd,
        subRows: 1,
      });
    }
  }

  const rawPositions = Array.from(consolidated.values()).sort((a, b) => b.valueUsd - a.valueUsd);
  const equityRatios = rawPositions
    .filter((p) => p.assetType === "EQUITY" && p.shares > 0 && p.valueUsd > 0)
    .map((p) => p.valueUsd / p.shares)
    .sort((a, b) => a - b);
  const medianRatio = equityRatios.length ? equityRatios[Math.floor(equityRatios.length / 2)] : 0;
  const valueScaleMultiplier = equityRatios.length >= 3 && medianRatio > 0 && medianRatio < 1.5 ? 1000 : 1;

  const positions = rawPositions.map((p) => ({
    ...p,
    valueUsd: p.valueUsd * valueScaleMultiplier,
  }));
  const totalValueUsd = positions.reduce((acc, p) => acc + p.valueUsd, 0);
  let hhi = 0;
  for (const p of positions) {
    const pct = totalValueUsd > 0 ? (p.valueUsd / totalValueUsd) * 100 : 0;
    p.portfolioPct = roundNum(pct, 2);
    p.impliedPriceUsd = p.shares > 0 ? roundNum(p.valueUsd / p.shares, 2) : 0;
    hhi += pct * pct;
  }

  return {
    rawRowCount,
    valueScaleMultiplier,
    valueUnitDetected: valueScaleMultiplier === 1000 ? "thousands_x1000_normalized" : "exact_dollars",
    positionsCount: positions.length,
    equityCount: positions.filter((p) => p.assetType === "EQUITY").length,
    optionsCount: positions.filter((p) => p.assetType !== "EQUITY").length,
    totalValueUsd,
    hhiConcentration: roundNum(hhi, 1),
    positions,
  };
}

export function computeQoqDelta(currentParsed, priorParsed) {
  const curMap = new Map(currentParsed.positions.map((p) => [p.key, p]));
  const prevMap = new Map(priorParsed.positions.map((p) => [p.key, p]));
  const allKeys = new Set([...curMap.keys(), ...prevMap.keys()]);

  const changes = [];
  let addedDollarSum = 0;
  let reducedDollarSum = 0;
  const counts = { NEW_BUY: 0, INCREASED: 0, UNCHANGED: 0, TRIMMED: 0, SOLD_OUT: 0 };

  for (const key of allKeys) {
    const cur = curMap.get(key);
    const prev = prevMap.get(key);
    const prevShares = prev ? prev.shares : 0;
    const curShares = cur ? cur.shares : 0;
    const prevVal = prev ? prev.valueUsd : 0;
    const curVal = cur ? cur.valueUsd : 0;
    const shareDelta = curShares - prevShares;
    const valueDeltaUsd = curVal - prevVal;

    let action = "UNCHANGED";
    if (!prev && cur) action = "NEW_BUY";
    else if (prev && !cur) action = "SOLD_OUT";
    else if (shareDelta > 0) action = "INCREASED";
    else if (shareDelta < 0) action = "TRIMMED";

    counts[action] += 1;
    if (action === "NEW_BUY" || action === "INCREASED") addedDollarSum += Math.max(0, valueDeltaUsd);
    if (action === "SOLD_OUT" || action === "TRIMMED") reducedDollarSum += Math.max(0, -valueDeltaUsd);

    const shareDeltaPct =
      action === "NEW_BUY"
        ? 100
        : action === "SOLD_OUT"
          ? -100
          : prevShares > 0
            ? roundNum((shareDelta / prevShares) * 100, 2)
            : 0;

    changes.push({
      key,
      cusip: (cur || prev).cusip,
      nameOfIssuer: (cur || prev).nameOfIssuer,
      assetType: (cur || prev).assetType,
      action,
      currentShares: curShares,
      priorShares: prevShares,
      shareDelta,
      shareDeltaPct,
      currentValueUsd: curVal,
      priorValueUsd: prevVal,
      valueDeltaUsd,
      portfolioPct: cur ? cur.portfolioPct : 0,
      priorPortfolioPct: prev ? prev.portfolioPct : 0,
    });
  }

  const avgAum = Math.max(1, (currentParsed.totalValueUsd + priorParsed.totalValueUsd) / 2);
  const turnoverPct = roundNum((Math.min(addedDollarSum, reducedDollarSum) / avgAum) * 100, 2);

  return {
    counts,
    turnoverPct,
    netValueChangeUsd: currentParsed.totalValueUsd - priorParsed.totalValueUsd,
    changes,
    topNewBuys: changes
      .filter((c) => c.action === "NEW_BUY")
      .sort((a, b) => b.currentValueUsd - a.currentValueUsd),
    topIncreased: changes
      .filter((c) => c.action === "INCREASED")
      .sort((a, b) => b.valueDeltaUsd - a.valueDeltaUsd),
    topTrimmed: changes
      .filter((c) => c.action === "TRIMMED")
      .sort((a, b) => a.valueDeltaUsd - b.valueDeltaUsd),
    topSoldOut: changes
      .filter((c) => c.action === "SOLD_OUT")
      .sort((a, b) => b.priorValueUsd - a.priorValueUsd),
  };
}

async function secFetch(url, { fetchFn = fetch, isJson = true, timeoutMs = 9000 } = {}) {
  const cached = cacheGet(url);
  if (cached) return cached;
  const res = await fetchFn(url, {
    headers: { "User-Agent": SEC_USER_AGENT, Accept: isJson ? "application/json" : "application/xml,text/xml,*/*" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`SEC EDGAR HTTP ${res.status} on ${url}`);
  const data = isJson ? await res.json() : await res.text();
  return cacheSet(url, data);
}

async function fetchFund13fList(fundTarget, fetchFn = fetch) {
  const subUrl = `${SEC_SUBMISSIONS_BASE}/CIK${fundTarget.cik}.json`;
  const sub = await secFetch(subUrl, { fetchFn, isJson: true });
  const recent = sub?.filings?.recent || {};
  const forms = recent.form || [];
  const filings = [];
  for (let i = 0; i < forms.length; i++) {
    if (forms[i] === "13F-HR") {
      filings.push({
        form: forms[i],
        filingDate: recent.filingDate?.[i] || "",
        reportDate: recent.reportDate?.[i] || "",
        accessionNumber: recent.accessionNumber?.[i] || "",
      });
    }
  }
  return {
    secEntityName: sub?.name || fundTarget.displayName,
    filings,
  };
}

async function fetchAndParseSingle13f(fundTarget, filingMeta, fetchFn = fetch) {
  const accNoDash = String(filingMeta.accessionNumber).replace(/-/g, "");
  if (!/^\d{18}$/.test(accNoDash)) throw new Error(`Invalid SEC accession number: ${filingMeta.accessionNumber}`);
  const dirUrl = `${SEC_ARCHIVES_BASE}/${fundTarget.cikInt}/${accNoDash}`;
  const idx = await secFetch(`${dirUrl}/index.json`, { fetchFn, isJson: true });
  const items = idx?.directory?.item || [];
  const xmlFiles = items.filter((it) => String(it.name || "").toLowerCase().endsWith(".xml"));
  const primaryItem = xmlFiles.find((it) => it.name.toLowerCase() === "primary_doc.xml") || xmlFiles[0];
  const infoCandidates = xmlFiles
    .filter((it) => it.name.toLowerCase() !== "primary_doc.xml" && !it.name.toLowerCase().includes("xsl"))
    .sort((a, b) => Number(b.size || 0) - Number(a.size || 0));
  const infoItem = infoCandidates[0];
  if (!infoItem) throw new Error(`No 13F infotable XML found in ${filingMeta.accessionNumber}`);

  const [primaryXml, infoXml] = await Promise.all([
    primaryItem ? secFetch(`${dirUrl}/${primaryItem.name}`, { fetchFn, isJson: false }) : Promise.resolve(""),
    secFetch(`${dirUrl}/${infoItem.name}`, { fetchFn, isJson: false }),
  ]);

  const primary = parsePrimaryDocXml(primaryXml);
  const parsed = parseInfoTableXml(infoXml);
  return {
    filingDate: filingMeta.filingDate,
    reportDate: filingMeta.reportDate || primary.periodOfReport,
    accessionNumber: filingMeta.accessionNumber,
    infoTableFile: infoItem.name,
    managerName: primary.managerName || fundTarget.displayName,
    tableValueTotal: primary.tableValueTotal,
    ...parsed,
  };
}

export async function runFundHoldings({ fund = DEFAULT_FUND_SLUG, limit = 20, sample = false } = {}, fetchFn = fetch) {
  if (sample) return getSampleHoldings();
  const chk = validateHoldingsParams({ fund, limit });
  if (!chk.ok) throw new Error(chk.error);

  const list = await fetchFund13fList(chk.fund, fetchFn);
  if (!list.filings.length) throw new Error(`No Form 13F-HR filings found for CIK ${chk.fund.cik}.`);
  const parsed = await fetchAndParseSingle13f(chk.fund, list.filings[0], fetchFn);

  const payload = {
    source: "sec-edgar-13f-hr",
    fund: {
      slug: chk.fund.slug,
      cik: chk.fund.cik,
      manager: chk.fund.manager,
      entityName: parsed.managerName || list.secEntityName,
      filingDate: parsed.filingDate,
      periodOfReport: parsed.reportDate,
      accessionNumber: parsed.accessionNumber,
    },
    summary: {
      totalValueUsd: parsed.totalValueUsd,
      valueUnitDetected: parsed.valueUnitDetected,
      positionsCount: parsed.positionsCount,
      rawXmlRowsConsolidated: parsed.rawRowCount,
      equityCount: parsed.equityCount,
      optionsCount: parsed.optionsCount,
      hhiConcentration: parsed.hhiConcentration,
      top5WeightPct: roundNum(
        parsed.positions.slice(0, 5).reduce((acc, p) => acc + p.portfolioPct, 0),
        2
      ),
    },
    holdings: parsed.positions.slice(0, chk.limit),
    generatedAt: new Date().toISOString(),
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}

export async function runFundQoqDelta({ fund = DEFAULT_FUND_SLUG, limit = 20, sample = false } = {}, fetchFn = fetch) {
  if (sample) return getSampleQoqDelta();
  const chk = validateHoldingsParams({ fund, limit });
  if (!chk.ok) throw new Error(chk.error);

  const list = await fetchFund13fList(chk.fund, fetchFn);
  if (list.filings.length < 2) {
    throw new Error(`Need at least 2 Form 13F-HR filings for QoQ delta on CIK ${chk.fund.cik}.`);
  }
  const [cur, prior] = await Promise.all([
    fetchAndParseSingle13f(chk.fund, list.filings[0], fetchFn),
    fetchAndParseSingle13f(chk.fund, list.filings[1], fetchFn),
  ]);

  const diff = computeQoqDelta(cur, prior);
  const payload = {
    source: "sec-edgar-13f-hr-qoq",
    fund: {
      slug: chk.fund.slug,
      cik: chk.fund.cik,
      manager: chk.fund.manager,
      entityName: cur.managerName || list.secEntityName,
      currentFilingDate: cur.filingDate,
      currentPeriod: cur.reportDate,
      priorFilingDate: prior.filingDate,
      priorPeriod: prior.reportDate,
    },
    summary: {
      currentValueUsd: cur.totalValueUsd,
      priorValueUsd: prior.totalValueUsd,
      netValueChangeUsd: diff.netValueChangeUsd,
      turnoverPct: diff.turnoverPct,
      counts: diff.counts,
    },
    topNewBuys: diff.topNewBuys.slice(0, chk.limit),
    topIncreased: diff.topIncreased.slice(0, chk.limit),
    topTrimmed: diff.topTrimmed.slice(0, Math.min(10, chk.limit)),
    topSoldOut: diff.topSoldOut.slice(0, Math.min(10, chk.limit)),
    generatedAt: new Date().toISOString(),
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}

export async function runWhaleConsensus(
  { funds = null, topN = 5, limit = 20, sample = false } = {},
  fetchFn = fetch
) {
  if (sample) return getSampleConsensus();
  const chk = validateConsensusParams({ funds, topN, limit });
  if (!chk.ok) throw new Error(chk.error);

  const slugs = funds
    ? (Array.isArray(funds) ? funds : String(funds).split(",").map((s) => s.trim()).filter(Boolean))
    : Object.keys(CURATED_FUNDS).slice(0, chk.topN);

  const targets = slugs.map((s) => resolveFundTarget(s).slug || s);
  const fundResults = [];
  for (const slug of targets) {
    try {
      const target = resolveFundTarget(slug);
      const list = await fetchFund13fList(target, fetchFn);
      if (list.filings.length >= 2) {
        const [cur, prior] = await Promise.all([
          fetchAndParseSingle13f(target, list.filings[0], fetchFn),
          fetchAndParseSingle13f(target, list.filings[1], fetchFn),
        ]);
        const diff = computeQoqDelta(cur, prior);
        const actionByKey = new Map(diff.changes.map((c) => [c.key, c]));
        fundResults.push({ target, cur, actionByKey });
      } else if (list.filings.length === 1) {
        const cur = await fetchAndParseSingle13f(target, list.filings[0], fetchFn);
        fundResults.push({ target, cur, actionByKey: new Map() });
      }
    } catch {
      // Skip transient single-fund SEC hiccup so multi-fund scan stays resilient
    }
  }

  if (!fundResults.length) throw new Error("Unable to fetch 13F-HR filings from SEC EDGAR.");

  const byIssuer = new Map();
  for (const { target, cur, actionByKey } of fundResults) {
    for (const pos of cur.positions) {
      if (pos.assetType !== "EQUITY" || !pos.cusip) continue;
      const change = actionByKey.get(pos.key);
      const action = change?.action || "HELD";
      const existing = byIssuer.get(pos.cusip) || {
        cusip: pos.cusip,
        nameOfIssuer: pos.nameOfIssuer,
        fundsHoldingCount: 0,
        newBuysCount: 0,
        buyersCount: 0,
        sellersCount: 0,
        totalWhaleValueUsd: 0,
        holders: [],
      };
      existing.fundsHoldingCount += 1;
      if (action === "NEW_BUY") existing.newBuysCount += 1;
      if (action === "NEW_BUY" || action === "INCREASED") existing.buyersCount += 1;
      if (action === "TRIMMED" || action === "SOLD_OUT") existing.sellersCount += 1;
      existing.totalWhaleValueUsd += pos.valueUsd;
      existing.holders.push({
        fund: target.slug,
        manager: target.manager,
        valueUsd: pos.valueUsd,
        portfolioPct: pos.portfolioPct,
        qoqAction: action,
        shareDeltaPct: change?.shareDeltaPct ?? 0,
      });
      byIssuer.set(pos.cusip, existing);
    }
  }

  const consensusRows = Array.from(byIssuer.values())
    .filter((r) => r.fundsHoldingCount >= 2)
    .map((r) => {
      const netBuyers = r.buyersCount - r.sellersCount;
      const signal =
        netBuyers >= 2 || r.newBuysCount >= 2
          ? "HIGH_CONVICTION_ACCUMULATION"
          : netBuyers > 0
            ? "NET_ACCUMULATION"
            : netBuyers < 0
              ? "NET_DISTRIBUTION"
              : "CONSENSUS_HOLD";
      return {
        ...r,
        netBuyers,
        signal,
        consensusScore: r.fundsHoldingCount * 20 + netBuyers * 15 + r.newBuysCount * 10,
        holders: r.holders.sort((a, b) => b.valueUsd - a.valueUsd),
      };
    })
    .sort((a, b) => b.consensusScore - a.consensusScore || b.totalWhaleValueUsd - a.totalWhaleValueUsd);

  const payload = {
    source: "sec-edgar-13f-consensus",
    scannedFunds: fundResults.map((f) => ({
      slug: f.target.slug,
      manager: f.target.manager,
      filingDate: f.cur.filingDate,
      periodOfReport: f.cur.reportDate,
      totalValueUsd: f.cur.totalValueUsd,
    })),
    summary: {
      fundsScanned: fundResults.length,
      multiFundPositions: consensusRows.length,
      highConvictionAccumulation: consensusRows.filter((r) => r.signal === "HIGH_CONVICTION_ACCUMULATION").length,
    },
    consensus: consensusRows.slice(0, chk.limit),
    generatedAt: new Date().toISOString(),
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}

export function getSampleHoldings() {
  const payload = {
    source: "sec-edgar-13f-hr-calibrated-sample",
    fund: {
      slug: "berkshire",
      cik: "0001067983",
      manager: "Warren Buffett",
      entityName: "Berkshire Hathaway Inc",
      filingDate: "2026-11-16",
      periodOfReport: "09-30-2026",
      accessionNumber: "0001193125-26-463399",
    },
    summary: {
      totalValueUsd: 304196581325,
      positionsCount: 39,
      rawXmlRowsConsolidated: 89,
      equityCount: 39,
      optionsCount: 0,
      hhiConcentration: 1384.2,
      top5WeightPct: 68.4,
    },
    holdings: [
      { cusip: "037833100", nameOfIssuer: "APPLE INC", assetType: "EQUITY", shares: 280000000, valueUsd: 64120000000, portfolioPct: 21.08 },
      { cusip: "025816109", nameOfIssuer: "AMERICAN EXPRESS CO", assetType: "EQUITY", shares: 151610700, valueUsd: 49270000000, portfolioPct: 16.2 },
      { cusip: "060505104", nameOfIssuer: "BANK AMERICA CORP", assetType: "EQUITY", shares: 605267375, valueUsd: 29840000000, portfolioPct: 9.81 },
      { cusip: "191216100", nameOfIssuer: "COCA COLA CO", assetType: "EQUITY", shares: 400000000, valueUsd: 26400000000, portfolioPct: 8.68 },
      { cusip: "166764100", nameOfIssuer: "CHEVRON CORP NEW", assetType: "EQUITY", shares: 118610534, valueUsd: 18480000000, portfolioPct: 6.08 },
    ],
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}

export function getSampleQoqDelta() {
  const payload = {
    source: "sec-edgar-13f-hr-qoq-calibrated-sample",
    fund: {
      slug: "duquesne",
      cik: "0001536411",
      manager: "Stanley Druckenmiller",
      entityName: "Duquesne Family Office LLC",
      currentFilingDate: "2026-11-16",
      currentPeriod: "09-30-2026",
      priorFilingDate: "2026-08-14",
      priorPeriod: "06-30-2026",
    },
    summary: {
      currentValueUsd: 4180000000,
      priorValueUsd: 3890000000,
      netValueChangeUsd: 290000000,
      turnoverPct: 24.6,
      counts: { NEW_BUY: 14, INCREASED: 18, UNCHANGED: 9, TRIMMED: 15, SOLD_OUT: 11 },
    },
    topNewBuys: [
      { cusip: "874039100", nameOfIssuer: "TAIWAN SEMICONDUCTOR MFG LTD", action: "NEW_BUY", currentValueUsd: 164200000, shareDeltaPct: 100, portfolioPct: 3.93 },
    ],
    topIncreased: [
      { cusip: "64110L106", nameOfIssuer: "NETFLIX INC", action: "INCREASED", valueDeltaUsd: 82400000, shareDeltaPct: 48.2, portfolioPct: 4.15 },
    ],
    topTrimmed: [],
    topSoldOut: [],
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}

export function getSampleConsensus() {
  const payload = {
    source: "sec-edgar-13f-consensus-calibrated-sample",
    scannedFunds: [
      { slug: "berkshire", manager: "Warren Buffett", filingDate: "2026-11-16" },
      { slug: "duquesne", manager: "Stanley Druckenmiller", filingDate: "2026-11-16" },
      { slug: "appaloosa", manager: "David Tepper", filingDate: "2026-11-16" },
      { slug: "coatue", manager: "Philippe Laffont", filingDate: "2026-11-16" },
      { slug: "bridgewater", manager: "Ray Dalio", filingDate: "2026-11-16" },
    ],
    summary: { fundsScanned: 5, multiFundPositions: 22, highConvictionAccumulation: 6 },
    consensus: [
      {
        cusip: "02079K305",
        nameOfIssuer: "ALPHABET INC",
        fundsHoldingCount: 4,
        newBuysCount: 1,
        buyersCount: 3,
        sellersCount: 0,
        netBuyers: 3,
        totalWhaleValueUsd: 3820000000,
        signal: "HIGH_CONVICTION_ACCUMULATION",
        consensusScore: 135,
      },
      {
        cusip: "023135106",
        nameOfIssuer: "AMAZON COM INC",
        fundsHoldingCount: 4,
        newBuysCount: 1,
        buyersCount: 2,
        sellersCount: 1,
        netBuyers: 1,
        totalWhaleValueUsd: 4910000000,
        signal: "NET_ACCUMULATION",
        consensusScore: 105,
      },
    ],
  };
  payload.auditReceipt = sha256Receipt(payload);
  return payload;
}
