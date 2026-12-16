# Installing FundPulse x402 MCP

## Option 1: Remote Streamable HTTP MCP
```json
{
  "mcpServers": {
    "fundpulse": {
      "url": "https://fundpulse.psyverse.fun/mcp"
    }
  }
}
```

## Option 2: Zero-Config Local stdio MCP
```json
{
  "mcpServers": {
    "fundpulse": {
      "command": "npx",
      "args": ["-y", "github:gewenbo01-debug/fundpulse-x402", "--stdio"]
    }
  }
}
```
