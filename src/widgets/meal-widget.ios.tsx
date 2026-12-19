import { Capsule, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

/**
 * "Prossimo pasto": the diet's next meal at that hour (at 11:00, lunch), with its kcal and macros, "Traccia" (logs it
 * as planned) and "Vedi ricetta". Same data as the other FitLab widgets (widget-sync.tsx).
 */
const MealWidget = (props: CalorieWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const C = {
    bg: dark ? '#222328' : '#FFFFFF',
    text: dark ? '#FFFFFF' : '#0B0B0D',
    secondary: dark ? '#A6A7AD' : '#89898A',
    chip: dark ? '#2D2E34' : '#F1F1F3',
    green: '#22B35E',
    accent: '#FF7A00',
  };
  const MACRO_COLORS: Record<string, string> = { P: '#FF7A00', C: '#22B35E', G: '#F6B21B' };
  const family = env.widgetFamily ?? 'systemSmall';
  const m = props.meal;

  if (props.state === 'off') {
    if (family === 'accessoryInline') return <Text>FITLAB · attiva il widget</Text>;
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///settings'), containerBackground(family.startsWith('accessory') ? 'clear' : C.bg, 'widget')]}>
        <Image systemName="fork.knife" size={20} color={C.green} />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(family.startsWith('accessory') ? C.text : C.secondary), multilineTextAlignment('center')]}>
          Attiva in FITLAB › Impostazioni
        </Text>
      </VStack>
    );
  }

  if (!m) {
    if (family === 'accessoryInline') return <Text>FITLAB · nessuna dieta</Text>;
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///plans'), containerBackground(family.startsWith('accessory') ? 'clear' : C.bg, 'widget')]}>
        <Image systemName="fork.knife" size={20} color={C.green} />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(family.startsWith('accessory') ? C.text : C.secondary), multilineTextAlignment('center')]}>
          Crea il piano alimentare in FITLAB
        </Text>
      </VStack>
    );
  }

  const when = m.when === 'domani' ? `Domani · ${m.time}` : m.time;
  const logUrl = `fitlab:///nutrition?log=${m.slot}`;
  const recipeUrl = `fitlab:///nutrition?recipe=${m.slot}`;

  if (family === 'accessoryInline') return <Text>{`${m.label} ${m.time} · ${m.kcal} kcal`}</Text>;
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[widgetURL(recipeUrl), containerBackground('clear', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName="fork.knife" size={11} />
          <Text modifiers={[font({ size: 12, weight: 'semibold' })]}>{`${m.label} · ${when}`}</Text>
        </HStack>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{m.name}</Text>
        <Text modifiers={[font({ size: 12 }), monospacedDigit(), lineLimit(1)]}>{`${m.kcal} kcal · P${m.protein} C${m.carbs} G${m.fats}`}</Text>
      </VStack>
    );
  }

  const header = (
    <HStack spacing={5}>
      <Image systemName="fork.knife" size={11} color={C.green} />
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(C.text)]}>{m.label}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 11 }), monospacedDigit(), foregroundStyle(C.secondary)]}>{when}</Text>
    </HStack>
  );

  const kcalLine = (
    <HStack spacing={3} alignment="firstTextBaseline">
      <Text modifiers={[font({ size: 20, weight: 'bold' }), monospacedDigit(), foregroundStyle(C.text)]}>{String(m.kcal)}</Text>
      <Text modifiers={[font({ size: 11 }), foregroundStyle(C.secondary)]}>kcal</Text>
    </HStack>
  );

  const macros = (
    <HStack spacing={8}>
      {[
        ['P', m.protein],
        ['C', m.carbs],
        ['G', m.fats],
      ].map(([k, v]) => (
        <HStack key={String(k)} spacing={3}>
          <Capsule modifiers={[foregroundStyle(MACRO_COLORS[String(k)]), frame({ width: 6, height: 6 })]} />
          <Text modifiers={[font({ size: 11, weight: 'medium' }), monospacedDigit(), foregroundStyle(C.text)]}>{`${k} ${v}g`}</Text>
        </HStack>
      ))}
    </HStack>
  );

  const pill = (label: string, symbol: 'plus' | 'book', width: number, filled: boolean) => (
    <ZStack modifiers={[frame({ width, height: 30 })]}>
      <Capsule modifiers={[foregroundStyle(filled ? C.green : C.chip), frame({ width, height: 30 })]} />
      <HStack spacing={5}>
        <Image systemName={symbol} size={11} color={filled ? '#FFFFFF' : C.text} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(filled ? '#FFFFFF' : C.text)]}>{label}</Text>
      </HStack>
    </ZStack>
  );

  // Small: one tap target. Not logged yet: it logs the meal; otherwise it opens the recipe.
  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={5} modifiers={[widgetURL(m.tracked || m.when === 'domani' ? recipeUrl : logUrl), containerBackground(C.bg, 'widget')]}>
        {header}
        <Spacer />
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(C.text), lineLimit(2), minimumScaleFactor(0.75)]}>{m.name}</Text>
        {kcalLine}
        {m.tracked || m.when === 'domani' ? null : pill('Traccia', 'plus', 120, true)}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={6} modifiers={[widgetURL(recipeUrl), containerBackground(C.bg, 'widget')]}>
      {header}
      <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(C.text), lineLimit(2), minimumScaleFactor(0.75)]}>{m.name}</Text>
      <HStack alignment="bottom">
        <VStack alignment="leading" spacing={3}>
          {kcalLine}
          {macros}
        </VStack>
        <Spacer />
        <HStack spacing={6}>
          {m.hasRecipe ? <Link destination={recipeUrl}>{pill('Ricetta', 'book', 88, false)}</Link> : null}
          {m.tracked || m.when === 'domani' ? null : <Link destination={logUrl}>{pill('Traccia', 'plus', 92, true)}</Link>}
        </HStack>
      </HStack>
    </VStack>
  );
};

/** The name must match the widget's `name` in app.json (expo-widgets plugin). */
export default createWidget<CalorieWidgetProps>('FitlabMealWidget', MealWidget);
