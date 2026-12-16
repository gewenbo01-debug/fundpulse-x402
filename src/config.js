/**
 * Core configuration for FundPulse x402 (SEC EDGAR Form 13F-HR Institutional Whale Radar).
 */

export const SERVICE_ID = "fundpulse-x402";
export const SERVICE_NAME = "FundPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://fundpulse.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/fundpulse-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/fundpulse-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/fundpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.FUNDPULSE_LICENSE_SECRET || "fundpulse-x402-13f-kit-secret-2026";

export const PRICING = {
  holdingsAtomic: "10000", // $0.01 USDC on Base
  qoqDeltaAtomic: "15000", // $0.015 USDC on Base
  consensusAtomic: "20000", // $0.02 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const SEC_SUBMISSIONS_BASE = "https://data.sec.gov/submissions";
export const SEC_ARCHIVES_BASE = "https://www.sec.gov/Archives/edgar/data";
export const SEC_USER_AGENT = "PsyverseResearch contact@psyverse.fun";
export const DEFAULT_FUND_SLUG = "berkshire";

export const CURATED_FUNDS = {
  berkshire: { cik: "0001067983", name: "Berkshire Hathaway Inc", manager: "Warren Buffett" },
  duquesne: { cik: "0001536411", name: "Duquesne Family Office LLC", manager: "Stanley Druckenmiller" },
  appaloosa: { cik: "0001656456", name: "Appaloosa LP", manager: "David Tepper" },
  coatue: { cik: "0001135730", name: "Coatue Management LLC", manager: "Philippe Laffont" },
  bridgewater: { cik: "0001350694", name: "Bridgewater Associates, LP", manager: "Ray Dalio" },
  tiger: { cik: "0001167483", name: "Tiger Global Management LLC", manager: "Chase Coleman" },
  viking: { cik: "0001103804", name: "Viking Global Investors LP", manager: "Andreas Halvorsen" },
  lonepine: { cik: "0001061165", name: "Lone Pine Capital LLC", manager: "Stephen Mandel" },
  altimeter: { cik: "0001541617", name: "Altimeter Capital Management, LP", manager: "Brad Gerstner" },
  baupost: { cik: "0001061768", name: "Baupost Group LLC", manager: "Seth Klarman" },
  point72: { cik: "0001603466", name: "Point72 Asset Management, L.P.", manager: "Steve Cohen" },
  thirdpoint: { cik: "0001040273", name: "Third Point LLC", manager: "Dan Loeb" },
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"],
    tokens: { USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 } },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://1rpc.io/arb"],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: ["https://mainnet.optimism.io", "https://optimism-rpc.publicnode.com", "https://1rpc.io/op"],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic", "https://polygon-rpc.com"],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: ["https://ethereum-rpc.publicnode.com", "https://1rpc.io/eth", "https://cloudflare-eth.com"],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
};

