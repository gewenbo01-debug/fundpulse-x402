# FundPulse x402
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-fundpulse-x402-b0455ae1/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-fundpulse-x402-b0455ae1)


Zero-API-key **SEC EDGAR Form 13F-HR** institutional whale portfolio consolidator, Quarter-over-Quarter (`NEW_BUY` / `INCREASED` / `TRIMMED` / `SOLD_OUT`) diff engine, and multi-fund crowding consensus radar for AI agents and equity researchers via **Base USDC x402** and **MCP**.

## Links

- **Live:** [https://fundpulse.psyverse.fun](https://fundpulse.psyverse.fun)
- **MCP Endpoint:** [https://fundpulse.psyverse.fun/mcp](https://fundpulse.psyverse.fun/mcp)
- **OpenAPI:** [https://fundpulse.psyverse.fun/openapi.json](https://fundpulse.psyverse.fun/openapi.json)
- **GitHub:** [https://github.com/gewenbo01-debug/fundpulse-x402](https://github.com/gewenbo01-debug/fundpulse-x402)
- **Sovereign AI Hub ($59 Bundle):** [https://sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Paid x402 Endpoints (Base USDC `eip155:8453`)

- `GET/POST /api/13f/holdings` (`$0.01`) — Consolidates split `otherManager` 13F-HR XML rows by `(cusip, putCall)`, verifies post-2023 whole-dollar units, and returns HHI concentration + weights.
- `GET/POST /api/13f/qoq-delta` (`$0.015`) — Diffs Q vs Q-1 13F-HR filings by share count into `NEW_BUY`, `INCREASED`, `TRIMMED`, `SOLD_OUT`, and `turnoverPct`.
- `GET/POST /api/13f/consensus` (`$0.02`) — Scans top curated funds (Berkshire, Duquesne, Appaloosa, Coatue, Bridgewater, Tiger, Viking, Lone Pine) for multi-fund crowding.

## Local CLI & stdio MCP

```bash
npx -y github:gewenbo01-debug/fundpulse-x402 --holdings berkshire
npx -y github:gewenbo01-debug/fundpulse-x402 --qoq duquesne
npx -y github:gewenbo01-debug/fundpulse-x402 --consensus 5
npx -y github:gewenbo01-debug/fundpulse-x402 --stdio
```

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun/payment).
