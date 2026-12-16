#!/usr/bin/env node
/**
 * FundPulse x402 CLI & local stdio MCP server.
 */

import readline from "node:readline";
import { CANONICAL_URL, DEFAULT_FUND_SLUG } from "../src/config.js";
import {
  getSampleConsensus,
  getSampleHoldings,
  getSampleQoqDelta,
  runFundHoldings,
  runFundQoqDelta,
  runWhaleConsensus,
} from "../src/fundEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

function runStdioMcp() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const res = await handleMcpRequest(rpc, { baseUrl: CANONICAL_URL, headers: {} });
      if (res !== null) process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--stdio")) {
    runStdioMcp();
    return;
  }

  if (args.includes("--sample")) {
    console.log(
      JSON.stringify(
        {
          holdings: getSampleHoldings(),
          qoq: getSampleQoqDelta(),
          consensus: getSampleConsensus(),
        },
        null,
        2
      )
    );
    return;
  }

  const hIdx = args.indexOf("--holdings");
  if (hIdx >= 0) {
    const fund = args[hIdx + 1] && !args[hIdx + 1].startsWith("--") ? args[hIdx + 1] : DEFAULT_FUND_SLUG;
    const limit = Number(args[hIdx + 2]) || 15;
    console.log(JSON.stringify(await runFundHoldings({ fund, limit }), null, 2));
    return;
  }

  const qIdx = args.indexOf("--qoq");
  if (qIdx >= 0) {
    const fund = args[qIdx + 1] && !args[qIdx + 1].startsWith("--") ? args[qIdx + 1] : "duquesne";
    const limit = Number(args[qIdx + 2]) || 15;
    console.log(JSON.stringify(await runFundQoqDelta({ fund, limit }), null, 2));
    return;
  }

  const cIdx = args.indexOf("--consensus");
  if (cIdx >= 0) {
    const topN = Number(args[cIdx + 1]) || 5;
    const limit = Number(args[cIdx + 2]) || 15;
    console.log(JSON.stringify(await runWhaleConsensus({ topN, limit }), null, 2));
    return;
  }

  console.log(`FundPulse x402 CLI (${CANONICAL_URL})
Usage:
  fundpulse-x402 --sample
  fundpulse-x402 --holdings [berkshire|duquesne|appaloosa|coatue|bridgewater|CIK] [limit]
  fundpulse-x402 --qoq [duquesne|berkshire|appaloosa|CIK] [limit]
  fundpulse-x402 --consensus [topN] [limit]
  fundpulse-x402 --stdio`);
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
