import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Apple,
  Bean,
  Camera,
  BicepsFlexed,
  CircleCheck,
  Carrot,
  Coffee,
  ConciergeBell,
  Crosshair,
  Droplet,
  Dumbbell,
  Drumstick,
  Flame,
  GlassWater,
  LayoutGrid,
  Milk,
  PersonStanding,
  ScanBarcode,
  Sparkles,
  Timer,
  Utensils,
  Wheat,
  type LucideIcon,
} from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { BrandMark } from '@/components/ui/brand-mark';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type IonName = ComponentProps<typeof Ionicons>['name'];

/**
 * Lucide covers everything to do with food.
 *
 * The rest of the app draws from Ionicons and Material Community Icons,
 * which mix filled and outlined shapes; across the nutrition screens that
 * read as a jumble (a solid drumstick next to an outlined barley stalk
 * next to a water drop). Lucide is one consistent stroke weight, and has a
 * genuine glyph for each food group rather than the nearest approximation
 * — barley standing in for carbohydrates, a water drop for fats.
 *
 * Individual foods in the meal log are pictures, not icons: FoodThumb
 * (components/nutrition/food-thumb.tsx) shows a photo or 3D image of each.
 */
const LUCIDE_ICONS = {
  protein: Drumstick,
  carbs: Wheat,
  fats: Droplet,
  nutrition: Apple,
  utensils: Utensils,
  // Outline counterparts of the filled flame/target, for the Home gauge's three columns.
  flameLine: Flame,
  crosshair: Crosshair,
  water: GlassWater,
  barcode: ScanBarcode,
  // The camera next to the barcode in "Aggiungi alimento": calories and macros from a photo of the plate.
  mealPhoto: Camera,
  mealSun: Coffee,
  mealMidday: Utensils,
  mealMoon: ConciergeBell,
  mealSnack: Apple,
  // The one food group with no macro glyph of its own.
  foodVeg: Carrot,
  // The category chips of "Aggiungi alimento".
  categoryAll: LayoutGrid,
  categoryDairy: Milk,
  categoryLegumes: Bean,
  // A thin, line-drawn dumbbell: the stand-in picture of an exercise with no animation of its own.
  dumbbellLine: Dumbbell,
  // The goals of "Allenamento veloce" drawn from Lucide (the others are the line pictograms below).
  bicepsLine: BicepsFlexed,
  personLine: PersonStanding,
  timerLine: Timer,
  // Line counterparts of filled glyphs, for icons shown on the page with no tile behind them.
  sparkleLine: Sparkles,
  checkCircleLine: CircleCheck,
} satisfies Record<string, LucideIcon>;

/**
 * Semantic icon names used across the app. Keeping a single mapping here
 * means screens never reference a raw icon-set name directly, so the
 * underlying icon set can change without touching feature code.
 */
