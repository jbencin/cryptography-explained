<script lang="ts">
  // The permutation one step at a time, on two inputs at once. The grid is
  // the state of input B, with the bits that differ from input A marked.
  import { toHex, utf8 } from "../../lib/bytes.ts";
  import { bit, firstBlock, rate, ROUNDS, SHA3_256, STEPS, steps, toBytes } from "../../lib/keccak.ts";

  let a = $state("bat");
  let b = $state("cat");
  let at = $state(0);

  const LAST = ROUNDS * STEPS.length;
  // Lanes of the rate. The rest are capacity.
  const RATE_LANES = rate(SHA3_256) / 8;
  // Lanes that hold the hash once the permutation is done
  const HASH_LANES = SHA3_256.output / 8;

  const runA = $derived(steps(firstBlock(utf8(a), SHA3_256)));
  const runB = $derived(steps(firstBlock(utf8(b), SHA3_256)));
  const hashOf = (run: bigint[][]) => toHex(toBytes(run[LAST]).subarray(0, SHA3_256.output));

  const cells = $derived(
    Array.from({ length: 1600 }, (_, n) => {
      const lane = n >> 6;
      const z = n & 63;
      const on = bit(runB[at], lane, z);
      return { lane, z, on, differs: on !== bit(runA[at], lane, z) };
    }),
  );
  const differing = $derived(cells.filter((cell) => cell.differs).length);

  const round = $derived(Math.floor((at - 1) / STEPS.length));
  const step = $derived(at === 0 ? undefined : STEPS[(at - 1) % STEPS.length]);

  // Each lane is 8 rows of 8 bits, and the lanes are 5 by 5
  const BIT = 9;
  const PITCH = 8 * BIT + 12;
  const LEFT = 26;
  const TOP = 26;
  const laneX = (lane: number) => LEFT + (lane % 5) * PITCH;
  const laneY = (lane: number) => TOP + Math.floor(lane / 5) * PITCH;
  const SIZE = LEFT + 5 * PITCH - 6;

  const frame = (lane: number) => (at === LAST && lane < HASH_LANES ? "hash" : lane < RATE_LANES ? "rate" : "capacity");
</script>

