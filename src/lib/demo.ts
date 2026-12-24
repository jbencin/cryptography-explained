// The key that the diagrams draw. Its seed is public, so it protects nothing.

import { sha256 } from "@noble/hashes/sha2.js";
import { utf8 } from "./bytes.ts";
import { Tree } from "./lms.ts";

export { short } from "./bytes.ts";

/** A tree of height 5 for key number `keyIndex` of the demo. */
export function demoTree(keyIndex = 0) {
  const label = `Cryptography Explained: demo key ${keyIndex}`;
  const seed = sha256(utf8(`${label}: seed`)).subarray(0, 24);
  const i = sha256(utf8(`${label}: I`)).subarray(0, 16);
  return new Tree(seed, i, 5);
}
