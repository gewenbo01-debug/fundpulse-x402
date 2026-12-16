/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import {
  BASE_USDC_ADDRESS,
  DEFAULT_FUND_SLUG,
  FACILITATOR_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
} from "./config.js";
import { getSampleHoldings } from "./fundEngine.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  bazaarMeta = null,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const method = bazaarMeta?.method || "GET";
  const queryParams = bazaarMeta?.queryParams || {
    fund: DEFAULT_FUND_SLUG,
    limit: "20",
  };
  const bodyParams = bazaarMeta?.bodyParams || {
    fund: DEFAULT_FUND_SLUG,
    limit: 20,
  };
  const requiredParams = bazaarMeta?.requiredParams || [];
  const outputExample = bazaarMeta?.outputExample || getSampleHoldings();

  const inputSchemaProps =
    method === "GET"
      ? {
          queryParams: {
            type: "object",
            properties: Object.fromEntries(Object.keys(queryParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        }
      : {
          body: {
            type: "object",
            properties: Object.fromEntries(Object.keys(bodyParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        };

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: bazaarMeta?.name || "FundPulse x402",
        discoverable: true,
        category: "finance",
        tags: ["sec-edgar", "13f-hr", "hedge-funds", "institutional-holdings", "berkshire", "x402"],
        info: {
          input: {
            type: "http",
            method,
            ...(method === "GET" ? { queryParams } : { bodyParams }),
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: method },
                ...inputSchemaProps,
              },
              required: ["method", method === "GET" ? "queryParams" : "body"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
              required: ["type"],
            },
          },
          required: ["input", "output"],
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      sample_fund: DEFAULT_FUND_SLUG,
      note: "For the $19 FundPulse 13F-HR Kit ZIP, verify txHash on-chain or visit psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }) {
  return encodeBase64Json({
    x402Version: 2,
    accepts: [buildPaymentRequirements({ amountAtomic, resourceUrl, description })],
  });
}

export function extractPaymentHeader(headers = {}) {
  const raw =
    headers["payment-signature"] ||
    headers["PAYMENT-SIGNATURE"] ||
    headers["x-payment"] ||
    headers["X-PAYMENT"];
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith("{")) return JSON.parse(trimmed);
    return JSON.parse(Buffer.from(trimmed, "base64").toString("utf8"));
  } catch {
    return { raw: trimmed };
  }
}

function buildFacilitatorRequirements({ paymentPayload, amountAtomic, resourceUrl, description }) {
  const base = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const version = Number(paymentPayload?.x402Version || 2);
  if (version === 1) {
    return {
      scheme: "exact",
      network: "base",
      maxAmountRequired: String(amountAtomic),
      resource: resourceUrl,
      description,
      mimeType: "application/json",
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      asset: BASE_USDC_ADDRESS,
      extra: { name: "USD Coin", version: "2" },
    };
  }
  const accepted =
    paymentPayload?.accepted && typeof paymentPayload.accepted === "object" ? paymentPayload.accepted : {};
  return {
    ...base,
    ...accepted,
    scheme: "exact",
    network: accepted.network === "base" ? "base" : "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
  };
}

export async function verifyAndSettleX402({
  paymentPayload,
  amountAtomic,
  resourceUrl,
  description,
  fetchFn = fetch,
}) {
  if (!paymentPayload || typeof paymentPayload !== "object" || paymentPayload.raw) {
    return { ok: false, reason: "Malformed PAYMENT-SIGNATURE / X-PAYMENT payload." };
  }

  const paymentRequirements = buildFacilitatorRequirements({
    paymentPayload,
    amountAtomic,
    resourceUrl,
    description,
  });

  const body = JSON.stringify({
    x402Version: paymentPayload.x402Version || 2,
    paymentPayload,
    paymentRequirements,
  });

  const verifyRes = await fetchFn(`${FACILITATOR_URL}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(8000),
  });
  const verifyJson = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verifyJson.isValid) {
    return {
      ok: false,
      reason: verifyJson.invalidReason || verifyJson.error || `Verify failed (HTTP ${verifyRes.status})`,
    };
  }

  const settleRes = await fetchFn(`${FACILITATOR_URL}/settle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(12000),
  });
  const settleJson = await settleRes.json().catch(() => ({}));
  if (!settleRes.ok || !settleJson.success) {
    return {
      ok: false,
      reason: settleJson.errorReason || settleJson.error || `Settle failed (HTTP ${settleRes.status})`,
    };
  }

  return {
    ok: true,
    payer: verifyJson.payer || settleJson.payer || null,
    settlement: settleJson,
  };
}
