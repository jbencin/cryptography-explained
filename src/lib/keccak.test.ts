// Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { keccak_256, sha3_224, sha3_256, sha3_384, sha3_512, shake128, shake256 } from "@noble/hashes/sha3.js";
import { toHex, utf8 } from "./bytes.ts";
import {
  firstBlock,
  hash,
  KECCAK_256,
  OFFSETS,
  permute,
  rate,
  SHA3_224,
  SHA3_256,
  SHA3_384,
  SHA3_512,
  SHAKE128,
  SHAKE256,
  stages,
  steps,
  toBytes,
  toState,
} from "./keccak.ts";

test("SHA3-256 gives the standard's answers", () => {
  // From NIST's example values for FIPS 202
  assert.equal(toHex(hash(utf8(""), SHA3_256)), "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a");
  assert.equal(toHex(hash(utf8("abc"), SHA3_256)), "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532");
});

test("rho's offsets are the standard's", () => {
  // FIPS 202, table 2, read as lane (x, y) at index x + 5y
  assert.deepEqual(OFFSETS, [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14]);
});

// Messages of every length around the block boundaries, where padding goes wrong
const messages = [0, 1, 71, 72, 73, 103, 104, 135, 136, 137, 143, 144, 167, 168, 169, 272, 500].map((length) =>
  Uint8Array.from({ length }, (_, i) => (i * 31 + length) & 0xff),
);

test("every function agrees with @noble/hashes", () => {
  const fixed = [
    [SHA3_224, sha3_224],
    [SHA3_256, sha3_256],
    [SHA3_384, sha3_384],
    [SHA3_512, sha3_512],
    [KECCAK_256, keccak_256],
  ] as const;
  for (const message of messages) {
    for (const [sponge, reference] of fixed) {
      assert.equal(toHex(hash(message, sponge)), toHex(reference(message)), `${sponge.name}, ${message.length} bytes`);
    }
    // Lengths on both sides of one block of output
    for (const dkLen of [1, 32, 136, 137, 168, 169, 400]) {
      assert.equal(toHex(hash(message, SHAKE128, dkLen)), toHex(shake128(message, { dkLen })));
      assert.equal(toHex(hash(message, SHAKE256, dkLen)), toHex(shake256(message, { dkLen })));
    }
  }
});

test("the stages end at the hash", () => {
  for (const sponge of [SHA3_224, SHA3_256, SHA3_384, SHA3_512]) {
    for (const message of messages) {
      const { blocks, stages: all } = stages(message, sponge);
      assert.equal(blocks.length, Math.floor(message.length / rate(sponge)) + 1);
      assert.equal(all.length, 2 * blocks.length + 2);
      const last = all[all.length - 1];
      assert.ok(last.kind === "squeeze");
      assert.equal(toHex(last.output), toHex(hash(message, sponge)));
    }
  }
});

test("the 120 steps end where the permutation does", () => {
  const start = firstBlock(utf8("abc"), SHA3_256);
  const all = steps(start);
  assert.equal(all.length, 121);
  assert.equal(toHex(toBytes(all[120])), toHex(toBytes(permute(start))));
  // One block, so the start of the state is the hash
  assert.equal(toHex(toBytes(all[120]).subarray(0, 32)), toHex(sha3_256(utf8("abc"))));
});

test("flipping one bit changes 11 bits after theta", () => {
  const a = toState(new Uint8Array(200));
  const b = [...a];
  b[7] ^= 1n << 20n;
  const differ = (s: bigint[], t: bigint[]) => s.reduce((n, lane, i) => n + (lane ^ t[i]).toString(2).replaceAll("0", "").length, 0);
  assert.equal(differ(steps(a)[1], steps(b)[1]), 11);
});