<figure class="widget">
  <div class="widget-title">
    <strong>Two inputs, one step at a time</strong>
    <span>SHA3-256, one block</span>
  </div>
  <div class="controls">
    <label class="field grow" for="rounds-a">
      Input A
      <input id="rounds-a" type="text" bind:value={a} maxlength="40" autocomplete="off" spellcheck="false" />
    </label>
    <label class="field grow" for="rounds-b">
      Input B
      <input id="rounds-b" type="text" bind:value={b} maxlength="40" autocomplete="off" spellcheck="false" />
    </label>
  </div>
  <div class="controls">
    <label class="field grow" for="rounds-at">
      Steps done: {at} of {LAST}
      <input id="rounds-at" type="range" min="0" max={LAST} bind:value={at} />
    </label>
    <div class="segmented">
      <button id="rounds-back" disabled={at === 0} onclick={() => (at -= 1)}>Back a step</button>
      <button id="rounds-step" class="primary" disabled={at === LAST} onclick={() => (at += 1)}>Next step</button>
      <button id="rounds-round" disabled={at === LAST} onclick={() => (at = (Math.floor(at / 5) + 1) * 5)}>
        Finish the round
      </button>
    </div>
  </div>
  <div class="body">
    <div class="diagram">
      <svg
        viewBox="0 0 {SIZE} {SIZE}"
        role="img"
        aria-label="The 1,600 bits of the state, as 25 lanes of 64 bits. {differing} bits differ between the two inputs."
      >
        {#each { length: 5 } as _, i}
          <text class="axis" x={laneX(i) + 4 * BIT} y="15" text-anchor="middle">x = {i}</text>
          <text class="axis" x="15" y={laneY(5 * i) + 4 * BIT} text-anchor="middle" transform="rotate(-90 15 {laneY(5 * i) + 4 * BIT})">
            y = {i}
          </text>
        {/each}
        {#each { length: 25 } as _, lane}
          <rect class="lane {frame(lane)}" x={laneX(lane) - 3} y={laneY(lane) - 3} width={8 * BIT + 5} height={8 * BIT + 5} rx="4" />
        {/each}
        {#each cells as cell}
          <rect
            class="bit"
            class:on={cell.on === 1}
            class:differs={cell.differs}
            x={laneX(cell.lane) + (cell.z % 8) * BIT}
            y={laneY(cell.lane) + Math.floor(cell.z / 8) * BIT}
            width={BIT - 1.5}
            height={BIT - 1.5}
            rx="1.5"
          />
        {/each}
      </svg>
    </div>
    <div class="side">
      <p class="where" aria-live="polite">
        {#if step}
          Round {round + 1} of {ROUNDS}, after <b>{step.letter}</b> ({step.name})
        {:else}
          Before round 1
        {/if}
      </p>
      <p class="what">
        {#if !step}
          The first block of each input has been XORed into a state of zeros. The states differ only where the inputs do.
        {:else if step.name === "theta"}
          θ XORs into every bit the parity of two columns beside it, where a column is the five bits that sit above one
          another. A single changed bit changes 11: itself, and the ten bits of the two columns it feeds.
        {:else if step.name === "rho"}
          ρ rotates each lane by its own fixed number of places, so that bits which were side by side in different lanes
          no longer are. It moves the differences and adds none.
        {:else if step.name === "pi"}
          π moves 24 of the 25 lanes to other places in the grid, so that bits which shared a column are spread across
          it. It moves the differences and adds none.
        {:else if step.name === "chi"}
          χ combines each bit with the two after it in its row, using AND. It is the only step that is not linear, and
          without it the whole permutation could be solved as a set of simple equations.
        {:else}
          ι XORs a constant into lane (0, 0), a different one in each round, so that no two rounds are the same. Both
          states get the same constant, so no difference changes.
        {/if}
        {#if at === LAST}
          The permutation is done. The first four lanes are the hash.
        {/if}
      </p>
      <div class="readout" class:role-public={at === LAST}>
        <span>Bits that differ between A and B</span>
        <b class="big">{differing.toLocaleString("en-US")} of 1,600</b>
      </div>
      <p class="key">
        <span class="chip on">A bit that is 1</span>
        <span class="chip differs">Differs from input A</span>
        <span class="chip rate">Rate</span>
        <span class="chip role-secret">Capacity</span>
        {#if at === LAST}<span class="chip role-public">Hash</span>{/if}
      </p>
    </div>
  </div>
  <div class="readouts">
    <div class="readout">
      <span>SHA3-256 of input A</span>
      <output for="rounds-a">{hashOf(runA)}</output>
    </div>
    <div class="readout">
      <span>SHA3-256 of input B</span>
      <output for="rounds-b">{hashOf(runB)}</output>
    </div>
  </div>
  <figcaption>
    The state of input B, as 25 lanes of 64 bits. Each lane is drawn as 8 rows of 8, with its first bit at the top left.
    Both hashes are what the first four lanes hold after step {LAST}.
  </figcaption>
</figure>

<style>
  .body {
    display: grid;
    grid-template-columns: minmax(0, 27rem) minmax(0, 1fr);
    align-items: start;
    gap: 1.2rem 1.5rem;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .where {
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 650;
  }

  .what {
    font-size: 0.95rem;
    line-height: 1.5;
    /* Room for the longest of the six, so the readout below does not jump */
    min-height: 9em;
  }

  .axis {
    fill: var(--muted);
    font-size: 11px;
  }

  .lane {
    fill: none;
    stroke: var(--role);
    stroke-width: 1.5;
    stroke-opacity: 0.55;
  }

  .rate {
    --role: var(--accent);
    --role-soft: var(--accent-soft);
  }

  .lane.capacity {
    --role: var(--secret);
  }

  .lane.hash {
    --role: var(--public);
    stroke-width: 2.5;
    stroke-opacity: 1;
  }

  .bit {
    fill: var(--sunken);
    /* 1,600 of these change at once when the slider moves */
    transition: none;
  }

  .bit.on {
    fill: var(--calc);
  }

  .bit.differs {
    fill: var(--sig-soft);
    stroke: var(--sig);
    stroke-width: 1.5;
  }

  .bit.on.differs {
    fill: var(--sig);
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
  }

  .chip.on::before {
    background: var(--calc);
    border-color: var(--calc);
  }

  .chip.differs {
    --role: var(--sig);
    --role-soft: var(--sig);
  }

  @media (max-width: 52rem) {
    .body {
      grid-template-columns: minmax(0, 1fr);
    }

    .what {
      min-height: 0;
    }
  }
</style>
