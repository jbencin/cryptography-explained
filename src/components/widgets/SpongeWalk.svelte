<script lang="ts">
  // One message through the sponge, a stage at a time: its padded blocks
  // above, and the 200 bytes of the state below.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { rate, SHA3_224, SHA3_256, SHA3_384, SHA3_512, stages, STATE_BYTES } from "../../lib/keccak.ts";

  const FUNCTIONS = [SHA3_224, SHA3_256, SHA3_384, SHA3_512];

  let message = $state(
    "A sponge soaks up water a little at a time and holds all of it. SHA-3 takes in a message one block at a time, and every block changes the whole state.",
  );
  // Not a deep proxy, so that it can be compared with the entries of `FUNCTIONS`
  let sponge = $state.raw(SHA3_256);
  let wanted = $state(0);

  const bytes = $derived(utf8(message));
  const run = $derived(stages(bytes, sponge));
  const r = $derived(rate(sponge));
  const last = $derived(run.stages.length - 1);
  // A shorter message has fewer stages, so the one being shown may be gone
  const at = $derived(Math.min(wanted, last));
  const stage = $derived(run.stages[at]);
  const before = $derived(run.stages[Math.max(at - 1, 0)].state);
  // The block being absorbed or just absorbed, and how many are fully in
  const current = $derived(stage.kind === "absorb" || stage.kind === "permute" ? stage.block : -1);
  const absorbed = $derived(
    stage.kind === "start" ? 0 : stage.kind === "absorb" ? stage.block : stage.kind === "permute" ? stage.block + 1 : run.blocks.length,
  );

  /** What byte `k` of the padded message is */
  function part(k: number) {
    if (k < bytes.length) return "message";
    if (k === bytes.length || k === run.blocks.length * r - 1) return "mark";
    return "zero";
  }

  /** How byte `k` of the state is drawn at this stage */
  function cell(k: number) {
    const side = k < r ? "rate" : "capacity";
    if (stage.kind === "squeeze" && k < sponge.output) return "out";
    if (stage.kind === "absorb" && run.blocks[stage.block][k]) return `${side} in`;
    return stage.state[k] === before[k] ? side : `${side} changed`;
  }

  // The blocks, one row each
  const BYTE = 5.6;
  const ROW = 20;
  const LEFT = 68;
  // The state: five rows of five lanes, each lane 8 bytes
  const CELL = 20;
  const GAP = 12;
  const stateTop = $derived(46 + run.blocks.length * ROW);
  const cx = (k: number) => 16 + (k % 40) * CELL + Math.floor((k % 40) / 8) * GAP;
  const cy = (k: number) => stateTop + 30 + Math.floor(k / 40) * 24;
  const height = $derived(stateTop + 30 + 5 * 24 + 6);

  const title = $derived(
    stage.kind === "start"
      ? "Start"
      : stage.kind === "absorb"
        ? `Block ${stage.block + 1} goes in`
        : stage.kind === "permute"
          ? `Permutation, after block ${stage.block + 1}`
          : "Read the hash",
  );
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>One message through the sponge</strong>
    <span>{sponge.name}: {r} bytes of rate, {sponge.capacity} of capacity</span>
  </div>
  <div class="controls">
    <label class="field grow" for="sponge-message">
      Message
      <input id="sponge-message" type="text" bind:value={message} maxlength="400" autocomplete="off" spellcheck="false" />
    </label>
    <div class="field">
      <span id="sponge-function">Function</span>
      <div class="segmented" role="group" aria-labelledby="sponge-function">
        {#each FUNCTIONS as option}
          <button id="sponge-{option.name}" aria-pressed={option === sponge} onclick={() => (sponge = option)}>
            {option.name}
          </button>
        {/each}
      </div>
    </div>
  </div>
  <div class="controls">
    <div class="segmented">
      <button id="sponge-back" disabled={at === 0} onclick={() => (wanted = at - 1)}>Back</button>
      <button id="sponge-next" class="primary" disabled={at === last} onclick={() => (wanted = at + 1)}>Next</button>
      <button id="sponge-restart" disabled={at === 0} onclick={() => (wanted = 0)}>Start over</button>
    </div>
    <p class="where" aria-live="polite">Stage {at + 1} of {last + 1}: <b>{title}</b></p>
  </div>
  <div class="diagram">
    <svg
      viewBox="0 0 880 {height}"
      role="img"
      aria-label="The message as {run.blocks.length} padded blocks of {r} bytes, and the 200 bytes of the state. {absorbed} of the blocks have been absorbed."
    >
      <text class="heading" x="16" y="18">
        The padded message: {run.blocks.length} {run.blocks.length === 1 ? "block" : "blocks"} of {r} bytes
      </text>
      {#each run.blocks as block, b}
        <g class="block" class:current={b === current} class:done={b < absorbed && b !== current}>
          <text class="axis" x={LEFT - 8} y={36 + b * ROW + 11} text-anchor="end">block {b + 1}</text>
          {#each block as _, k}
            <rect class="byte {part(b * r + k)}" x={LEFT + k * BYTE} y={36 + b * ROW} width={BYTE - 1} height="14" />
          {/each}
          {#if b === current}
            <rect class="frame" x={LEFT - 3} y={33 + b * ROW} width={r * BYTE + 5} height="20" rx="3" />
          {/if}
        </g>
      {/each}

      <text class="heading" x="16" y={stateTop + 18}>The state: 200 bytes, in hexadecimal</text>
      {#each { length: STATE_BYTES } as _, k}
        <g class="cell {cell(k)}">
          <rect x={cx(k)} y={cy(k)} width={CELL - 2} height="20" rx="3" />
          <text class="mono" x={cx(k) + (CELL - 2) / 2} y={cy(k) + 14} text-anchor="middle">{toHex(stage.state.subarray(k, k + 1))}</text>
        </g>
      {/each}
    </svg>
  </div>
  <p class="key">
    <span class="chip role-sig">Message</span>
    <span class="chip role-calc">Padding</span>
    <span class="chip rate">Rate</span>
    <span class="chip role-secret">Capacity</span>
    <span class="chip role-public">Hash</span>
  </p>
  <div class="readouts">
    <div class="readout">
      <span>Blocks absorbed</span>
      <b class="big">{absorbed} of {run.blocks.length}</b>
    </div>
    <div class="readout" class:role-public={stage.kind === "squeeze"}>
      <span>{sponge.name} of the message</span>
      <output for="sponge-message">{stage.kind === "squeeze" ? toHex(stage.output) : "Not read yet"}</output>
    </div>
  </div>
  <figcaption>
    {#if stage.kind === "start"}
      The state starts as 1,600 zero bits. The message is {bytes.length} bytes, and padding brings it to
      {run.blocks.length === 1 ? "one block" : `${run.blocks.length} blocks`} of {r}.
    {:else if stage.kind === "absorb"}
      Block {stage.block + 1} is XORed into the first {r} bytes of the state, the rate. The last {sponge.capacity} bytes,
      the capacity, are left as they were.
    {:else if stage.kind === "permute"}
      The permutation scrambles all 200 bytes. Now the capacity depends on
      {stage.block === 0 ? "the block" : `all ${stage.block + 1} blocks`} too.
      {stage.block + 1 < run.blocks.length ? "The next block is XORed into this." : "That was the last block."}
    {:else}
      The first {sponge.output} bytes of the state are the hash. The other {STATE_BYTES - sponge.output} are never shown
      to anyone.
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
    stroke-width: 1;
    stroke-opacity: 0.35;
  }

  .cell text {
    fill: var(--muted);
    font-size: 10.5px;
  }

  .cell.changed text,
  .cell.in text,
  .cell.out text {
    fill: var(--ink);
    font-weight: 500;
  }

  .rate {
    --role: var(--accent);
    --role-soft: var(--accent-soft);
  }

  .capacity {
    --role: var(--secret);
    --role-soft: var(--secret-soft);
  }

  .cell.in {
    --role: var(--sig);
    --role-soft: var(--sig-soft);
  }

  .cell.out {
    --role: var(--public);
    --role-soft: var(--public-soft);
  }

  .cell.in rect,
  .cell.out rect {
    stroke-opacity: 1;
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
  }
</style>