const ICONS = {
  home: { set: 'ion', name: 'home' },
  homeActive: { set: 'ion', name: 'home' },
  training: { set: 'mci', name: 'dumbbell' },
  speedFast: { set: 'mci', name: 'speedometer' },
  sportBall: { set: 'mci', name: 'soccer' },
  speedMedium: { set: 'mci', name: 'speedometer-medium' },
  speedSlow: { set: 'mci', name: 'speedometer-slow' },
  body: { set: 'mci', name: 'human' },
  progress: { set: 'mci', name: 'chart-line' },
  plans: { set: 'ion', name: 'clipboard-outline' },
  flag: { set: 'ion', name: 'flag-outline' },
  profile: { set: 'ion', name: 'person-circle-outline' },

  gym: { set: 'mci', name: 'weight-lifter' },
  kettlebell: { set: 'mci', name: 'kettlebell' },
  rowing: { set: 'mci', name: 'rowing' },
  jumpRope: { set: 'mci', name: 'jump-rope' },
  functional: { set: 'mci', name: 'lightning-bolt-outline' },
  running: { set: 'mci', name: 'run' },
  swimming: { set: 'mci', name: 'swim' },
  tennis: { set: 'mci', name: 'tennis' },
  cycling: { set: 'mci', name: 'bike' },
  soccer: { set: 'mci', name: 'soccer' },
  basketball: { set: 'mci', name: 'basketball' },
  volleyball: { set: 'mci', name: 'volleyball' },
  boxing: { set: 'mci', name: 'boxing-glove' },
  yoga: { set: 'mci', name: 'yoga' },
  skiing: { set: 'mci', name: 'ski' },
  hiking: { set: 'mci', name: 'hiking' },
  otherSport: { set: 'mci', name: 'dots-horizontal-circle-outline' },

  flame: { set: 'ion', name: 'flame' },
  trendUp: { set: 'ion', name: 'trending-up' },
  trendDown: { set: 'ion', name: 'trending-down' },
  trendFlat: { set: 'ion', name: 'remove' },
  check: { set: 'ion', name: 'checkmark' },
  checkCircle: { set: 'ion', name: 'checkmark-circle' },
  chevronRight: { set: 'ion', name: 'chevron-forward' },
  chevronDown: { set: 'ion', name: 'chevron-down' },
  close: { set: 'ion', name: 'close' },
  plus: { set: 'ion', name: 'add' },
  calendar: { set: 'ion', name: 'calendar-outline' },
  target: { set: 'mci', name: 'target' },
  sleep: { set: 'ion', name: 'moon-outline' },
  heart: { set: 'ion', name: 'heart-outline' },
  scale: { set: 'mci', name: 'scale-bathroom' },
  ruler: { set: 'mci', name: 'tape-measure' },
  camera: { set: 'ion', name: 'camera-outline' },
  image: { set: 'ion', name: 'image-outline' },
  file: { set: 'ion', name: 'document-text-outline' },
  bolt: { set: 'ion', name: 'flash' },
  info: { set: 'ion', name: 'information-circle-outline' },
  alert: { set: 'ion', name: 'alert-circle-outline' },
  sparkle: { set: 'ion', name: 'sparkles' },
  settings: { set: 'ion', name: 'settings-outline' },
  medal: { set: 'mci', name: 'medal-outline' },
  arrowBack: { set: 'ion', name: 'chevron-back' },
  search: { set: 'ion', name: 'search' },
  send: { set: 'ion', name: 'send' },
  chatBubble: { set: 'ion', name: 'chatbubble-ellipses' },
  minus: { set: 'ion', name: 'remove-circle-outline' },
  minusSign: { set: 'ion', name: 'remove' },
  addCircle: { set: 'ion', name: 'add-circle' },
  addCircleOutline: { set: 'ion', name: 'add-circle-outline' },
  trash: { set: 'ion', name: 'trash-outline' },
  logout: { set: 'ion', name: 'log-out-outline' },
  footsteps: { set: 'mci', name: 'shoe-print' },
  moon: { set: 'ion', name: 'moon' },
  chevronUp: { set: 'ion', name: 'chevron-up' },
  download: { set: 'ion', name: 'download-outline' },
  share: { set: 'ion', name: 'share-outline' },
  copy: { set: 'ion', name: 'copy-outline' },
  refresh: { set: 'ion', name: 'refresh-outline' },
  swap: { set: 'ion', name: 'swap-vertical' },
  lock: { set: 'ion', name: 'lock-closed-outline' },
  trophy: { set: 'ion', name: 'trophy' },
  bulb: { set: 'ion', name: 'bulb' },
  armFlex: { set: 'mci', name: 'arm-flex' },
  clockOutline: { set: 'mci', name: 'clock-outline' },
  hourglass: { set: 'mci', name: 'timer-sand' },
  weightKg: { set: 'mci', name: 'weight-kilogram' },
  repsHash: { set: 'mci', name: 'pound' },
  crossedArrows: { set: 'mci', name: 'arrow-decision-outline' },
  barbell: { set: 'ion', name: 'barbell' },
  barChart: { set: 'ion', name: 'stats-chart' },
  star: { set: 'ion', name: 'star' },
  starOutline: { set: 'ion', name: 'star-outline' },
  clock: { set: 'ion', name: 'time-outline' },
  gauge: { set: 'mci', name: 'speedometer' },
  personFilled: { set: 'ion', name: 'person' },
  bell: { set: 'ion', name: 'notifications-outline' },
  play: { set: 'ion', name: 'play' },
  pause: { set: 'ion', name: 'pause' },
  stop: { set: 'ion', name: 'stop' },
  edit: { set: 'ion', name: 'create-outline' },
  link: { set: 'ion', name: 'link' },
  watch: { set: 'mci', name: 'watch-variant' },

  // Onboarding question/option icons (see lib/questionnaire/presentation.ts).
  genderMale: { set: 'mci', name: 'gender-male' },
  genderFemale: { set: 'mci', name: 'gender-female' },
  laptop: { set: 'mci', name: 'laptop' },
  walk: { set: 'mci', name: 'walk' },
  standing: { set: 'mci', name: 'human-handsup' },
  leaf: { set: 'mci', name: 'leaf' },
  sprout: { set: 'mci', name: 'sprout' },
  fish: { set: 'mci', name: 'fish' },
  homeOutline: { set: 'ion', name: 'home-outline' },
  tree: { set: 'mci', name: 'tree' },
  shuffle: { set: 'ion', name: 'shuffle' },
  eye: { set: 'ion', name: 'eye-outline' },
  eyeOff: { set: 'ion', name: 'eye-off-outline' },
  mail: { set: 'ion', name: 'mail-outline' },
  list: { set: 'ion', name: 'list' },
} as const satisfies Record<string, { set: 'mci' | 'ion'; name: MCIName | IonName }>;

