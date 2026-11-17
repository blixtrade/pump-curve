# Verification — pump-curve (oss-standards, 2026-11-17)

Run on Windows 11, Node v24.15.0. Live checks used only the public RPC `https://api.mainnet-beta.solana.com` (and, through the CLI, CoinGecko's free price endpoint), sequential calls with pauses.

## Tests

```
$ npm test
ℹ tests 9
ℹ pass 9
ℹ fail 0
```

All offline (fake fetch).

## Type declarations

```
$ npx -y -p typescript@5.6.3 tsc --noEmit --strict index.d.ts
(exit 0)
```

A consumer file importing `pump-curve` with the README's `readCurve` / `readCurves` / `watchCurve` / `curveAddress` usage type-checks under `--strict` with `moduleResolution` `nodenext`, `bundler` and `node10`.

## Examples (live, public RPC)

```
$ node examples/basic.js
DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump  status: migrated  curve account: 6FrLSW5z5uNP3ovpFYUQCoY5d7sXF1mEMsFvvQdeu8dF  slot: 470680849
creator BsU7rYPX4UmefGdTpCQyLPCoVSh5L3WkdeKbU3oBg4CG

$ node examples/many.js
DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump  migrated  finished its curve
G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump  curve     38.5 SOL cap, 20.01% sold
EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v  none      no pump.fun curve

$ node examples/watch.js DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump 20
21:16:25  migrated already: the curve is finished          (exits at once)

$ node examples/watch.js "" 16                              # default mint G71i…pump
21:16:28  38.51 SOL cap · 20.01% sold
stopped after 16 s
```

## README snippet (live)

The "Use it" block, with `<mint>` = `G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump` and the watch stopped after 6 s:

```
readCurve -> { status: "curve", curve: "GxLe2fsHuQRnSV6fru2JFMJNp8QtGptMrD4iKmpwceAy", creator: "E8MKbuvj…", quoteMint: null,
               priceSol: 3.309e-8, marketCapSol: 33.09, progressPct: 10.93, migrationMarketCapSol: 410.88, slot: 470683626, … }
readCurves([G71i…, DxYW…, USDC]) -> [ 'curve', 'migrated', 'none' ]
watchCurve -> "33.1 SOL, 10.93 %"
curveAddress -> GxLe2fsHuQRnSV6fru2JFMJNp8QtGptMrD4iKmpwceAy
```

`migrationMarketCapSol` ≈ 411 SOL matches the README's "about 411 SOL".

## CLI (live)

```
$ node bin/cli.js G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump
G71iRHbh9FYPqVF5zDy3Zb4HRZkJV31Sg2MHpm3tpump  38.51 SOL cap ($2.8K) · 20.01% of the curve sold · migrates at 411 SOL ($30.0K)
DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump  migrated: it trades on a pool now, the curve is finished
```

## Not verified

- A live curve quoted in a token other than SOL (covered by an offline test only).
- `--watch` in the CLI through a real migration.
- The README "Try it" output block (from the original author; that coin has since migrated).
- CI workflow (runs on GitHub after push).

## Known issues found (not changed)

- `watchCurve` keeps polling forever for a mint with no curve (`status: "none"`), and swallows errors when no `onError` is given. Documented in README Limitations and docs/API.md.
- The previous README `watchCurve` snippet called `now.marketCapSol.toFixed(1)` unguarded; on a `"none"` reading that throws inside the poller and is silently swallowed. The snippet is fixed in the README.
- `decodeCurve` on an all-zero, not-complete account reports `progressPct: 100`.
