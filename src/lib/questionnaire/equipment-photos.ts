import type { IconName } from '@/components/ui/icon';

/**
 * Photos for the "Che attrezzi hai?" tiles: assets/images/equipment/<name>.webp, square 600×600 on white like the
 * food photos. A new tool without a photo yet: `null`, and the tile shows its icon.
 */
export const EQUIPMENT_PHOTOS: Record<string, number | null> = {
  dumbbells: require('../../../assets/images/equipment/dumbbells.webp'),
  barbell: require('../../../assets/images/equipment/barbell.webp'),
  rack: require('../../../assets/images/equipment/rack.webp'),
  bench: require('../../../assets/images/equipment/bench.webp'),
  machines: require('../../../assets/images/equipment/machines.webp'),
  cables: require('../../../assets/images/equipment/cables.webp'),
  kettlebell: require('../../../assets/images/equipment/kettlebell.webp'),
  bands: require('../../../assets/images/equipment/bands.webp'),
  pullupBar: require('../../../assets/images/equipment/pullupBar.webp'),
  dipBars: require('../../../assets/images/equipment/dipBars.webp'),
  cardioMachine: require('../../../assets/images/equipment/cardioMachine.webp'),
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
