<script lang="ts">
  // One message through SHA-2, a block at a time: its padded blocks above,
  // and the eight words of the state below.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { blockBytes, lengthBytes, SHA_224, SHA_256, SHA_384, SHA_512, stages } from "../../lib/sha2.ts";

  const FUNCTIONS = [SHA_224, SHA_256, SHA_384, SHA_512];

  let message = $state("SHA-2 cuts a message into blocks and puts them through one at a time, in order.");
  // Not a deep proxy, so that it can be compared with the entries of `FUNCTIONS`
  let f = $state.raw(SHA_256);
  let wanted = $state(0);

  const bytes = $derived(utf8(message));
  const run = $derived(stages(bytes, f));
  const size = $derived(blockBytes(f));
  const last = $derived(run.stages.length - 1);
  // A shorter message has fewer stages, so the one being shown may be gone
  const at = $derived(Math.min(wanted, last));
  const stage = $derived(run.stages[at]);
  const before = $derived(run.stages[Math.max(at - 1, 0)].state);
  const current = $derived(stage.kind === "compress" ? stage.block : -1);
  const done = $derived(stage.kind === "start" ? 0 : stage.kind === "compress" ? stage.block + 1 : run.blocks.length);
  // Words of the state that the hash is read from
  const kept = $derived(f.output / (f.word / 8));
  const digits = $derived(f.word / 4);

  /** What byte `k` of the padded message is */
  function part(k: number) {
    if (k < bytes.length) return "message";
    if (k === bytes.length) return "mark";
    return k >= run.blocks.length * size - lengthBytes(f) ? "length" : "zero";
  }

  /** How word `i` of the state is drawn at this stage */
  function cell(i: number) {
    if (stage.kind === "start") return "fixed";
    if (stage.kind === "output") return i < kept ? "out" : "dropped";
    return stage.state[i] === before[i] ? "state" : "state changed";
  }

  // The blocks, one row each
  const ROW = 20;
  const LEFT = 68;
  const byte = $derived(796 / size);
  // The state: two rows of four words
  const WORD = 204;
  const stateTop = $derived(46 + run.blocks.length * ROW);
  const wx = (i: number) => 16 + (i % 4) * (WORD + 10);
  const wy = (i: number) => stateTop + 30 + Math.floor(i / 4) * 46;
  const height = $derived(stateTop + 30 + 2 * 46);

  const title = $derived(
    stage.kind === "start" ? "Start" : stage.kind === "compress" ? `Block ${stage.block + 1} goes through` : "Read the hash",
  );
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>One message through SHA-2</strong>
    <span>{f.name}: blocks of {size} bytes, a state of 8 words of {f.word} bits</span>
  </div>
  <div class="controls">
    <label class="field grow" for="walk-message">
      Message
      <input id="walk-message" type="text" bind:value={message} maxlength="400" autocomplete="off" spellcheck="false" />
    </label>
    <div class="field">
      <span id="walk-function">Function</span>
      <div class="segmented" role="group" aria-labelledby="walk-function">
        {#each FUNCTIONS as option}
          <button id="walk-{option.name}" aria-pressed={option === f} onclick={() => (f = option)}>{option.name}</button>
        {/each}
      </div>
    </div>
  </div>
  <div class="controls">
    <div class="segmented">
      <button id="walk-back" disabled={at === 0} onclick={() => (wanted = at - 1)}>Back</button>
      <button id="walk-next" class="primary" disabled={at === last} onclick={() => (wanted = at + 1)}>Next</button>
      <button id="walk-restart" disabled={at === 0} onclick={() => (wanted = 0)}>Start over</button>
    </div>
    <p class="where" aria-live="polite">Stage {at + 1} of {last + 1}: <b>{title}</b></p>
  </div>
  <div class="diagram">
    <svg
      viewBox="0 0 880 {height}"
      role="img"
      aria-label="The message as {run.blocks.length} padded blocks of {size} bytes, and the 8 words of the state. {done} of the blocks have been through the compression function."
    >
      <text class="heading" x="16" y="18">
        The padded message: {run.blocks.length} {run.blocks.length === 1 ? "block" : "blocks"} of {size} bytes
      </text>
      {#each run.blocks as block, b}
        <g class="block" class:current={b === current} class:done={b < done && b !== current}>
          <text class="axis" x={LEFT - 8} y={36 + b * ROW + 11} text-anchor="end">block {b + 1}</text>
          {#each block as _, k}
            <rect class="byte {part(b * size + k)}" x={LEFT + k * byte} y={36 + b * ROW} width={byte - 1} height="14" />
          {/each}
          {#if b === current}
            <rect class="frame" x={LEFT - 3} y={33 + b * ROW} width={size * byte + 5} height="20" rx="3" />
          {/if}
        </g>
      {/each}

      <text class="heading" x="16" y={stateTop + 18}>The state: 8 words of {f.word} bits, in hexadecimal</text>
      {#each stage.state as word, i}
        <g class="cell {cell(i)}">
          <rect x={wx(i)} y={wy(i)} width={WORD} height="34" rx="5" />
          <text class="mono" x={wx(i) + WORD / 2} y={wy(i) + 22} text-anchor="middle">{word.toString(16).padStart(digits, "0")}</text>
        </g>
      {/each}
    </svg>
  </div>
  <p class="key">
    <span class="chip role-sig">Message</span>
    <span class="chip role-calc">Padding</span>
    <span class="chip role-secret">Length of the message</span>
    <span class="chip state">State</span>
    <span class="chip role-public">Hash</span>
  </p>
  <div class="readouts">
    <div class="readout">
      <span>Blocks done</span>
      <b class="big">{done} of {run.blocks.length}</b>
    </div>
    <div class="readout" class:role-public={stage.kind === "output"}>
      <span>{f.name} of the message</span>
      <output for="walk-message">{stage.kind === "output" ? toHex(stage.output) : "Not read yet"}</output>
    </div>
  </div>
  <figcaption>
    {#if stage.kind === "start"}
      The state starts as eight fixed words, the same for every message. The message is {bytes.length} bytes, and
      padding brings it to {run.blocks.length === 1 ? "one block" : `${run.blocks.length} blocks`} of {size}.
    {:else if stage.kind === "compress"}
      The compression function takes the state and block {stage.block + 1}, and gives a new state. All eight words
      have changed.
      {stage.block + 1 < run.blocks.length ? "The next block goes in with this state." : "That was the last block."}
    {:else if kept === 8}
      The eight words of the state, written out one after another, are the hash. Nothing is held back.
    {:else}
      The first {kept} words of the state are the hash. The last {8 - kept === 1 ? "one is" : `${8 - kept} are`} thrown
      away.
    {/if}
  </figcaption>
</figure>

<style>
  svg {
    min-width: 52rem;
  }

  .where {
    font-size: 0.92rem;
    color: var(--muted);
  }

  .where b {
    font-weight: 600;
    color: var(--ink);
  }

  .heading {
    font-size: 13px;
    font-weight: 600;
  }

  .axis {
    fill: var(--muted);
    font-size: 11px;
  }

  /* The padded message */

  .byte.message {
    fill: var(--sig);
  }

  .byte.zero {
    fill: var(--calc-soft);
    stroke: var(--calc);
    stroke-width: 0.5;
  }

  .byte.mark {
    fill: var(--calc);
  }

  .byte.length {
    fill: var(--secret);
  }

  .block.done {
    opacity: 0.4;
  }

  .frame {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  /* The state */

  .cell rect {
    fill: var(--role-soft);
    stroke: var(--role);
    stroke-width: 1.5;
    stroke-opacity: 0.5;
  }

  .cell text {
    fill: var(--ink);
    font-size: 15px;
    font-weight: 500;
  }

  .fixed {
    --role: var(--calc);
    --role-soft: var(--calc-soft);
  }

  .state {
    --role: var(--accent);
    --role-soft: var(--accent-soft);
  }

  .cell.out {
    --role: var(--public);
    --role-soft: var(--public-soft);
  }

  .cell.out rect {
    stroke-opacity: 1;
  }

  .cell.dropped {
    --role: var(--calc);
    --role-soft: var(--sunken);
  }

  .cell.dropped text {
    fill: var(--muted);
    text-decoration: line-through;
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
  }
</style>
