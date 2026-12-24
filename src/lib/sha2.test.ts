// Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { sha224, sha256, sha384, sha512, sha512_224, sha512_256 } from "@noble/hashes/sha2.js";
import { concat, toHex, utf8 } from "./bytes.ts";
import {
  add,
  bit,
  blockBytes,
  compress,
  extend,
  hash,
  K32,
  K64,
  pad,
  padding,
  roundCount,
  rounds,
  schedule,
  SHA_224,
  SHA_256,
  SHA_384,
  SHA_512,
  SHA_512_224,
  SHA_512_256,
  stages,
  toBytes,
  toWords,
} from "./sha2.ts";

const hex = (words: bigint[], digits: number) => words.map((word) => word.toString(16).padStart(digits, "0"));

test("SHA-256 gives the standard's answers", () => {
  // From NIST's example values for FIPS 180-4
  assert.equal(toHex(hash(utf8(""), SHA_256)), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(toHex(hash(utf8("abc"), SHA_256)), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(
    toHex(hash(utf8("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), SHA_256)),
    "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
  );
});

test("the constants worked out from primes are the standard's", () => {
  // FIPS 180-4, sections 4.2 and 5.3
  assert.deepEqual(hex(K32.slice(0, 4), 8), ["428a2f98", "71374491", "b5c0fbcf", "e9b5dba5"]);
  assert.equal(hex(K32, 8)[63], "c67178f2");
  assert.equal(K64.length, 80);
  assert.equal(hex(K64, 16)[0], "428a2f98d728ae22");
  assert.equal(hex(K64, 16)[79], "6c44198c4a475817");
  assert.deepEqual(hex(SHA_256.iv, 8), ["6a09e667", "bb67ae85", "3c6ef372", "a54ff53a", "510e527f", "9b05688c", "1f83d9ab", "5be0cd19"]);
  assert.equal(hex(SHA_224.iv, 8)[0], "c1059ed8");
  assert.equal(hex(SHA_384.iv, 16)[0], "cbbb9d5dc1059ed8");
  assert.equal(hex(SHA_512_256.iv, 16)[0], "22312194fc2bf72c");
  assert.equal(hex(SHA_512_224.iv, 16)[0], "8c3d37c819544da2");
});

// Messages of every length around the block boundaries, where padding goes wrong
const messages = [0, 1, 54, 55, 56, 57, 63, 64, 65, 111, 112, 113, 119, 120, 127, 128, 129, 300].map((length) =>
  Uint8Array.from({ length }, (_, i) => (i * 31 + length) & 0xff),
);

test("all six functions agree with @noble/hashes", () => {
  const pairs = [
    [SHA_224, sha224],
    [SHA_256, sha256],
    [SHA_384, sha384],
    [SHA_512, sha512],
    [SHA_512_224, sha512_224],
    [SHA_512_256, sha512_256],
  ] as const;
  for (const [ours, theirs] of pairs) {
    for (const message of messages) {
      assert.equal(toHex(hash(message, ours)), toHex(theirs(message)), `${ours.name}, ${message.length} bytes`);
    }
  }
});

test("padding fills whole blocks and ends with the length in bits", () => {
  for (const f of [SHA_256, SHA_512]) {
    for (const message of messages) {
      const padded = pad(message, f);
      assert.equal(padded.length % blockBytes(f), 0);
      assert.ok(padded.length - message.length <= blockBytes(f) + f.word / 4);
      assert.equal(padded[message.length], 0x80);
      assert.equal(BigInt(`0x${toHex(padded.subarray(-8))}`), BigInt(message.length * 8));
    }
  }
  assert.equal(toHex(padding(3, SHA_256).subarray(-2)), "0018");
});

test("the stages of a message end at its hash", () => {
  for (const f of [SHA_224, SHA_256, SHA_384, SHA_512]) {
    const run = stages(messages[17], f);
    const last = run.stages[run.stages.length - 1];
    assert.equal(run.stages.length, run.blocks.length + 2);
    assert.ok(last.kind === "output");
    assert.equal(toHex(last.output), toHex(hash(messages[17], f)));
  }
});

test("the rounds of one block, with the state added back, are the compression function", () => {
  const block = pad(utf8("abc"), SHA_256);
  const run = rounds(SHA_256.iv, block, SHA_256);
  assert.equal(run.length, roundCount(SHA_256) + 1);
  assert.deepEqual(add(SHA_256.iv, run[64], SHA_256), compress(SHA_256.iv, block, SHA_256));
  assert.equal(toHex(toBytes(add(SHA_256.iv, run[64], SHA_256), SHA_256)), toHex(hash(utf8("abc"), SHA_256)));
  // FIPS 180-4's worked example gives the working words after the first round
  assert.deepEqual(hex(run[1], 8), ["5d6aebcd", "6a09e667", "bb67ae85", "3c6ef372", "fa2a4622", "510e527f", "9b05688c", "1f83d9ab"]);
  // The first sixteen words of the schedule are the block
  assert.deepEqual(schedule(block, SHA_256).slice(0, 16), toWords(block, SHA_256));
  assert.equal(bit(0x80000000n, 0, SHA_256), 1);
});

test("a hash can be extended without the message", () => {
  for (const f of [SHA_256, SHA_512]) {
    for (const length of [0, 5, 55, 56, 64, 111, 112, 200]) {
      const secret = Uint8Array.from({ length }, (_, i) => (i * 7 + 3) & 0xff);
      const extra = utf8(" and 990 more");
      const forged = extend(hash(secret, f), secret.length, extra, f);
      assert.equal(toHex(forged.digest), toHex(hash(concat(secret, forged.glue, extra), f)), `${f.name}, ${length} bytes`);
    }
  }
  assert.throws(() => extend(hash(utf8("abc"), SHA_384), 3, utf8("x"), SHA_384));
});
