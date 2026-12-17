# Xpulse AI

A trading agent on X Layer. An AI suggests a trade and fixed rules decide if it happens.

**[Third place, OKX Build X Season 2](https://x.com/XLayerOfficial/status/2046945713796645048)** (X Layer Arena, April 2026)

[Live site](https://xpulse-ai.vercel.app) · [Demo video](https://youtu.be/G6UmzfpZO58) (shows the original hackathon dashboard) · [Agent wallet on OKLink](https://www.oklink.com/xlayer/address/0x3480690b1D9337Bb6e3ea471C7a5a84861563Bfd)

![Xpulse AI: live price moves against the agent's buy and sell limits](docs/portfolio-preview.png)

## What it did

The agent's wallet made 26 swaps from OKB to WETH through OKX DEX in April 2026, at 0.0005 OKB each. It also wrapped OKB into WOKB 16 times. A wrap is not a market trade, so the site counts it separately. Every transaction is in [`data/onchain-history.json`](data/onchain-history.json) and links to the explorer.

It is not running now. It was a hackathon build that traded tiny amounts, not investment advice or a product to put money into.

## How one run works

1. Read prices and 24-hour moves for BTC, ETH, OKB, SOL and LINK from CoinGecko.
2. Ask gpt-oss-120b on Groq to suggest buy, sell or hold. The April 2026 trades used Llama 3.3, which Groq has since retired.
3. Check the suggestion against the rules below.
4. If every rule passes, get a route from the OKX DEX aggregator, sign it with the agent's wallet and send it on X Layer. If one fails, send nothing.

## The rules

| Rule | Limit |
|---|---|
| Price must have moved in 24 hours | 1% or more |
| To buy | Up 1.5% or more |
| To sell | Down 4% or more |
| Confidence, scored from the size of the move | 60% or more |
| Trade size | 0.001 OKB at most |
| Wallet balance | The trade plus 0.001 OKB for gas |
| Network | Must be X Layer, or the run stops |

The numbers live in [`src/config/rules.json`](src/config/rules.json) and the logic in [`src/lib/rules.ts`](src/lib/rules.ts). The live agent and the site's dry run call the same function.

## The site

- **Gauge:** each coin's real 24-hour move drawn against the buy and sell limits.
- **Dry run:** ask the AI for a trade or pick one, and see which rules pass. It uses live prices and stops before the trade. It loads no key and sends nothing.
- **Trades:** the full on-chain history, rebuilt from X Layer with `pnpm history`.

If live prices are missing, the site says so. It never fills the gap with sample numbers.

## Run it

You need Node.js 18 or newer and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/ritesh59697/xpulse-ai.git
cd xpulse-ai
pnpm install
cp .env.example .env.local
pnpm dev
```

The page needs no keys. Add `GROQ_API_KEY` to turn on the AI suggestion.

### Run the agent

This spends real OKB. Use a dedicated wallet. Fill in the live agent section of `.env.local`, then:

```bash
pnpm agent
```

Set `AGENT_LOOP=true` to repeat every 15 minutes while the process is open.

On a server, `POST /api/agent` runs one cycle. It needs the header `Authorization: Bearer <AGENT_TRIGGER_SECRET>`, and refuses every request if that variable is not set.

## Code map

| Path | What it does |
|---|---|
| `src/agent/xpulse-agent.ts` | The live agent: data, AI, decision, swap |
| `src/lib/rules.ts` | The rules, shared by the agent and the site |
| `src/lib/market.ts` | Prices, AI suggestion and wallet balance for the site |
| `src/app/api/dry-run` | Runs the rules on live data, never trades |
| `src/app/api/agent` | Locked trigger for a real cycle |
| `scripts/build-history.mjs` | Rebuilds the trade history from the chain |
| `.agents/skills` | OKX Onchain OS skill files used while building |

## License

MIT. Built by [Ritesh Kumar](https://ritesh-xyz.vercel.app) ([@Ritesh5969](https://x.com/Ritesh5969)).
