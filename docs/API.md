# pump-curve API

```js
import { readCurve, readCurves, watchCurve, curveAddress, decodeCurve, solUsd } from "pump-curve";
```

ESM only, Node 20+. TypeScript declarations ship in [`index.d.ts`](../index.d.ts).

- [`readCurve(mint, options?)`](#readcurvemint-options)
- [`readCurves(mints, options?)`](#readcurvesmints-options)
- [`watchCurve(mint, onChange, options?)`](#watchcurvemint-onchange-options)
- [`curveAddress(mint)`](#curveaddressmint)
- [`decodeCurve(data)`](#decodecurvedata)
- [`solUsd(options?)`](#solusdoptions)
- [Low-level helpers](#low-level-helpers)
- [Constants](#constants)
- [Errors](#errors)

## `readCurve(mint, options?)`

One coin's curve. Same as `(await readCurves([mint], options))[0]`.

## `readCurves(mints, options?)`

Up to 100 coins in **one** `getMultipleAccounts` call (`encoding: "base64"`). Each mint's curve address is derived offline, then all curve accounts are fetched together. Works on the public RPC.

| Option | Type | Default | |
|---|---|---|---|
| `rpcUrl` | `string` | `PUBLIC_RPC` | JSON-RPC HTTP endpoint. |
| `commitment` | `string` | `"confirmed"` | |
| `fetch` | `typeof fetch` | global `fetch` | For tests and proxies. |
| `timeoutMs` | `number` | `10000` | Request timeout. |

Resolves with one reading per mint, in the order given. An empty array (or anything that is not an array) resolves to `[]`. More than 100 mints throws before any request.

Every reading has:

| Field | Type | |
|---|---|---|
| `mint` | `string` | |
| `curve` | `string` | The bonding-curve account address. |
| `slot` | `number \| null` | Context slot of the answer. |
| `blix` | `string` | `https://blixvip.com/#/coin/<mint>` |
| `exists` | `boolean` | `false` when there is no account at `curve` or it is not owned by the pump.fun program. |
| `status` | `"curve" \| "migrated" \| "none"` | `"none"` when `exists` is false; `"migrated"` when the account's `complete` byte is set. |

When `exists` is `true`, the reading also has every field of [`decodeCurve`](#decodecurvedata).

## `watchCurve(mint, onChange, options?)`

Polls `readCurve` and calls `onChange(now, before)` on the first read and whenever `status`, `virtualSol` or `virtualTokens` changed since the last call. `before` is `null` the first time. Returns a `stop()` function.

| Option | Type | Default | |
|---|---|---|---|
| `intervalMs` | `number` | `2000` | Wait between the end of one read and the start of the next. |
| `onError` | `(error) => void` | none | Called when a read fails, or when `onChange` throws. |
| `rpcUrl`, `commitment`, `fetch`, `timeoutMs` | | | As `readCurves`. |

- Stops on its own after reporting `status: "migrated"`.
- Does **not** stop on `status: "none"`: it keeps polling until you call `stop()`.
- Without `onError`, failed reads are skipped silently and polling continues.

## `curveAddress(mint)`

The program-derived address of `["bonding-curve", mint]` under the pump.fun program. Pure. Throws `not a Solana address: …` (or `not a base58 address`) on a bad mint.

## `decodeCurve(data)`

Decodes a bonding-curve account. `data` is raw bytes (`Buffer`/`Uint8Array`) or the base64 string the RPC returns. Throws `too short to be a pump.fun bonding curve` under 49 bytes.

| Field | Type | |
|---|---|---|
| `complete` | `boolean` | Byte 48 is non-zero. |
| `creator` | `string \| null` | Bytes 49–80, when the account is at least 81 bytes. |
| `quoteMint` | `string \| null` | Bytes 83–114, when the account is at least 115 bytes and they are not the system program; otherwise `null` (priced in SOL). |
| `virtualTokens` | `number` | Bytes 8–15, divided by 1e6. |
| `virtualSol` | `number` | Bytes 16–23, divided by 1e9. |
| `realTokens` | `number` | Bytes 24–31, divided by 1e6. |
| `realSol` | `number` | Bytes 32–39, divided by 1e9. |
| `totalSupply` | `number` | Bytes 40–47, divided by 1e6. |
| `priceSol` | `number \| null` | `virtualSol / virtualTokens`. `null` when complete, when `quoteMint` is set, or when either reserve is 0. |
| `marketCapSol` | `number \| null` | `priceSol × totalSupply` (1e9 if `totalSupply` is 0). |
| `progressPct` | `number \| null` | `sold / (sold + realTokens) × 100`, two decimals, capped at 100, where `sold = 1,073,000,000 − virtualTokens`. 100 when complete. |
| `migrationMarketCapSol` | `number \| null` | The market cap once the remaining real tokens are sold, at the same constant product. About 411 SOL for a standard curve. |

Token amounts assume pump.fun's 6 decimals. `progressPct` assumes the standard starting reserve of 1,073,000,000 virtual tokens.

## `solUsd(options?)`

SOL's price in US dollars from CoinGecko's free `simple/price` endpoint (a third-party service, no key). Resolves with a number, or `null` on any failure; it never rejects. Options: `fetch`, `timeoutMs` (default `6000`). The CLI uses it to print dollar figures; the library functions above never call it.

## Low-level helpers

| Export | |
|---|---|
| `isOnCurve(bytes)` | `true` when 32 bytes are a point on the ed25519 curve; `false` for anything else. |
| `findProgramAddress(seeds, programId)` | `[address, bump]` for the seeds under a program (base58 string or 32 bytes). |
| `b58decode(text)` | Base58 to a `Buffer`. Throws `not a base58 address` on a bad character. |
| `b58encode(bytes)` | Bytes to base58. |

## Constants

| Export | Value |
|---|---|
| `PUMP_PROGRAM` | `"6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P"` |
| `PUBLIC_RPC` | `"https://api.mainnet-beta.solana.com"` |

## Errors

All errors are plain `Error` instances. None include your RPC URL.

| When | Message |
|---|---|
| More than 100 mints | `at most 100 coins per call` |
| A bad mint | `not a Solana address: <first 12 chars>…` or `not a base58 address` |
| Request takes longer than `timeoutMs` | `the RPC did not answer in time` |
| Network failure | `the RPC could not be reached` |
| HTTP 429 | `the RPC is rate limiting this address (429): wait, or set your own RPC URL` |
| Other non-2xx HTTP status | `the RPC answered <status>` |
| JSON-RPC error | The node's own message |
| `decodeCurve` on fewer than 49 bytes | `too short to be a pump.fun bonding curve` |
