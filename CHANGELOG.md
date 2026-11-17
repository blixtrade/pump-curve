# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `index.d.ts` TypeScript declarations for the public API (`"types"` in package.json).
- `docs/API.md`: every export, option, return field and error message.
- `examples/`: `basic.js`, `many.js` and `watch.js`, all runnable on the public RPC.
- `CHANGELOG.md`, `SECURITY.md` and a CI workflow running `npm test` on Node 20, 22 and 24.

### Changed

- README: Examples, API and Limitations sections; the quote-mint bytes in the layout table; says where the CLI's dollar figures come from (CoinGecko's free API).
- README: the `watchCurve` snippet no longer calls `toFixed` on a reading that has no market cap.

## [1.0.0] - 2026-11-17

### Added

- `readCurves(mints, options)`: up to 100 pump.fun bonding curves in one `getMultipleAccounts` call, with `status` `"curve"`, `"migrated"` or `"none"`, reserves, `priceSol`, `marketCapSol`, `progressPct`, `migrationMarketCapSol`, `creator`, `quoteMint`, `slot` and a `blix` link.
- `readCurve(mint, options)` for one coin.
- `watchCurve(mint, onChange, options)`: polls and calls back on each change, stops by itself at migration.
- `decodeCurve(data)` and `curveAddress(mint)`: offline decoding and address derivation.
- `solUsd()`: SOL's dollar price from CoinGecko's free endpoint, `null` on failure.
- `isOnCurve`, `findProgramAddress`, `b58decode`, `b58encode`, `PUMP_PROGRAM`, `PUBLIC_RPC`.
- Options `rpcUrl`, `commitment`, `fetch`, `timeoutMs`; every RPC call has a timeout.
- CLI `pump-curve <mint> [more mints] [--watch] [--json] [--rpc <url>]`, reading `SOLANA_RPC_URL`.
- Zero runtime dependencies; Node 20+.
