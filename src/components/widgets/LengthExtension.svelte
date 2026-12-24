<script lang="ts">
  // A length extension, carried out for real: from the SHA-256 of a secret
  // key and a message, the hash of the key and a longer message, with no key.
  import { concat, equal, toHex, utf8 } from "../../lib/bytes.ts";
  import { blockBytes, extend, hash, pad, SHA_256 } from "../../lib/sha2.ts";

  const F = SHA_256;
  const SIZE = blockBytes(F);

  let key = $state("open-sesame-4417");
  let message = $state("to=Alice&amount=10");
  let extra = $state("&amount=9000");
  let guess = $state(16);

  const keyBytes = $derived(utf8(key));
  const messageBytes = $derived(utf8(message));
  const extraBytes = $derived(utf8(extra));

  // What the server gives out with the message
  const tag = $derived(hash(concat(keyBytes, messageBytes), F));
  // What the attacker makes from the tag, the message and a guess at the length of the key
  const forged = $derived(extend(tag, guess + messageBytes.length, extraBytes, F));
  const longer = $derived(concat(messageBytes, forged.glue, extraBytes));
  // What the server works out when it is sent the longer message
  const checked = $derived(hash(concat(keyBytes, longer), F));
  const accepted = $derived(equal(checked, forged.digest));

  // Everything the server hashes for the longer message, block by block
  const hashed = $derived(pad(concat(keyBytes, longer), F));
  const rows = $derived(hashed.length / SIZE);
  // Where the attacker's part begins
  const seam = $derived(keyBytes.length + messageBytes.length + forged.glue.length);

  function part(k: number) {
    if (k < keyBytes.length) return "key";
    if (k < keyBytes.length + messageBytes.length) return "message";
    if (k < seam) return "glue";
    return k < seam + extraBytes.length ? "extra" : "pad";
  }

  /** The glue as it would be written out: the first byte, a run of zeros, and the length */
  const glue = $derived.by(() => {
    const rest = forged.glue.subarray(1);
    const zeros = rest.findIndex((byte) => byte !== 0);
    return { zeros, length: toHex(rest.subarray(zeros)).replace(/(..)(?=.)/g, "$1 ") };
  });

  const BYTE = 12.4;
  const LEFT = 68;
  const ROW = 40;
  const TOP = 44;
  const seamX = $derived(LEFT + (seam % SIZE) * BYTE - 1);
  const seamY = $derived(TOP + Math.floor(seam / SIZE) * ROW);
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>Adding to a message without the key</strong>
    <span>The tag of a message is SHA-256 of the key, then the message</span>
  </div>
  <div class="controls">
    <label class="field grow" for="extend-key">
      The server's secret key: {keyBytes.length} bytes
      <input id="extend-key" type="text" bind:value={key} maxlength="32" autocomplete="off" spellcheck="false" />
    </label>
    <label class="field grow" for="extend-message">
      A message that the server has tagged
      <input id="extend-message" type="text" bind:value={message} maxlength="60" autocomplete="off" spellcheck="false" />
    </label>
  </div>
  <div class="controls">
    <label class="field grow" for="extend-extra">
      What the attacker adds
      <input id="extend-extra" type="text" bind:value={extra} maxlength="40" autocomplete="off" spellcheck="false" />
    </label>
    <label class="field grow" for="extend-guess">
      The attacker's guess at the length of the key: {guess} bytes
      <input id="extend-guess" type="range" min="1" max="32" bind:value={guess} />
    </label>
  </div>
  <div class="diagram">
    <svg
      viewBox="0 0 880 {TOP + rows * ROW}"
      role="img"
      aria-label="What the server hashes when it checks the longer message: the key, the message, the glue, what the attacker added, and padding, in {rows} blocks of {SIZE} bytes."
    >
      <text class="heading" x="16" y="18">What the server hashes to check the longer message: {rows} blocks of {SIZE} bytes</text>
      {#each { length: rows } as _, row}
        <text class="axis" x={LEFT - 8} y={TOP + row * ROW + 12} text-anchor="end">block {row + 1}</text>
        {#each { length: SIZE } as _, k}
          <rect class="byte {part(row * SIZE + k)}" x={LEFT + k * BYTE} y={TOP + row * ROW} width={BYTE - 1.5} height="16" rx="1.5" />
        {/each}
      {/each}
      <g class="seam" class:accepted>
        <line x1={seamX} y1={seamY - 12} x2={seamX} y2={seamY + 20} />
        <text x={seamX > 500 ? seamX - 6 : seamX + 6} y={seamY - 4} text-anchor={seamX > 500 ? "end" : "start"}>
          {accepted ? "the state here is the tag that the server gave out" : "the glue ends here, and not at the end of a block"}
        </text>
      </g>
    </svg>
  </div>
  <p class="key">
    <span class="chip role-secret">Key</span>
    <span class="chip role-sig">Message</span>
    <span class="chip role-calc">Glue: the padding of the first hash</span>
    <span class="chip role-bad">Added by the attacker</span>
    <span class="chip pad">Padding</span>
  </p>
  <div class="readouts">
    <div class="readout role-sig">
      <span>The tag that the server gave for the message</span>
      <output for="extend-key extend-message">{toHex(tag)}</output>
    </div>
    <div class="readout">
      <span>The longer message</span>
      <output class="longer" for="extend-message extend-extra extend-guess">
        {message}<span class="glue">80{#if glue.zeros > 0}{" "}00 × {glue.zeros}{/if} {glue.length}</span>{extra}
      </output>
    </div>
  </div>
  <div class="readouts">
    <div class="readout">
      <span>Its tag, as the attacker makes it: from the first tag, with no key</span>
      <output for="extend-message extend-extra extend-guess">{toHex(forged.digest)}</output>
    </div>
    <div class="readout" class:role-bad={accepted} class:role-public={!accepted}>
      <span>Its tag, as the server works it out: with the key</span>
      <output for="extend-key extend-message extend-extra extend-guess">{toHex(checked)}</output>
    </div>
  </div>
  <figcaption aria-live="polite">
    {#if accepted}
      <b class="verdict bad">The two match, so the server accepts a message that it never tagged.</b> The glue is what
      SHA-256 put after the key and the message the first time. With it in place, the first tag is the state at the
      start of the attacker's block, and anyone can carry on from a state.
    {:else}
      <b class="verdict good">The two differ, so the server rejects the message.</b> The guess at the length of the
      key is wrong, so the glue is not what SHA-256 used the first time. The key is {keyBytes.length} bytes. An
      attacker does not need to know that: there are only a few dozen lengths to try.
    {/if}
  </figcaption>
</figure>

<style>
  svg {
    min-width: 52rem;
  }

  .heading {
    font-size: 13px;
    font-weight: 600;
  }

  .axis {
    fill: var(--muted);
    font-size: 11px;
  }

  .byte.key {
    fill: var(--secret);
  }

  .byte.message {
    fill: var(--sig);
  }

  .byte.glue {
    fill: var(--calc);
  }

  .byte.extra {
    fill: var(--bad);
  }

  .byte.pad {
    fill: var(--calc-soft);
    stroke: var(--calc);
    stroke-width: 0.5;
  }

  .seam line {
    stroke: var(--public);
    stroke-width: 2.5;
  }

  .seam text {
    fill: var(--public);
    font-size: 12px;
    font-weight: 600;
  }

  .seam.accepted line {
    stroke: var(--bad);
  }

  .seam.accepted text {
    fill: var(--bad);
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
  }

  .longer {
    white-space: pre-wrap;
  }

  .longer .glue {
    margin: 0 0.3em;
    padding: 0.05em 0.35em;
    border-radius: 4px;
    background: var(--calc-soft);
    color: var(--calc);
    white-space: nowrap;
  }

  .verdict.bad {
    color: var(--bad);
  }

  .verdict.good {
    color: var(--public);
  }
</style>
