/**
 * 5-Chain EVM USDC/USDT Transfer Verifier + HMAC-SHA256 Kit Token + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildFundPulseKitFiles, buildSampleKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildFundPulseKitFiles(), rootDir = "fundpulse-13f-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildSampleZipBuffer() {
  return buildZipBuffer(buildSampleKitFiles(), "fundpulse-sample-kit/");
}

export function getKitManifest() {
  const files = buildFundPulseKitFiles();
  return {
    kitName: "FundPulse SEC 13F-HR Whale Kit",
    version: "1.0.0",
    priceUsd: PRICING.kitUsd,
    totalFiles: files.length,
    totalLines: files.reduce((acc, f) => acc + f.content.split("\n").length, 0),
    files: files.map((f) => ({ name: f.name, bytes: Buffer.byteLength(f.content, "utf8") })),
  };
}

export function issueKitToken({ payer, chain, tokenSymbol, txHash, amountUsd }) {
  const payload = Buffer.from(
    JSON.stringify({ payer, chain, tokenSymbol, txHash, amountUsd, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyKitToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, reason: "Missing or malformed token" };
  }
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(payload).digest("base64url");
  if (!sig || sig.length !== expected.length) {
    return { valid: false, reason: "Invalid signature length" };
  }
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { valid: false, reason: "Signature mismatch" };
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return { valid: true, ...data };
  } catch {
    return { valid: false, reason: "Corrupted token payload" };
  }
}

export function inspectStablecoinLogs({ chainKey, logs = [] }) {
  const cfg = EVM_PAYMENT_CHAINS[chainKey];
  if (!cfg) return { matched: false, reason: `Unsupported chain: ${chainKey}` };
  const targetAddr = PAY_TO_ADDRESS.toLowerCase();

  for (const log of logs) {
    const tokenEntry = Object.entries(cfg.tokens).find(
      ([, meta]) => meta.address.toLowerCase() === String(log.address || "").toLowerCase()
    );
    if (!tokenEntry) continue;
    const topics = log.topics || [];
    if (String(topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
    if (topics.length < 3) continue;
    const toAddr = `0x${String(topics[2]).slice(-40)}`.toLowerCase();
    if (toAddr !== targetAddr) continue;

    const fromAddr = `0x${String(topics[1]).slice(-40)}`.toLowerCase();
    const rawAmount = BigInt(log.data || "0x0");
    const [tokenSymbol, tokenMeta] = tokenEntry;
    const divisor = BigInt(10 ** tokenMeta.decimals);
    const amountUsd = Number(rawAmount) / Number(divisor);

    if (rawAmount >= BigInt(PRICING.kitAtomic)) {
      return {
        matched: true,
        chain: chainKey,
        tokenSymbol,
        from: fromAddr,
        to: toAddr,
        amountAtomic: rawAmount.toString(),
        amountUsd: Number(amountUsd.toFixed(2)),
      };
    }
  }

  return { matched: false, reason: `No >= $${PRICING.kitUsd} USDC/USDT transfer to ${PAY_TO_ADDRESS} found in logs.` };
}

async function rpcGetReceipt(rpcUrls, txHash, fetchFn = fetch) {
  let lastErr = null;
  for (const rpcUrl of rpcUrls) {
    try {
      const res = await fetchFn(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json.result) return json.result;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

export async function verifyOnChainStablecoinOrder({ chain = "base", txHash = "" }, fetchFn = fetch) {
  const chainKey = String(chain || "base").toLowerCase();
  const cfg = EVM_PAYMENT_CHAINS[chainKey];
  if (!cfg) return { ok: false, status: 400, error: `Unsupported chain: ${chain}` };
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(txHash || "").trim())) {
    return { ok: false, status: 400, error: "Invalid txHash. Expected 0x + 64 hex chars." };
  }

  try {
    const receipt = await rpcGetReceipt(cfg.rpcUrls || [cfg.rpcUrl], txHash.trim(), fetchFn);
    if (!receipt || receipt.status !== "0x1") {
      return { ok: false, status: 400, error: "Transaction receipt not found or reverted on-chain." };
    }
    const inspected = inspectStablecoinLogs({ chainKey, logs: receipt.logs || [] });
    if (!inspected.matched) {
      return { ok: false, status: 400, error: inspected.reason };
    }
    const token = issueKitToken({
      payer: inspected.from,
      chain: chainKey,
      tokenSymbol: inspected.tokenSymbol,
      txHash: txHash.trim(),
      amountUsd: inspected.amountUsd,
    });
    return {
      ok: true,
      status: 200,
      chain: cfg.name,
      tokenSymbol: inspected.tokenSymbol,
      amountUsd: inspected.amountUsd,
      txUrl: `${cfg.explorer}${txHash.trim()}`,
      downloadToken: token,
      downloadUrl: `/api/download-kit?token=${encodeURIComponent(token)}`,
    };
  } catch (err) {
    return { ok: false, status: 502, error: `RPC verification failed: ${err.message}` };
  }
}
