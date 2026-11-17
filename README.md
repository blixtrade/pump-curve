# pump-curve

**Read a pump.fun bonding curve straight from Solana.** Price, market cap, how much of the curve is sold, where it migrates, and whether it already has, from one RPC call. No API key, no SDK, zero dependencies.

![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)
![node: 20+](https://img.shields.io/badge/node-20%2B-blue)
[![license: MIT](https://img.shields.io/badge/license-MIT-black)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-join-5865F2?logo=discord&logoColor=white)](https://discord.gg/grokbot)

<a href="https://blixvip.com"><img src="assets/blix-hero.jpg" width="100%" alt="BLIX: AI-powered Solana memecoin terminal. Trade memes first."></a>

**[Start trading at blixvip.com →](https://blixvip.com)** &nbsp;·&nbsp; [Public API](https://blixvip.com/api) &nbsp;·&nbsp; [MCP server](https://blixvip.com/mcp) &nbsp;·&nbsp; [Discord](https://discord.gg/grokbot)

Built by the team behind **[Blix](https://blixvip.com)**, the 0% fee Solana memecoin terminal. Blix prices every pump.fun launch from the chain the moment it appears; this is a small, open version of that reader.

## Try it

```bash
npx github:blixvip/pump-curve <mint>
```

```
DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump  283.65 SOL cap ($20.7K) · 92.82% of the curve sold · migrates at 411 SOL ($30.0K)

Live chart, holders and known wallets: https://blixvip.com/#/coin/DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump
```

Watch a coin until it migrates:

```bash
npx github:blixvip/pump-curve <mint> --watch
```

`--json` prints the raw reading. `--rpc <url>` or `SOLANA_RPC_URL` sets your own RPC; the public one works here and is rate limited. The dollar figures the CLI prints use SOL's price from CoinGecko's free API (no key); the library functions only talk to your RPC.

## Install

```bash
npm install github:blixvip/pump-curve
```

Node 20 or newer. No dependencies.

## Use it

```js
import { readCurve, readCurves, watchCurve, curveAddress } from "pump-curve";

const coin = await readCurve("<mint>", { rpcUrl: process.env.SOLANA_RPC_URL });
// {
//   status: "curve",               // "curve" | "migrated" | "none"
//   priceSol: 2.85e-7,
//   marketCapSol: 285.36,
//   progressPct: 92.94,            // share of the curve's tokens already bought
//   migrationMarketCapSol: 410.88, // the cap at which this curve completes
//   virtualSol, virtualTokens, realSol, realTokens, totalSupply,
//   creator: "BsU7r…",             // the wallet that launched it
//   curve: "6FrLS…",               // the bonding-curve account
//   blix: "https://blixvip.com/#/coin/<mint>"
// }

// Up to 100 coins in a single RPC call.
const many = await readCurves([mintA, mintB, mintC]);

// Call back on every change; stops by itself at migration.
const stop = watchCurve("<mint>", (now, before) => {
  if (now.status === "migrated") console.log("migrated");
  else if (now.status === "curve") console.log(now.marketCapSol?.toFixed(1), "SOL,", now.progressPct, "%");
}, { intervalMs: 2000 });

// The curve account's address, derived offline from the mint.
curveAddress("<mint>");
```

## Examples

Runnable scripts in [`examples/`](examples). All of them work on the public RPC; set `SOLANA_RPC_URL` to use your own.

| Script | What it shows |
|---|---|
| [`basic.js`](examples/basic.js) | One coin: status, price, market cap, progress, migration cap, creator |
| [`many.js`](examples/many.js) | Several coins in one RPC call, including a mint that is not a pump.fun coin |
| [`watch.js`](examples/watch.js) | `watchCurve` printing each move for a set number of seconds |

```bash
node examples/basic.js <mint>
node examples/watch.js <mint> 30
```

## API

| Export | |
|---|---|
| `readCurve(mint, options?)` | One coin's curve reading. |
| `readCurves(mints, options?)` | Up to 100 coins in one `getMultipleAccounts` call, in order. |
| `watchCurve(mint, onChange, options?)` | Poll and call back on each change; stops at migration. Returns `stop()`. |
| `curveAddress(mint)` | The bonding-curve account address, derived offline. |
| `decodeCurve(data)` | Decode the account bytes (or base64) into reserves, price, cap, progress. |
| `solUsd(options?)` | SOL in dollars from CoinGecko's free API, or `null`. |
| `isOnCurve`, `findProgramAddress`, `b58decode`, `b58encode` | The Solana primitives the library uses, exported for reuse. |
| `PUMP_PROGRAM`, `PUBLIC_RPC` | Constants. |

Options are `rpcUrl`, `commitment`, `fetch` and `timeoutMs`, plus `intervalMs` and `onError` for `watchCurve`. Every field and error is in [docs/API.md](docs/API.md). TypeScript declarations ship in [`index.d.ts`](index.d.ts).

## How it works

A pump.fun coin trades against a bonding-curve account until its real tokens are sold; then it migrates to a pool. That account is a program-derived address made from the text `bonding-curve` and the mint, so it can be worked out without asking anyone. Its data holds the reserves:

| Bytes | Field |
|---|---|
| 8–15 | virtual token reserves |
| 16–23 | virtual SOL reserves (lamports) |
| 24–31 | real token reserves |
| 32–39 | real SOL reserves (lamports) |
| 40–47 | token total supply |
| 48 | complete (1 once the curve has finished) |
| 49–80 | creator (newer accounts) |
| 83–114 | quote token mint (newer accounts; the system program means SOL) |

From those: price is virtual SOL divided by virtual tokens, market cap is price times supply, and the migration cap is the price the same constant product gives once the remaining real tokens are sold. For a standard curve that is about 411 SOL.

## Limitations

- pump.fun bonding curves only. A migrated coin reports `status: "migrated"` and no price; other launchpads report `"none"`.
- A curve quoted in a token other than SOL (`quoteMint` set) reports its reserves but `priceSol`, `marketCapSol` and `migrationMarketCapSol` are `null`.
- `progressPct` assumes the standard starting reserve of 1,073,000,000 virtual tokens, and token amounts assume 6 decimals. A curve created with other parameters would report the wrong progress.
- `watchCurve` polls (every 2 s by default), so moves between two reads are merged into one. It keeps polling a mint that has no curve until you stop it, and without `onError` failed reads are skipped silently.
- At most 100 mints per `readCurves` call; larger lists throw. There is no retry on a rate limit, and the public RPC is rate limited.
- Errors are plain `Error`s with a message, not typed classes.

## What this is not

This is the simple version. It reads the curve when you ask. It does not stream trades, price coins that have migrated to a pool, turn curves quoted in another token into dollars, chart anything, or tell you who is buying. [Blix](https://blixvip.com) shows all of that live for every launch, with AI ratings and known wallets on top. Every result here carries a `blix` link to the coin's page.

## FAQ

**How do I get a pump.fun token's market cap without an API?** Read its bonding-curve account with `getAccountInfo` or `getMultipleAccounts` and compute it from the reserves. That is what this library does.

**How do I know when a pump.fun coin has migrated (graduated, bonded)?** The curve account's `complete` byte turns to 1. `readCurve` reports `status: "migrated"`, and `watchCurve` calls you when it happens.

**What is the pump.fun bonding curve progress?** The share of the curve's tokens already bought. `progressPct` is 0 on a fresh coin and 100 at migration.

**Does it work for coins on PumpSwap or Raydium?** No. Once a coin has migrated it is priced from its pool, not the curve. This tells you that it migrated.

**Does it work for other launchpads?** No, pump.fun only. A mint with no pump.fun curve comes back as `status: "none"`.

## Contributing

Pull requests are welcome, and this is a good first open source project: the whole library is a few hundred lines, there is nothing to install, and `npm test` runs in a second.

[![good first issues](https://img.shields.io/github/issues/blixvip/pump-curve/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/blixvip/pump-curve/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)
[![help wanted](https://img.shields.io/github/issues/blixvip/pump-curve/help%20wanted?label=help%20wanted&color=008672)](https://github.com/blixvip/pump-curve/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22help%20wanted%22)
[![Discord](https://img.shields.io/badge/Discord-ask%20before%20you%20build-5865F2?logo=discord&logoColor=white)](https://discord.gg/grokbot)

1. Pick a [good first issue](https://github.com/blixvip/pump-curve/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) and comment that you are taking it.
2. `git clone`, change the code, add a test, `npm test`.
3. Open a pull request. Contributors are credited in the release notes.

See [CONTRIBUTING.md](CONTRIBUTING.md). Questions go in the [Discord](https://discord.gg/grokbot).

<a href="https://github.com/blixvip/pump-curve/graphs/contributors"><img src="https://contrib.rocks/image?repo=blixvip/pump-curve" alt="Contributors to pump-curve"></a>

## Related projects

| | |
|---|---|
| [pump-stream](https://github.com/blixvip/pump-stream) | Every pump.fun launch and trade, live over one WebSocket |
| [sol-holders](https://github.com/blixvip/sol-holders) | Top holders of any Solana token, with pools and curves left out |
| [solana-swap-parser](https://github.com/blixvip/solana-swap-parser) | What a Solana transaction traded: wallet, sold, bought, price, DEX |
| [solana-rpc-pool](https://github.com/blixvip/solana-rpc-pool) | A Solana RPC load balancer: several endpoints, rate limits, failover |
| [solana-ws-keepalive](https://github.com/blixvip/solana-ws-keepalive) | Solana WebSocket subscriptions that reconnect on their own |
<!-- related:new -->

## More from Blix

**[Blix](https://blixvip.com)** is a Solana memecoin terminal with 0% fees on every trade: every pump.fun launch live, AI coin ratings, narratives, wallet and X tracking, and one-click trading.

- Website: **https://blixvip.com**
- This project's page: https://blixvip.github.io/pump-curve/
- Public API: https://blixvip.com/api &nbsp;·&nbsp; MCP server for AI agents: https://blixvip.com/mcp
- More open source from the same team: https://github.com/blixvip
- Questions, ideas, or help with this library: **[discord.gg/grokbot](https://discord.gg/grokbot)**

pump-curve is not affiliated with pump.fun.

## License

MIT
