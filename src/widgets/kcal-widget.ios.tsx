import { Capsule, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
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
 * "Assunte e bruciate": the day's kcal eaten (green, against the plan's target) and burned (orange), with the balance.
 * Same data as the other FitLab widgets (widget-sync.tsx); runs in the isolated widget runtime, so every constant
 * lives inside the function.
 */
const KcalWidget = (props: CalorieWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const C = {
    bg: dark ? '#222328' : '#FFFFFF',
    text: dark ? '#FFFFFF' : '#0B0B0D',
    secondary: dark ? '#A6A7AD' : '#89898A',
    track: dark ? '#2D2E34' : '#F1F1F3',
    eat: dark ? '#5BEA91' : '#14904F',
    burn: '#FF7A00',
  };
  const family = env.widgetFamily ?? 'systemSmall';
  const fmt = (n: number) => {
    const s = String(Math.round(Math.max(0, n)));
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += '.';
      out += s[i];
    }
    return out;
  };

  if (props.state === 'off' || !props.kcal) {
    if (family === 'accessoryInline') return <Text>FITLAB · attiva il widget</Text>;
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///settings'), containerBackground(family.startsWith('accessory') ? 'clear' : C.bg, 'widget')]}>
        <Image systemName="flame" size={20} color={C.burn} />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(family.startsWith('accessory') ? C.text : C.secondary), multilineTextAlignment('center')]}>
          Attiva in FITLAB › Impostazioni
        </Text>
      </VStack>
    );
  }

  const k = props.kcal;
  const eatFrac = k.target > 0 ? Math.min(1, k.eaten / k.target) : 0;

  if (family === 'accessoryInline') return <Text>{`↓ ${fmt(k.eaten)} · ↑ ${fmt(k.burned)} kcal`}</Text>;
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 12, weight: 'semibold' })]}>Oggi</Text>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.7)]}>{`Assunte ${fmt(k.eaten)}`}</Text>
        <Text modifiers={[font({ size: 14 }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.7)]}>{`Bruciate ${fmt(k.burned)}`}</Text>
      </VStack>
    );
  }

  const header = (
    <HStack>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(C.text)]}>Oggi</Text>
      <Spacer />
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), monospacedDigit(), foregroundStyle(C.secondary)]}>{`${props.value} kcal`}</Text>
    </HStack>
  );

  const column = (label: string, value: number, color: string, sub: string, barFrac: number | null, width: number) => (
    <VStack alignment="leading" spacing={3}>
      <Text modifiers={[font({ size: 11, weight: 'medium' }), foregroundStyle(C.secondary)]}>{label}</Text>
      <Text modifiers={[font({ size: 26, weight: 'semibold' }), monospacedDigit(), foregroundStyle(color), lineLimit(1), minimumScaleFactor(0.6)]}>
        {fmt(value)}
      </Text>
      {barFrac !== null ? (
        <ZStack alignment="leading" modifiers={[frame({ width, height: 5 })]}>
          <Capsule modifiers={[foregroundStyle(C.track), frame({ width, height: 5 })]} />
          <Capsule modifiers={[foregroundStyle(color), frame({ width: Math.max(5, width * barFrac), height: 5 })]} />
        </ZStack>
      ) : null}
      <Text modifiers={[font({ size: 10 }), foregroundStyle(C.secondary), lineLimit(1), minimumScaleFactor(0.7)]}>{sub}</Text>
    </VStack>
  );

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={8} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground(C.bg, 'widget')]}>
        {header}
        <Spacer />
        {column('Assunte', k.eaten, C.eat, `su ${fmt(k.target)} kcal`, eatFrac, 120)}
        <HStack spacing={4}>
          <Image systemName="flame.fill" size={11} color={C.burn} />
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), monospacedDigit(), foregroundStyle(C.text)]}>{fmt(k.burned)}</Text>
          <Text modifiers={[font({ size: 11 }), foregroundStyle(C.secondary)]}>bruciate</Text>
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={10} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground(C.bg, 'widget')]}>
      {header}
      <Spacer />
      <HStack spacing={18} alignment="top">
        {column('Assunte', k.eaten, C.eat, `obiettivo ${fmt(k.target)} kcal`, eatFrac, 130)}
        {column('Bruciate', k.burned, C.burn, 'movimento e metabolismo', null, 130)}
      </HStack>
    </VStack>
  );
};

/** The name must match the widget's `name` in app.json (expo-widgets plugin). */
export default createWidget<CalorieWidgetProps>('FitlabKcalWidget', KcalWidget);
