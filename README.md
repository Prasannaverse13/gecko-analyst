# Gecko Analyst

> Gecko Analyst helps Solana researchers get an AI memo where every claim cites the CoinGecko call behind it.

**CoinGecko API x Superteam Earn Long Tail hackathon** | Track: **AI Agents**  
**Built with:** CoinGecko API (onchain), Solana, MetaMask Connect Solana, Next.js

| | |
|---|---|
| Live app | [gecko-analyst.vercel.app](https://gecko-analyst.vercel.app) |
| Demo video (2 min) | [https://youtu.be/_KEOLxooqB0](https://youtu.be/_KEOLxooqB0) |
| Repo | [github.com/Prasannaverse13/gecko-analyst](https://github.com/Prasannaverse13/gecko-analyst) |
| Read a full memo with no wallet | [/sample](https://gecko-analyst.vercel.app/sample) (Bonk, real CoinGecko data, cached) |

## Screenshots

![Sign in](docs/screens/signin.png)
![Research memo with citations](docs/screens/research.png)
![Why it moved agent](docs/screens/why-it-moved.png)

## What it does

- **Research**: pick a token and watch the CoinGecko calls stream in. The memo has tags like `[F3]`. Each tag opens the exact endpoint and value behind the number.
- **Citation audit**: if the model invents a fact id, the app drops the AI memo and uses the rule based memo. Uncited numbers are flagged on screen.
- **Why it moved**: a tool calling agent (search token, get evidence, get hourly moves) explains a price move. It says clearly that CoinGecko data cannot see news.
- **Memos**: saved memos are stored on the server per wallet (Vercel KV / Upstash Redis) and hashed with sha256. One click anchors the hash on Solana with a Memo transaction.
- **Agents**: optional Telegram delivery. Each wallet saves its own bot token and chat id in the UI. There are no Telegram env vars. The token is encrypted before it is stored.
- **Public sample memo**: [`/sample`](https://gecko-analyst.vercel.app/sample) shows one full memo for Bonk, with working citations and the evidence ledger, built from real CoinGecko data and cached for up to 6 hours. No wallet needed. Running new research, saving memos and anchoring stay behind sign in.
- Works without an AI key through a rule based memo.

Sign in is MetaMask only (MetaMask Connect Solana). The wallet signs a Sign In With Solana message and the server checks it. Every dashboard has a **Disconnect wallet** button.

## How Coingecko API is used

All CoinGecko calls run on the server in `src/lib/cg.ts`. The key never reaches the browser. The client has an in memory cache and merges duplicate requests. Pro, demo and keyless public base URLs are chosen by `COINGECKO_API_PLAN`.

Evidence is collected in `src/lib/facts.ts`. Every fact gets an id (F1, F2 and so on) and the endpoint that made it. The memo can only cite those ids.

| Endpoint | Used for |
|---|---|
| `/onchain/search/pools` | find a token by name or symbol |
| `/onchain/networks/solana/tokens/{mint}?include=top_pools` and `/info` | price, market cap, liquidity, top pool, GT Score, mint and freeze authority |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | holder concentration |
| `/onchain/networks/solana/tokens/{mint}/trades` | buy and sell flow |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | hourly candles for Why it moved |
| `/onchain/networks/solana/tokens/multi/{mints}` | token lookup when a mint is pasted into search |

The AI model only gets these facts. No data means no claim.

Scores and verdicts shown in the app are this app's own calculation. They are not CoinGecko fields. CoinGecko attribution shows next to the data.

## How Solana is used

- Sign in with Sign In With Solana, checked on the server.
- **Memo anchor**: `/api/analyst/anchor` builds an unsigned Solana Memo transaction (`src/lib/rpc.ts`). The text is `GeckoAnalyst1 <mint> <first 32 hex of sha256>`. The wallet signs and sends it. Only a hash goes onchain, not the memo.
- All research targets Solana token mints.
- Optional `SOLANA_RPC_URL` for sending.

## Architecture

```mermaid
flowchart LR
  U["Researcher in browser"] -->|"Sign in with MetaMask"| W["MetaMask Solana wallet"]
  U --> API["Next.js server routes"]
  API --> F["facts.ts collects numbered facts"]
  F -->|"onchain endpoints"| CG["CoinGecko API"]
  F --> M["memo.ts and mover.ts"]
  M -->|"facts only"| AI["AI model, optional"]
  M -->|"citation audit"| API
  API -->|"stream calls and memo"| U
  API -->|"latest blockhash"| RPC["Solana RPC"]
  API -->|"build memo tx"| W
  W -->|"anchor sha256 hash"| S["Solana Memo"]
  API -.->|"optional"| T["Telegram bot"]
```

## Integration details

| Integration | What it does here | Where in code |
|---|---|---|
| CoinGecko API | Every fact and its fact id | `src/lib/cg.ts`, `src/lib/facts.ts` |
| AI model (any OpenAI compatible API) | Writes the memo and runs the Why it moved agent with tools. Optional | `src/lib/ai.ts`, `src/lib/memo.ts`, `src/lib/mover.ts` |
| MetaMask Connect Solana | Sign in and signing the Memo transaction | `src/components/WalletProvider.tsx` |
| Solana Memo program | Anchors the memo hash onchain | `src/app/api/analyst/anchor/route.ts`, `src/lib/rpc.ts` |
| Vercel KV / Upstash Redis (REST) | Persistent storage for saved memos, Telegram settings and the cached sample memo | `src/lib/kv.ts`, `src/lib/memos-store.ts`, `src/app/api/analyst/memos/route.ts` |
| Telegram Bot API | Sends a memo to your own chat. Each wallet saves its own token | `src/lib/telegram.ts`, `src/app/api/analyst/telegram/route.ts` |

## Proof it works
- Live app, open it in any browser: https://gecko-analyst.vercel.app. Checked on 6 Dec 2026.
- Public sample memo, no wallet: https://gecko-analyst.vercel.app/sample. Checked on 6 Dec 2026 against a local production build of this code (built from live CoinGecko data in about 7 seconds, then served from cache in about 20 ms). Re-check the live URL after deploying.
- Demo video with the real product running on live CoinGecko data: https://youtu.be/_KEOLxooqB0. Checked on 6 Dec 2026.
- Memo anchor on Solana: ANCHOR_TX_URL (placeholder, to be filled with the Solana explorer link of a real memo anchor transaction before submission).
- Server side storage: saved memos and Telegram settings were tested on 6 Dec 2026 against a local mock of the Upstash REST API (save, read back, per wallet separation, malformed memo dropped, Telegram token stored encrypted). They have **not** been tested against a real Vercel KV or Upstash database yet. See Known limits.
- Screenshots above are taken from the running app. Data on screen comes from the CoinGecko API, with no mocked data in the main flow.

## Judging criteria map

| Criterion | How this project meets it |
|---|---|
| Usefulness | A researcher gets a memo they can check line by line, and prove it was not changed later. |
| Coingecko data at work | Every claim is tied to a CoinGecko endpoint through a fact id. |
| Execution | Rule based fallback works with no AI key. Invented citations are caught and dropped. |
| Solana integration | Wallet sign in, Solana mints and a Memo transaction that anchors the memo hash. |
| Design and demo | Calls stream in live, then the memo appears with clickable citations. Demo video link above. |

## What we built during the hackathon

Built during the event window (1 to 15 Dec 2026), published to GitHub on 6 Dec 2026.

## Run it

Needs Node 20 or newer and a CoinGecko API key.

```bash
git clone https://github.com/Prasannaverse13/gecko-analyst.git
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
| `KV_REST_API_URL` and `KV_REST_API_TOKEN` | Persistent storage. Add Vercel KV or Upstash Redis from the Vercel Marketplace and both are set for you (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` also work). **Required in production**: without them saving memos and Telegram settings returns a clear error. Empty in local dev uses a git ignored `.data/kv.json` file |


## Known limits

- Saved memos and Telegram settings need a KV database (Vercel KV or Upstash Redis) set up on the host. The code is tested only against a mock of its REST API, not a real database. Memos that were saved earlier in a browser's local storage are uploaded to the server the first time that wallet opens Memos.
- The public sample memo is cached in server memory (and in KV when it is set up) for 6 hours. If CoinGecko is down when it expires, the last good memo is shown, or an error if there is none yet.
- AI memos depend on the model. The citation audit catches invented ids but cannot judge if a sentence is wise.
- CoinGecko data cannot see news, so Why it moved only names drivers the data supports.

## Data and license

Data provided by [CoinGecko API](https://www.coingecko.com/en/api). MIT license, see `LICENSE`.

## Team

| | |
|---|---|
| Prasannaram | GitHub [Prasannaverse13](https://github.com/Prasannaverse13) · X [@_iamrpr_](https://x.com/_iamrpr_) |
