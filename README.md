# Gecko Analyst

> Gecko Analyst helps Solana researchers get an AI memo where every claim cites the CoinGecko call behind it.

**CoinGecko API x Superteam Earn Long Tail hackathon** | Track: **AI Agents**

| | |
|---|---|
| Live app | TODO add Vercel link |
| Demo video (3 min) | TODO add YouTube or Loom link |
| Repo | TODO add GitHub link |

## Screenshots

![Sign in](docs/screens/signin.png)
![Research memo with citations](docs/screens/research.png)
![Why it moved agent](docs/screens/why-it-moved.png)

## What it does

- **Research**: pick a token and watch the CoinGecko calls stream in. The memo has tags like `[F3]`. Each tag opens the exact endpoint and value behind the number.
- **Citation audit**: if the model invents a fact id, the app drops the AI memo and uses the rule based memo. Uncited numbers are flagged on screen.
- **Why it moved**: a tool calling agent (search token, get evidence, get hourly moves) explains a price move. It says clearly that CoinGecko data cannot see news.
- **Memos**: saved memos are hashed with sha256. One click anchors the hash on Solana with a Memo transaction.
- **Agents**: optional Telegram delivery. Each wallet saves its own bot token and chat id in the UI. There are no Telegram env vars.
- Works without an AI key through a rule based memo.

Sign in is MetaMask only (MetaMask Connect Solana). The wallet signs a Sign In With Solana message and the server checks it. Every dashboard has a **Disconnect wallet** button.

## How Coingecko API is used

All CoinGecko calls run on the server in `src/lib/cg.ts`. The key never reaches the browser. The client has an in memory cache and merges duplicate requests. Pro, demo and keyless public base URLs are chosen by `COINGECKO_API_PLAN`.

Evidence is collected in `src/lib/facts.ts`. Every fact gets an id (F1, F2 and so on) and the endpoint that made it. The memo can only cite those ids.

| Endpoint | Used for |
|---|---|
| `/onchain/search/pools` | find a token by name or symbol |
| `/onchain/networks/solana/tokens/{mint}` and `/info` | price, market cap, liquidity, GT Score, mint and freeze authority |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | holder concentration |
| `/onchain/networks/solana/tokens/{mint}/trades` | buy and sell flow |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | hourly candles for Why it moved |
| `/onchain/networks/solana/tokens/multi/{mints}` | batch token data |
| `/onchain/simple/networks/solana/token_price/{mints}` | prices |
| `/onchain/wallets/{address}/balances` | wallet holdings |

The AI model only gets these facts. No data means no claim.

Scores and verdicts shown in the app are this app's own calculation. They are not CoinGecko fields. CoinGecko attribution shows next to the data.

## How Solana is used

- Sign in with Sign In With Solana, checked on the server.
- **Memo anchor**: `/api/analyst/anchor` builds an unsigned Solana Memo transaction (`src/lib/rpc.ts`). The text is `GeckoAnalyst1 <mint> <first 32 hex of sha256>`. The wallet signs and sends it. Only a hash goes onchain, not the memo.
- All research targets Solana token mints.
- Optional `SOLANA_RPC_URL` for sending.

## Judging criteria map

| Criterion | How this project meets it |
|---|---|
| Usefulness | A researcher gets a memo they can check line by line, and prove it was not changed later. |
| Coingecko data at work | Every claim is tied to a CoinGecko endpoint through a fact id. |
| Execution | Rule based fallback works with no AI key. Invented citations are caught and dropped. |
| Solana integration | Wallet sign in, Solana mints and a Memo transaction that anchors the memo hash. |
| Design and demo | Calls stream in live, then the memo appears with clickable citations. Demo video link above. |

## What we built during the hackathon

This project was started on 1 Dec 2026 inside the hackathon window. All code in this repo was written from that date. TODO confirm the first commit date matches.

## Run it

Needs Node 20 or newer and a CoinGecko API key.

```bash
git clone TODO-repo-url
cd gecko-analyst
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Open the app and sign in with MetaMask (the Solana account). Check types with `npm run typecheck`. Production: `npm run build && npm start`. It deploys to Vercel as a normal Next.js app. Set the same variables in the host.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. The `.env.example` file has no real keys.

| Variable | Purpose |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko API key (server only) |
| `COINGECKO_API_PLAN` | `pro` or `demo`. Empty means the public keyless API |
| `SESSION_SECRET` | Long random string that signs the session cookie. Make one with `openssl rand -hex 32` |
| `AI_API_KEY` | Optional. Any OpenAI compatible key. Empty means rule based memos |
| `AI_BASE_URL` | Default `https://api.openai.com/v1` |
| `AI_MODEL` | Default `gpt-4o-mini` |
| `SOLANA_RPC_URL` and `NEXT_PUBLIC_SOLANA_RPC_URL` | Optional Solana RPC |


## Known limits

- Telegram settings and saved memos use a local file store (`.data/`). A host with no persistent disk (Vercel) needs a database first. TODO move to a database before the live deploy.
- MetaMask sign in and the memo anchor transaction were tested by hand only on this app, not on a live deploy yet.
- AI memos depend on the model. The citation audit catches invented ids but cannot judge if a sentence is wise.
- CoinGecko data cannot see news, so Why it moved only names drivers the data supports.

## Data and license

Data provided by [CoinGecko API](https://www.coingecko.com/en/api). MIT license, see `LICENSE`.