export const FUNDPULSE_GUIDES = [
  {
    slug: "sec-13f-hr-xml-consolidation-guide",
    title: "SEC Form 13F-HR XML Consolidation: Fixing Split otherManager Rows & Dollar Units",
    description:
      "Why raw SEC EDGAR 13F-HR infotable.xml parsers double-count or fragment positions across otherManager sub-entities and how to aggregate by CUSIP.",
    summary:
      "Institutional managers like Berkshire Hathaway split single tickers (such as Ally Financial or Apple) across multiple otherManager lines in 13F-HR XML. Consolidating by CUSIP and Put/Call type plus verifying exact dollar scaling (post-2023 SEC format) yields accurate portfolio weights.",
    faqs: [
      {
        q: "Does SEC Form 13F-HR XML report value in dollars or thousands?",
        a: "Since the January 2023 SEC modernization rule, Form 13F-HR infotable.xml reports value in exact whole US dollars (e.g. tableValueTotal=304196581325 for $304.2B), not thousands.",
      },
      {
        q: "Why does the same CUSIP appear multiple times in a single 13F-HR XML?",
        a: "Large holding companies report sub-entity allocations using the otherManager tag. Grouping by (cusip, putCall) produces the true fund-wide position size.",
      },
    ],
  },
  {
    slug: "hedge-fund-qoq-13f-delta-tracking",
    title: "Tracking Hedge Fund QoQ 13F-HR Deltas: New Buys, Conviction Adds & Full Exits",
    description:
      "Diff consecutive SEC 13F-HR filings to separate genuine new institutional entries from routine share trims and compute portfolio turnover.",
    summary:
      "Comparing Q vs Q-1 13F-HR filings by share count (sshPrnamt) rather than USD market value prevents stock price moves from masquerading as active buying.",
    faqs: [
      {
        q: "How does /api/13f/qoq-delta classify position changes?",
        a: "It matches (cusip, putCall) across the two latest 13F-HR filings by share count into NEW_BUY, INCREASED, UNCHANGED, TRIMMED, or SOLD_OUT, and computes exact shareDeltaPct and turnoverPct.",
      },
      {
        q: "Does FundPulse require a paid SEC API key or Polygon subscription?",
        a: "No. FundPulse queries official SEC EDGAR submissions and Archives XML directly with zero API keys and settles at $0.01-$0.02 Base USDC via x402.",
      },
    ],
  },
  {
    slug: "multi-fund-institutional-crowding-consensus",
    title: "Multi-Fund 13F Crowding Consensus: Spotting Overlapping Billionaire Buys",
    description:
      "Scan Duquesne, Appaloosa, Coatue, Tiger Global, Viking, and Berkshire 13F-HRs in parallel to detect multi-fund accumulation and crowding risk.",
    summary:
      "When multiple independent hedge funds initiate or increase the same CUSIP in the same quarter, institutional sponsorship increases—while high crowding flags reversal risk if funds exit together.",
    faqs: [
      {
        q: "How does /api/13f/consensus score institutional crowding?",
        a: "It aggregates consolidated holdings and QoQ directions across top N active funds, ranking issuers by fundsHoldingCount, netBuyers (NEW_BUY + INCREASED minus sellers), and totalWhaleValueUsd.",
      },
      {
        q: "Can I query custom SEC CIKs outside the 12 curated funds?",
        a: "Yes. Pass any 1-to-10-digit numeric SEC CIK (e.g. 0001067983) to /api/13f/holdings or /api/13f/qoq-delta.",
      },
    ],
  },
  {
    slug: "zero-ssrf-sec-edgar-13f-architecture",
    title: "Building Zero-SSRF SEC EDGAR 13F Pipelines for Autonomous AI Agents",
    description:
      "Harden SEC filing agents with fixed EDGAR host whitelists, strict CIK regex validation, TTL caching, and SHA-256 audit receipts.",
    summary:
      "Allowing agents to pass arbitrary filing URLs invites SSRF. Pinning fixed data.sec.gov and www.sec.gov origins with strict numeric CIK and accession regexes keeps autonomous equity pipelines deterministic.",
    faqs: [
      {
        q: "How does FundPulse prevent SSRF on SEC EDGAR requests?",
        a: "FundPulse accepts only curated fund slugs or 10-digit numeric CIKs (^\\d{1,10}$) and constructs all requests strictly against fixed SEC EDGAR hosts.",
      },
      {
        q: "Are responses deterministic for agent verification?",
        a: "Every paid response includes filing accessionNumber, periodOfReport, and a SHA-256 auditReceipt over the structured payload.",
      },
    ],
  },
  {
    slug: "mcp-and-x402-institutional-13f-workflow",
    title: "Wiring SEC 13F-HR Whale Data into Claude Desktop, Cursor & Quant Agents",
    description:
      "Use 6 read-only annotated MCP tools, Base USDC x402 endpoints, or the $19 FundPulse 13F Kit ZIP in equity research workflows.",
    summary:
      "Run local npx --stdio research in Cursor or settle autonomous $0.01-$0.02 Base USDC x402 queries in production using one unified 13F-HR engine.",
    faqs: [
      {
        q: "Are all FundPulse MCP tools read-only and annotated?",
        a: "Yes. All 6 tools declare readOnlyHint: true, destructiveHint: false, idempotentHint: true, and openWorldHint: true.",
      },
      {
        q: "What is included in the $19 FundPulse 13F Kit ZIP?",
        a: "An 8-file zero-dependency Node.js + Python toolkit containing the 13F-HR XML aggregator, QoQ diff engine, multi-fund consensus scanner, and x402 Base USDC paywall.",
      },
    ],
  },
];
