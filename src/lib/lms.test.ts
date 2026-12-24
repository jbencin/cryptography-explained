// Run with `npm test`. Node runs TypeScript directly, so this needs no test
// framework.

import assert from "node:assert/strict";
import { test } from "node:test";
import { demoTree } from "./demo.ts";
import { forgeryOdds } from "./forge.ts";
import { climb, digits, fromHex, HASH_LEN, messageHash, serializeSignature, toHex, Tree, utf8, verify } from "./lms.ts";
import type { LmsSignature } from "./lms.ts";
import { vector } from "./rfc9858.ts";

// The RFC's signature, taken apart. Its one-time signature is the type code,
// the randomizer, then the 51 chain values.
const HEIGHT = vector.path.length;
const chunks = (hex: string) => (hex.match(new RegExp(`.{${2 * HASH_LEN}}`, "g")) ?? []).map(fromHex);
const [c, ...ys] = chunks(vector.otsSignature.slice(8));
const rfcSignature: LmsSignature = { q: vector.q, ots: { c, ys }, height: HEIGHT, path: vector.path.map(fromHex) };
const rfcMessage = fromHex(vector.message);
const rfcTree = new Tree(fromHex(vector.seed), fromHex(vector.i), HEIGHT);

test("the RFC's signature verifies under the RFC's root", () => {
  assert.ok(verify(rfcTree.i, fromHex(vector.root), rfcMessage, rfcSignature));
  assert.ok(!verify(rfcTree.i, fromHex(vector.root), utf8("another message"), rfcSignature));
});

test("the RFC's seed gives the RFC's one-time signature", () => {
  const ots = rfcTree.leaf(vector.q).sign(rfcMessage);
  assert.equal(toHex(ots.c), toHex(c));
  assert.deepEqual(ots.ys.map(toHex), ys.map(toHex));
});

test("the RFC's seed gives the leaf beside the one that signed", () => {
  // The first hash of the path is the sibling leaf. The whole tree is a
  // million leaves, which is too many to build here.
  const sibling = (2 ** HEIGHT + vector.q) ^ 1;
  assert.equal(toHex(rfcTree.node(sibling)), vector.path[0]);
});

const tree = demoTree();

test("a signature has the RFC's length and verifies", () => {
  const message = utf8("Pay Alice 10 dollars");
  for (const q of [0, 3, 31]) {
    const sig = tree.sign(q, message);
    assert.equal(serializeSignature(sig).length, 1260 + 24 * 5);
    assert.ok(verify(tree.i, tree.root, message, sig));
    assert.ok(!verify(tree.i, tree.root, utf8("Pay Alice 11 dollars"), sig));
  }
});

test("the verifier's climb ends at the root", () => {
  const message = utf8("hello");
  const { values } = climb(tree.i, message, tree.sign(7, message));
  assert.deepEqual(
    values.map((step) => step.node),
    [39, 19, 9, 4, 2, 1],
  );
  assert.equal(toHex(values[5].value), toHex(tree.root));
  assert.equal(toHex(values[0].value), toHex(tree.node(39)));
});

test("one signature leaves no other hash signable, and two leave many", () => {
  const key = tree.leaf(0);
  const row = (text: string) => digits(messageHash(key.iq, key.randomizer(), utf8(text)));
  assert.equal(forgeryOdds([]), Number.NEGATIVE_INFINITY);
  // Only the signed hash itself fits: one in 16^48
  assert.ok(Math.abs(forgeryOdds([row("first")]) + 192) < 1e-6);
  const two = forgeryOdds([row("first"), row("second")]);
  assert.ok(two > -80 && two < -15, `two signatures: 2^${two}`);
  assert.ok(forgeryOdds([row("first"), row("second"), row("third")]) > two);
});
