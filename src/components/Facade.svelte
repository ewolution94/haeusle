<!-- A house in a few strokes, for choosing one: its roof, its windows, who lives beside it. -->
<script lang="ts">
  import { KINDS, WALLS, type HouseId } from '../lib/plan.ts';
  let { house, door }: { house: HouseId; door: string } = $props();
  const K = $derived(KINDS[house]);
  const pitched = $derived(house === 'town' || house === 'villa');
  const w = $derived(K.cols * 15);
  const rows = $derived(house === 'flat' ? 3 : K.storeys[0]);
  const top = $derived(62 - rows * 13);
  const x0 = $derived(48 - w / 2);
  const next = $derived(house === 'town' ? ['#f3c1a9', '#f2d68f'] : ['#dfe3e8', '#dfe3e8']);
</script>

<svg viewBox="0 0 96 68" aria-hidden="true">
  {#if !K.alone}{#each [0, 1] as k (k)}<rect x={k ? x0 + w : x0 - 40} y={top} width="40" height={62 - top} fill={next[k]} />{#if pitched}<path d={k ? `M${x0 + w} ${top}l7 -13h40v13Z` : `M${x0 - 40} ${top}v-13h33l7 13Z`} fill="#a9584a" opacity="0.6" />{/if}{/each}{/if}
  <rect x={x0} y={top} width={w} height={62 - top} fill={WALLS[K.wall]} stroke="#46506a" stroke-width="1.2" />
  {#if pitched}<path d="M{x0 - 3} {top}l8 -14h{w - 10}l8 14Z" fill="#b54335" stroke="#46506a" stroke-width="1.2" stroke-linejoin="round" />{:else}<rect x={x0 - 2} y={top - 3} width={w + 4} height="4" rx="1" fill="#46506a" />{/if}
  {#each Array.from({ length: rows * K.cols }, (_, i) => i) as i (i)}
    {const r = $derived(Math.floor(i / K.cols))}
    {const lit = $derived(house !== 'flat' || r === 1)}
    <rect x={x0 + (i % K.cols) * 15 + 3.5} y={62 - (r + 1) * 13 + 3} width="8" height="7" rx="0.8" fill={lit ? '#ffd45e' : '#9fb6d0'} stroke="#46506a" stroke-width="1" />
  {/each}
  <rect x={x0 + (K.cols === 3 ? 1 : K.cols - 1) * 15 + 3.5} y="51.5" width="7" height="10.5" fill={door} stroke="#46506a" stroke-width="1" />
  <path d="M0 62.5h96" stroke="#4fa553" stroke-width="3" />
</svg>

<style>svg { display: block; width: 100%; height: auto; border-radius: 12px; background: linear-gradient(#8fd0f6, #d6effb); }</style>