/** Glyphs no icon set draws well, drawn here as filled silhouettes in a 24-pt box like the MCI ones. */
const CUSTOM_ICONS = {
  // A filled horizontal dumbbell like iOS's dumbbell.fill: tall inner plates, short outer plates, thin bar.
  dumbbellFill: 'M2.8 8.5h0a1.3 1.3 0 0 1 1.3 1.3v4.4a1.3 1.3 0 0 1 -1.3 1.3h-0a1.3 1.3 0 0 1 -1.3 -1.3v-4.4a1.3 1.3 0 0 1 1.3 -1.3zM6.2 6h0a1.4 1.4 0 0 1 1.4 1.4v9.2a1.4 1.4 0 0 1 -1.4 1.4h-0a1.4 1.4 0 0 1 -1.4 -1.4v-9.2a1.4 1.4 0 0 1 1.4 -1.4zM7.8 10.9h8.4a0.6 0.6 0 0 1 0.6 0.6v1a0.6 0.6 0 0 1 -0.6 0.6h-8.4a0.6 0.6 0 0 1 -0.6 -0.6v-1a0.6 0.6 0 0 1 0.6 -0.6zM17.8 6h0a1.4 1.4 0 0 1 1.4 1.4v9.2a1.4 1.4 0 0 1 -1.4 1.4h-0a1.4 1.4 0 0 1 -1.4 -1.4v-9.2a1.4 1.4 0 0 1 1.4 -1.4zM21.2 8.5h0a1.3 1.3 0 0 1 1.3 1.3v4.4a1.3 1.3 0 0 1 -1.3 1.3h-0a1.3 1.3 0 0 1 -1.3 -1.3v-4.4a1.3 1.3 0 0 1 1.3 -1.3z',
  // A stylized leg seen from the side, knee slightly bent, foot forward (the "Gambe" workout).
  leg: 'M6 1h7.5c.9 3.2 1.6 6.3 1.5 9.5-.1 2.8-1.6 5.4-2.3 8.4 2 .5 4.4.9 6.1 1.5 1.2.5 1.1 2.2-.3 2.2H10.6c-.9 0-1.3-.7-1.1-1.6.3-1.1.5-2.1.3-3.1-.3-1.6-1.3-3-.9-4.8.2-1 .9-1.9 1.6-2.6C9.4 7.6 7.4 4.4 6 1z',
  // A filled folder like iOS's folder.fill: the back with its tab, then the front panel slightly flared, split by a gap.
  folder: 'M5.5 3.5h4.2c.5 0 .9.2 1.2.5l1.4 1.5h7.2c.8 0 1.5.7 1.5 1.5V8H4V5c0-.8.7-1.5 1.5-1.5zM3.6 9.2h16.8c.9 0 1.6.8 1.5 1.7l-.8 8.2c-.1.8-.8 1.4-1.6 1.4H4.5c-.8 0-1.5-.6-1.6-1.4l-.8-8.2c-.1-.9.6-1.7 1.5-1.7z',
} as const;

/**
 * Line pictograms in Lucide's style (24-pt box, round caps, same stroke): an exercise that says which muscle group a
 * workout trains — a pull-up for the back, a bench press for the chest, lateral raises for the shoulders, a crunch for
 * the core, a glute bridge, a leg — plus a kettlebell and a barbell. Each entry is a list of paths and circles.
 */
