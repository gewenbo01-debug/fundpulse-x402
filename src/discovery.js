/**
 * Discovery descriptors for FundPulse x402:
 * /.well-known/x402.json, /.well-known/mcp.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  CURATED_FUNDS,
  DEFAULT_FUND_SLUG,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleConsensus, getSampleHoldings, getSampleQoqDelta } from "./fundEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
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
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/13f/holdings`,
      pricing: "$0.01 USDC (Base)",
      description:
        "Consolidated SEC EDGAR Form 13F-HR portfolio by CUSIP & Put/Call, HHI concentration, and top weights ($0.01 Base USDC)",
      accepts: buildAccept(
        PRICING.holdingsAtomic,
        "SEC EDGAR Form 13F-HR consolidated whale holdings ($0.01 Base USDC)",
        `${baseUrl}/api/13f/holdings`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/13f/qoq-delta`,
      pricing: "$0.015 USDC (Base)",
      description:
        "Quarter-over-Quarter 13F-HR diff engine classifying NEW_BUY, INCREASED, TRIMMED, and SOLD_OUT positions ($0.015 Base USDC)",
      accepts: buildAccept(
        PRICING.qoqDeltaAtomic,
        "SEC EDGAR Form 13F-HR QoQ position delta & turnover ($0.015 Base USDC)",
        `${baseUrl}/api/13f/qoq-delta`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/13f/consensus`,
      pricing: "$0.02 USDC (Base)",
      description:
        "Multi-fund institutional 13F crowding & net-buyer consensus across top hedge funds ($0.02 Base USDC)",
      accepts: buildAccept(
        PRICING.consensusAtomic,
        "Multi-fund SEC 13F-HR crowding consensus radar ($0.02 Base USDC)",
        `${baseUrl}/api/13f/consensus`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — SEC EDGAR 13F-HR Institutional Whale & QoQ Consensus Intelligence`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/holdings`,
    resources: [
      `${baseUrl}/api/13f/holdings`,
      `${baseUrl}/api/13f/qoq-delta`,
      `${baseUrl}/api/13f/consensus`,
    ],
    accepts: endpoints[0].accepts,
    endpoints,
    discovery: {
      mcp: `${baseUrl}/mcp`,
      mcpManifest: `${baseUrl}/.well-known/mcp.json`,
      openapi: `${baseUrl}/openapi.json`,
      llms: `${baseUrl}/llms.txt`,
    },
    hub: HUB_URL,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_ID,
    displayName: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-API-key SEC EDGAR Form 13F-HR institutional whale holdings, QoQ share deltas, and multi-fund crowding consensus.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
    x402: {
      network: "eip155:8453",
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      endpoints: [
        { path: "/api/13f/holdings", method: "GET", priceUsd: "0.01", amountAtomic: PRICING.holdingsAtomic },
        { path: "/api/13f/qoq-delta", method: "GET", priceUsd: "0.015", amountAtomic: PRICING.qoqDeltaAtomic },
        { path: "/api/13f/consensus", method: "GET", priceUsd: "0.02", amountAtomic: PRICING.consensusAtomic },
      ],
    },
    freeEndpoints: [
      "/api/health",
      "/api/funds",
      "/api/sample/holdings",
      "/api/sample/qoq",
      "/api/sample/consensus",
      "/api/sample-kit",
      "/mcp",
    ],
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  const fundSlugs = Object.keys(CURATED_FUNDS).join(", ");
  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key SEC EDGAR Form 13F-HR institutional whale holdings, Quarter-over-Quarter position deltas, and multi-fund crowding consensus via Base USDC x402 & MCP.",
      contact: {
        name: "Psyverse",
        url: PAYMENT_PORTAL,
      },
      "x-guidance":
        `1. Test FREE /api/funds, /api/sample/holdings, /api/sample/qoq, /api/sample/consensus, or /mcp first. 2. Paid x402 routes require EIP-3009 USDC on Base (eip155:8453) to ${PAY_TO_ADDRESS} via PAYMENT-SIGNATURE ($0.01-$0.02). 3. Supported fund slugs: ${fundSlugs} (or any 10-digit SEC CIK). 4. Unlock the $19 FundPulse 13F Kit ZIP via POST /api/verify-tx.`,
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Service health & paid endpoint metadata",
          security: [],
          responses: { "200": { description: "Healthy" } },
        },
      },
      "/api/funds": {
        get: {
          operationId: "listCuratedFunds",
          summary: "List 12 curated top institutional 13F-HR filers and SEC CIKs",
          security: [],
          responses: { "200": { description: "Curated hedge funds & family offices" } },
        },
      },
      "/api/sample/holdings": {
        get: {
          operationId: "sampleHoldings",
          summary: "Free calibrated SEC Form 13F-HR holdings sample",
          security: [],
          responses: {
            "200": {
              description: "Sample 13F-HR holdings JSON",
              content: { "application/json": { example: getSampleHoldings() } },
            },
          },
        },
      },
      "/api/sample/qoq": {
        get: {
          operationId: "sampleQoqDelta",
          summary: "Free calibrated SEC Form 13F-HR QoQ delta sample",
          security: [],
          responses: {
            "200": {
              description: "Sample QoQ 13F-HR delta JSON",
              content: { "application/json": { example: getSampleQoqDelta() } },
            },
          },
        },
      },
      "/api/sample/consensus": {
        get: {
          operationId: "sampleConsensus",
          summary: "Free calibrated multi-fund 13F crowding consensus sample",
          security: [],
          responses: {
            "200": {
              description: "Sample consensus JSON",
              content: { "application/json": { example: getSampleConsensus() } },
            },
          },
        },
      },
      "/api/13f/holdings": {
        get: {
          operationId: "get13fHoldingsX402",
          summary: "Consolidated SEC EDGAR Form 13F-HR portfolio by CUSIP ($0.01 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "fund", in: "query", required: false, schema: { type: "string", default: DEFAULT_FUND_SLUG } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "20" } },
          ],
          responses: {
            "200": {
              description: "Consolidated 13F-HR holdings & HHI concentration",
              content: { "application/json": { example: getSampleHoldings() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "post13fHoldingsX402",
          summary: "Consolidated SEC EDGAR Form 13F-HR portfolio via POST ($0.01 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    fund: { type: "string", default: DEFAULT_FUND_SLUG },
                    limit: { type: "number", default: 20 },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Consolidated 13F-HR holdings & HHI concentration",
              content: { "application/json": { example: getSampleHoldings() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/13f/qoq-delta": {
        get: {
          operationId: "get13fQoqDeltaX402",
          summary: "Quarter-over-Quarter 13F-HR diff: NEW_BUY, INCREASED, TRIMMED, SOLD_OUT ($0.015 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.015", currency: "USD" },
          },
          parameters: [
            { name: "fund", in: "query", required: false, schema: { type: "string", default: "duquesne" } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "20" } },
          ],
          responses: {
            "200": {
              description: "QoQ institutional position deltas and turnover",
              content: { "application/json": { example: getSampleQoqDelta() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "post13fQoqDeltaX402",
          summary: "Quarter-over-Quarter 13F-HR diff via POST ($0.015 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.015", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    fund: { type: "string", default: "duquesne" },
                    limit: { type: "number", default: 20 },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "QoQ institutional position deltas and turnover",
              content: { "application/json": { example: getSampleQoqDelta() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/13f/consensus": {
        get: {
          operationId: "get13fConsensusX402",
          summary: "Multi-fund institutional 13F crowding & net-buyer consensus ($0.02 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.02", currency: "USD" },
          },
          parameters: [
            { name: "topN", in: "query", required: false, schema: { type: "string", default: "5" } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "20" } },
          ],
          responses: {
            "200": {
              description: "Multi-fund institutional crowding & net accumulation consensus",
              content: { "application/json": { example: getSampleConsensus() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "post13fConsensusX402",
          summary: "Multi-fund institutional 13F consensus via POST ($0.02 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.02", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    topN: { type: "number", default: 5 },
                    limit: { type: "number", default: 20 },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Multi-fund institutional crowding & net accumulation consensus",
              content: { "application/json": { example: getSampleConsensus() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/mcp": {
        post: {
          operationId: "mcpEndpoint",
          summary: "Streamable HTTP MCP server (6 read-only tools)",
          security: [],
          responses: { "200": { description: "JSON-RPC 2.0 MCP response" } },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key SEC EDGAR Form 13F-HR institutional whale portfolio consolidator, QoQ position delta diff engine, and multi-fund crowding consensus via Base USDC x402 & MCP.

## Base URL
${baseUrl}

## Paid x402 Endpoints (Base USDC eip155:8453)
- GET/POST ${baseUrl}/api/13f/holdings ($0.01) — Consolidated Form 13F-HR portfolio by CUSIP + HHI concentration
- GET/POST ${baseUrl}/api/13f/qoq-delta ($0.015) — Quarter-over-Quarter NEW_BUY, INCREASED, TRIMMED, SOLD_OUT diff
- GET/POST ${baseUrl}/api/13f/consensus ($0.02) — Multi-fund hedge-fund crowding & net-buyer consensus

## Free Endpoints & MCP
- GET ${baseUrl}/api/funds
- GET ${baseUrl}/api/sample/holdings
- GET ${baseUrl}/api/sample/qoq
- GET ${baseUrl}/api/sample/consensus
- POST ${baseUrl}/mcp (Streamable HTTP MCP · 6 read-only tools)
- GET ${baseUrl}/api/sample-kit (Free 2-file starter ZIP)

## $19 FundPulse SEC 13F-HR Kit ZIP (8 production files)
Pay $19 USDC/USDT on Base, Arbitrum, Optimism, Polygon, or Ethereum to ${PAY_TO_ADDRESS} (gewenbo.eth), or $19 via PayPal (https://paypal.me/gewenbo888/19), then verify txHash at POST ${baseUrl}/api/verify-tx.
Or unlock all kits in the $59 Sovereign AI Bundle at ${HUB_URL}.
`;
}
