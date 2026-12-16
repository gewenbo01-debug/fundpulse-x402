/**
 * Streamable HTTP & stdio MCP Server for FundPulse x402.
 */

import {
  CANONICAL_URL,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  getSampleConsensus,
  getSampleHoldings,
  getSampleQoqDelta,
  runFundHoldings,
  runFundQoqDelta,
  runWhaleConsensus,
  validateConsensusParams,
  validateHoldingsParams,
} from "./fundEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const FUND_PATTERN = "^[a-zA-Z0-9-]{2,32}$";

const TOOL_LIST = [
  {
    name: "get_13f_holdings",
    description:
      "Fetch consolidated SEC EDGAR Form 13F-HR institutional whale holdings (merges split otherManager rows, computes HHI & weights; or pass sample=true).",
    annotations: {
      title: "SEC 13F-HR Whale Holdings",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        fund: { type: "string", pattern: FUND_PATTERN, description: "Fund slug (e.g. berkshire, duquesne, appaloosa) or 10-digit SEC CIK" },
        limit: { type: "integer", minimum: 1, maximum: 100, description: "Max holdings returned (default 20)" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "get_13f_qoq_delta",
    description:
      "Diff the latest two SEC Form 13F-HR filings for any hedge fund into NEW_BUY, INCREASED, TRIMMED, and SOLD_OUT positions (or pass sample=true).",
    annotations: {
      title: "SEC 13F-HR QoQ Delta Diff",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        fund: { type: "string", pattern: FUND_PATTERN, description: "Fund slug or 10-digit SEC CIK" },
        limit: { type: "integer", minimum: 1, maximum: 100, description: "Max rows per action bucket (default 20)" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "scan_13f_consensus",
    description:
      "Scan multiple top Q3 2026 hedge funds in parallel to detect multi-fund crowding & net QoQ institutional accumulation (or pass sample=true).",
    annotations: {
      title: "Multi-Fund 13F Crowding Radar",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        topN: { type: "integer", minimum: 2, maximum: 8, description: "Number of curated top funds to scan (default 5)" },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Max consensus stocks returned (default 20)" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "get_13f_holdings_paid",
    description:
      "Paid x402 endpoint ($0.01 Base USDC): consolidated SEC 13F-HR portfolio with HHI & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid SEC 13F Holdings (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        fund: { type: "string", pattern: FUND_PATTERN },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
    },
  },
  {
    name: "get_13f_qoq_delta_paid",
    description:
      "Paid x402 endpoint ($0.015 Base USDC): QoQ 13F-HR share deltas, turnover & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid SEC 13F QoQ Delta (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        fund: { type: "string", pattern: FUND_PATTERN },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
    },
  },
  {
    name: "scan_13f_consensus_paid",
    description:
      "Paid x402 endpoint ($0.02 Base USDC): multi-fund institutional crowding consensus with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Multi-Fund 13F Consensus (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        topN: { type: "integer", minimum: 2, maximum: 8 },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function toolResult(data, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    isError,
  };
}

async function runPaidMcpTool({ headers, baseUrl, pathname, amountAtomic, description, runner }) {
  const resourceUrl = `${baseUrl}${pathname}`;
  const paymentPayload = extractPaymentHeader(headers);
  if (!paymentPayload) {
    return toolResult(buildPaymentRequiredBody({ amountAtomic, resourceUrl, description }), true);
  }
  const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
  if (!settled.ok) {
    return toolResult(
      {
        ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description }),
        verificationFailedReason: settled.reason,
      },
      true
    );
  }
  const out = await runner();
  return toolResult({ ...out, x402_settlement: settled.settlement }, false);
}

export async function handleMcpRequest(rpc, { baseUrl = CANONICAL_URL, headers = {} } = {}) {
  if (!rpc || typeof rpc !== "object") {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC request");
  }
  const { id = null, method, params = {} } = rpc;

  if (method === "notifications/initialized") return null;

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: params?.protocolVersion || "2025-03-26",
        serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
        capabilities: { tools: { listChanged: false } },
      },
    };
  }

  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOL_LIST } };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "get_13f_holdings") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleHoldings()) };
        const chk = validateHoldingsParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runFundHoldings(args)) };
      }

      if (toolName === "get_13f_qoq_delta") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleQoqDelta()) };
        const chk = validateHoldingsParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runFundQoqDelta(args)) };
      }

      if (toolName === "scan_13f_consensus") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleConsensus()) };
        const chk = validateConsensusParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runWhaleConsensus(args)) };
      }

      if (toolName === "get_13f_holdings_paid") {
        const chk = validateHoldingsParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        const result = await runPaidMcpTool({
          headers,
          baseUrl,
          pathname: "/api/13f/holdings",
          amountAtomic: PRICING.holdingsAtomic,
          description: "Consolidated SEC EDGAR 13F-HR holdings ($0.01 Base USDC)",
          runner: () => runFundHoldings(args),
        });
        return { jsonrpc: "2.0", id, result };
      }

      if (toolName === "get_13f_qoq_delta_paid") {
        const chk = validateHoldingsParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        const result = await runPaidMcpTool({
          headers,
          baseUrl,
          pathname: "/api/13f/qoq-delta",
          amountAtomic: PRICING.qoqDeltaAtomic,
          description: "Quarter-over-Quarter SEC 13F-HR position delta ($0.015 Base USDC)",
          runner: () => runFundQoqDelta(args),
        });
        return { jsonrpc: "2.0", id, result };
      }

      if (toolName === "scan_13f_consensus_paid") {
        const chk = validateConsensusParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        const result = await runPaidMcpTool({
          headers,
          baseUrl,
          pathname: "/api/13f/consensus",
          amountAtomic: PRICING.consensusAtomic,
          description: "Multi-fund institutional 13F crowding consensus ($0.02 Base USDC)",
          runner: () => runWhaleConsensus(args),
        });
        return { jsonrpc: "2.0", id, result };
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    } catch (err) {
      return { jsonrpc: "2.0", id, result: toolResult({ error: err.message }, true) };
    }
  }

  return jsonRpcError(id, -32601, `Unsupported MCP method: ${method}`);
}