type LineShape = string | { c: [number, number, number] } | { r: [number, number, number, number] };
const LINE_ICONS = {
  muscleBack: ['M3 3h18', 'M7 3.5 6 8l3.5 3', 'M17 3.5 18 8l-3.5 3', 'M9.5 11h5', 'M12 11v6', 'M12 17l-2 4.5', 'M12 17l2 4.5', { c: [12, 7.6, 1.9] }],
  muscleChest: ['M3.5 16.5h12', 'M5.5 16.5V20', 'M13.5 16.5V20', 'M7.5 13.5H14l3.5-3.5 1.5 10', 'M9.5 13.5V8', { c: [9.5, 5.8, 2.2] }, { c: [5, 13.5, 1.7] }],
  muscleShoulders: ['M3.5 9.5v3', 'M20.5 9.5v3', 'M3.5 11h17', 'M12 11v5.5', 'M12 16.5 9.5 21', 'M12 16.5 14.5 21', { c: [12, 6.5, 2] }],
  muscleCore: ['M2.5 20h19', 'M11 18.5l4-5.5 3.5 5.5', 'M11 18.5 6.8 13.8', { c: [5.3, 11.8, 1.8] }],
  muscleGlutes: ['M2.5 20h19', 'M6.5 18.5 12 14.5l4-3 2 8.5', { c: [4.3, 17.8, 1.7] }],
  muscleLegs: ['M8.5 2c-.6 3.6-.3 7 1.4 9.6.5 2.6.1 5.5.1 8.6v1.3h8.2c0-1.2-1.6-1.8-4.2-2.2-.3-2.8.8-5.5.7-8.3-.1-3 .4-6 .9-9'],
  kettlebellLine: ['M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3', { c: [12, 15, 6] }],
  barbellLine: ['M2 12h3', 'M19 12h3', 'M10 12h4', { r: [5, 6, 2.5, 12] }, { r: [16.5, 6, 2.5, 12] }, { r: [7.5, 8.5, 2, 7] }, { r: [14.5, 8.5, 2, 7] }],
} as const satisfies Record<string, readonly LineShape[]>;

/** The FitLab mark as an icon ("diet and training", the plan choice). */
type ComposedIcon = 'planBoth';

export type IconName = keyof typeof ICONS | keyof typeof LUCIDE_ICONS | keyof typeof CUSTOM_ICONS | keyof typeof LINE_ICONS | ComposedIcon;

export type IconProps = {
  name: IconName;
  size?: number;
  color: string;
  /** Line weight of the Lucide (food) glyphs; ignored by the filled icon sets. */
  strokeWidth?: number;
};

/** design-new: every dumbbell in the app is the filled horizontal one of the training week. */
const DUMBBELL_ALIASES = new Set<string>(['training', 'barbell', 'barbellLine']);

export function Icon({ name: asked, size = 22, color, strokeWidth = 1.9 }: IconProps) {
  const name = (DUMBBELL_ALIASES.has(asked) ? 'dumbbellFill' : asked) as IconName;
  if (name in LINE_ICONS) {
    const shapes: readonly LineShape[] = LINE_ICONS[name as keyof typeof LINE_ICONS];
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {shapes.map((s, i) =>
          typeof s === 'string' ? (
            <Path key={i} d={s} />
          ) : 'c' in s ? (
            <Circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} />
          ) : (
            <Rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={1} />
          )
        )}
      </Svg>
    );
  }
  if (name === 'planBoth') {
    // the FitLab mark: diet and training together is FitLab's own full plan
    return <BrandMark height={Math.round(size * 0.78)} color={color} />;
  }
  if (name in CUSTOM_ICONS) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={CUSTOM_ICONS[name as keyof typeof CUSTOM_ICONS]} fill={color} />
      </Svg>
    );
  }
  if (name in LUCIDE_ICONS) {
    const Glyph = LUCIDE_ICONS[name as keyof typeof LUCIDE_ICONS];
    // 1.9 at 22px matches the visual weight of the Ionicons outline
    // glyphs it sits beside; lucide's own default (2) reads heavier at
    // the small sizes this app uses most.
    return <Glyph size={size} color={color} strokeWidth={strokeWidth} />;
  }
  const entry = ICONS[name as keyof typeof ICONS];
  if (entry.set === 'mci') {
    return <MaterialCommunityIcons name={entry.name as MCIName} size={size} color={color} />;
  }
  return <Ionicons name={entry.name as IonName} size={size} color={color} />;
}
