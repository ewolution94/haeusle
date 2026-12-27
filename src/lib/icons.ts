import { Baby, Bath, BedDouble, Blocks, Bot, CookingPot, Guitar, Monitor, Sofa, Leaf, Newspaper, Recycle, Shirt, Sprout, StickyNote, Trash2, Utensils, Wind } from '@lucide/svelte';
import type { PropId } from './duties.ts';
import type { RoomId } from './plan.ts';

/** Each thing's sign and colour, the same on its bubble, its card and in the list. Dark ink reads on all of them. */
export const SIGN: Record<PropId, { icon: typeof Wind; colour: string }> = {
  windows: { icon: Wind, colour: '#7fd0f2' }, diapers: { icon: Baby, colour: '#ff9ebb' }, dishwasher: { icon: Utensils, colour: '#6fd6c8' }, laundry: { icon: Shirt, colour: '#ffb366' },
  'bin-black': { icon: Trash2, colour: '#b9c0d0' }, 'bin-blue': { icon: Newspaper, colour: '#8fbcff' }, 'bin-yellow': { icon: Recycle, colour: '#ffd23f' }, 'bin-brown': { icon: Leaf, colour: '#d9ab7c' },
  vacuum: { icon: Bot, colour: '#c5b3ff' }, plants: { icon: Sprout, colour: '#8edb8a' }, bath: { icon: Bath, colour: '#8fdcff' }, bed: { icon: BedDouble, colour: '#a9b8ff' }, toys: { icon: Blocks, colour: '#ff9f8f' }, note: { icon: StickyNote, colour: '#ffe14d' },
};

/** The rooms, in the colours they have in the house. */
export const ROOM: Record<RoomId, { icon: typeof Bath; colour: string }> = {
  kitchen: { icon: CookingPot, colour: '#ffd977' }, living: { icon: Sofa, colour: '#5cc9bc' }, nursery: { icon: Baby, colour: '#b5a5f5' }, office: { icon: Monitor, colour: '#a2def7' },
  bedroom: { icon: BedDouble, colour: '#f8c4a8' }, dressing: { icon: Shirt, colour: '#f8b9ca' }, bath: { icon: Bath, colour: '#b8ecf1' }, hobby: { icon: Guitar, colour: '#b1dba1' },
};
