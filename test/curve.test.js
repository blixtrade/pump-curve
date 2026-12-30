import test from "node:test";
import assert from "node:assert/strict";
import { curveAddress, decodeCurve, readCurves, watchCurve, isOnCurve, b58decode, b58encode, PUMP_PROGRAM } from "../src/index.js";

const MINT = "DxYWLXgKJpQmfhTG7ikK6oX6oDhxMhN5wCs5BJekpump";
const CURVE = "6FrLSW5z5uNP3ovpFYUQCoY5d7sXF1mEMsFvvQdeu8dF";   // its bonding curve, as read from mainnet
const CREATOR = "BsU7rYPX4UmefGdTpCQyLPCoVSh5L3WkdeKbU3oBg4CG";

// A bonding-curve account's bytes.
function account({ vTok, vSol, rTok, rSol = 0, supply = 1e9, complete = false, creator = CREATOR, quote = null }) {
  const b = Buffer.alloc(quote ? 115 : 81);
  b.writeBigUInt64LE(BigInt(Math.round(vTok * 1e6)), 8); b.writeBigUInt64LE(BigInt(Math.round(vSol * 1e9)), 16);
  b.writeBigUInt64LE(BigInt(Math.round(rTok * 1e6)), 24); b.writeBigUInt64LE(BigInt(Math.round(rSol * 1e9)), 32);
  b.writeBigUInt64LE(BigInt(Math.round(supply * 1e6)), 40); b[48] = complete ? 1 : 0;
  b58decode(creator).copy(b, 49);
  if (quote) b58decode(quote).copy(b, 83);
  return b;
}
const fetchWith = (value) => async () => ({ ok: true, status: 200, json: async () => ({ result: { context: { slot: 99 }, value } }) });

test("base58 round-trips and addresses are 32 bytes", () => {
  assert.equal(b58encode(b58decode(MINT)), MINT);
  assert.equal(b58decode("11111111111111111111111111111111").length, 32);
  assert.throws(() => b58decode("not-base58-0OIl"));
});

test("a wallet is on the curve, a program-derived address is not", () => {
  assert.equal(isOnCurve(b58decode(CREATOR)), true);
  assert.equal(isOnCurve(b58decode(CURVE)), false);
});

test("the bonding-curve address is derived from the mint alone", () => {
  assert.equal(curveAddress(MINT), CURVE);
  assert.throws(() => curveAddress("abc"), /not a Solana address/);
});

test("a fresh curve: 30 SOL and 1.073B virtual tokens is about 28 SOL of market cap and 0% sold", () => {
  const c = decodeCurve(account({ vTok: 1_073_000_000, vSol: 30, rTok: 793_100_000 }));
  assert.equal(c.complete, false);
  assert.ok(Math.abs(c.marketCapSol - 27.96) < 0.01);
  assert.equal(c.progressPct, 0);
  assert.ok(Math.abs(c.migrationMarketCapSol - 410.9) < 0.5, `ends near 411 SOL, got ${c.migrationMarketCapSol}`);
  assert.equal(c.creator, CREATOR);
});

test("a curve read from mainnet decodes to the figures the chain had", () => {
  const c = decodeCurve(account({ vTok: 335861423.932495, vSol: 95.843100877, rTok: 55961423.932495, rSol: 65.843100877 }));
  assert.ok(Math.abs(c.marketCapSol - 285.365) < 0.001);
  assert.equal(c.progressPct, 92.94);
});

test("a completed curve has no price and is 100% sold; another quote token is named, not priced", () => {
  const done = decodeCurve(account({ vTok: 0, vSol: 0, rTok: 0, complete: true }));
  assert.deepEqual([done.complete, done.priceSol, done.progressPct], [true, null, 100]);
  const other = decodeCurve(account({ vTok: 500_000_000, vSol: 5, rTok: 200_000_000, quote: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" }));
  assert.equal(other.quoteMint, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
  assert.equal(other.marketCapSol, null);
});

test("readCurves: on the curve, migrated, and not a pump.fun coin", async () => {
  const live = { owner: PUMP_PROGRAM, data: [account({ vTok: 800_000_000, vSol: 40, rTok: 520_100_000 }).toString("base64"), "base64"] };
  const done = { owner: PUMP_PROGRAM, data: [account({ vTok: 0, vSol: 0, rTok: 0, complete: true }).toString("base64"), "base64"] };
  const [a, b, c] = await readCurves([MINT, CREATOR, CURVE], { fetch: fetchWith([live, done, null]) });
  assert.deepEqual([a.status, b.status, c.status], ["curve", "migrated", "none"]);
  assert.equal(a.curve, CURVE);
  assert.equal(a.slot, 99);
  assert.equal(a.blix, `https://blixvip.com/#/coin/${MINT}`);
  await assert.rejects(readCurves(Array(101).fill(MINT)), /at most 100/);
});

test("a rate-limited RPC says so", async () => {
  await assert.rejects(readCurves([MINT], { fetch: async () => ({ ok: false, status: 429, json: async () => ({}) }) }), /rate limiting/);
});

test("watchCurve reports each change and stops at migration", async () => {
  const steps = [account({ vTok: 900_000_000, vSol: 35, rTok: 620_100_000 }), account({ vTok: 900_000_000, vSol: 35, rTok: 620_100_000 }), account({ vTok: 700_000_000, vSol: 46, rTok: 420_100_000 }), account({ vTok: 0, vSol: 0, rTok: 0, complete: true })];
  let i = 0;
  const fetch = async () => ({ ok: true, status: 200, json: async () => ({ result: { context: { slot: i }, value: [{ owner: PUMP_PROGRAM, data: [steps[Math.min(i++, steps.length - 1)].toString("base64"), "base64"] }] } }) });
  const seen = [];
  await new Promise((done) => { watchCurve(MINT, (now) => { seen.push(now.status + ":" + now.virtualSol); if (now.status === "migrated") done(); }, { intervalMs: 5, fetch }); });
  assert.deepEqual(seen, ["curve:35", "curve:46", "migrated:0"]);
  const calls = i; await new Promise((r) => setTimeout(r, 40));
  assert.equal(i, calls, "no more reads once it has migrated");
});

test("random account bytes respect the curve layout boundaries (seed 8273)", () => {
  let seed = 8273;
  const byte = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24;
  for (let i = 0; i < 3000; i++) {
    const bytes = Buffer.from(Array.from({ length: i % 160 }, byte));
    if (bytes.length >= 49) bytes[48] = i % 2;
    const input = byte() & 1 ? bytes : bytes.toString("base64");
    if (bytes.length < 49) {
      assert.throws(() => decodeCurve(input), err => err.constructor === Error && /too short/.test(err.message));
      continue;
    }
    const result = decodeCurve(input);
    assert.equal(result.complete, bytes[48] !== 0);
    assert.equal(result.creator === null, bytes.length < 81);
    if (bytes.length < 115) assert.equal(result.quoteMint, null);
    for (const key of ["virtualTokens", "virtualSol", "realTokens", "realSol", "totalSupply"]) {
      assert.ok(Number.isFinite(result[key]) && result[key] >= 0);
    }
    assert.ok(result.progressPct === null || (result.progressPct >= 0 && result.progressPct <= 100));
    if (result.complete || result.quoteMint) assert.equal(result.priceSol, null);
  }
});
