import type { IconName } from '@/components/ui/icon';

/**
 * Photos for the "Che attrezzi hai?" tiles. Put each image in assets/images/equipment/ with the file name below
 * (square, white background like the food photos, ~600×600 .webp) and replace its `null` with
 * `require('../../../assets/images/equipment/<name>.webp')`. Until then the tile shows the icon.
 *
 *   dumbbells.webp  barbell.webp  rack.webp  bench.webp  machines.webp  cables.webp
 *   kettlebell.webp  bands.webp  pullupBar.webp  dipBars.webp  cardioMachine.webp
 */
export const EQUIPMENT_PHOTOS: Record<string, number | null> = {
  dumbbells: null,
  barbell: null,
  rack: null,
  bench: null,
  machines: null,
  cables: null,
  kettlebell: null,
  bands: null,
  pullupBar: null,
  dipBars: null,
  cardioMachine: null,
};

/** Shown on the tile while its photo is missing. */
export const EQUIPMENT_ICON: Record<string, IconName> = {
  dumbbells: 'training',
  barbell: 'barbellLine',
  rack: 'barbellLine',
  bench: 'training',
  machines: 'training',
  cables: 'training',
  kettlebell: 'training',
  bands: 'training',
  pullupBar: 'barbellLine',
  dipBars: 'barbellLine',
  cardioMachine: 'running',
};
