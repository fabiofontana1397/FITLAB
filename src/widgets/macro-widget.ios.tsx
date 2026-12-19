import { Capsule, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

/**
 * "Calorie e macro": the kcal eaten against the day's target on a ring, and the three macros against theirs. Same
 * data as the other FitLab widgets (widget-sync.tsx); runs in the isolated widget runtime.
 */
const MacroWidget = (props: CalorieWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const C = {
    bg: dark ? '#222328' : '#FFFFFF',
    text: dark ? '#FFFFFF' : '#0B0B0D',
    secondary: dark ? '#A6A7AD' : '#89898A',
    track: dark ? '#2D2E34' : '#F1F1F3',
    eat: dark ? '#5BEA91' : '#14904F',
    warn: '#FF7A00',
  };
  const MACRO_COLORS: Record<string, string> = { P: '#FF7A00', C: '#22B35E', G: '#F6B21B' };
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
  const frac = (eaten: number, target: number) => (target > 0 ? Math.min(1, Math.max(0, eaten / target)) : 0);

  if (props.state === 'off' || !props.kcal) {
    if (family === 'accessoryInline') return <Text>FITLAB · attiva il widget</Text>;
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///settings'), containerBackground(family.startsWith('accessory') ? 'clear' : C.bg, 'widget')]}>
        <Image systemName="chart.pie" size={20} color={C.warn} />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(family.startsWith('accessory') ? C.text : C.secondary), multilineTextAlignment('center')]}>
          Attiva in FITLAB › Impostazioni
        </Text>
      </VStack>
    );
  }

  const k = props.kcal;
  const ringFrac = frac(k.eaten, k.target);

  if (family === 'accessoryInline') {
    return <Text>{`${fmt(k.eaten)} kcal · ${props.macros.map((m) => `${m.short}${fmt(m.eaten)}`).join(' ')}`}</Text>;
  }
  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={ringFrac}
        modifiers={[gaugeStyle('circularCapacity'), widgetURL('fitlab:///nutrition'), containerBackground('clear', 'widget')]}
        currentValueLabel={<Text modifiers={[font({ size: 12, weight: 'semibold' }), monospacedDigit(), minimumScaleFactor(0.5)]}>{fmt(k.eaten)}</Text>}>
        <Text>kcal</Text>
      </Gauge>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={3} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.7)]}>{`${fmt(k.eaten)} / ${fmt(k.target)} kcal`}</Text>
        {props.macros.map((m) => (
          <HStack key={m.short} spacing={4}>
            <Text modifiers={[font({ size: 11, weight: 'semibold' }), frame({ width: 12 })]}>{m.short}</Text>
            <Gauge value={frac(m.eaten, m.target)} modifiers={[gaugeStyle('linearCapacity')]}>
              <Text>{m.short}</Text>
            </Gauge>
          </HStack>
        ))}
      </VStack>
    );
  }

  const ring = (size: number, value: number) => (
    <Gauge
      value={ringFrac}
      modifiers={[gaugeStyle('circularCapacity'), tint(C.eat), frame({ width: size, height: size })]}
      currentValueLabel={
        <VStack spacing={0}>
          <Text modifiers={[font({ size: value, weight: 'semibold' }), monospacedDigit(), foregroundStyle(C.text), lineLimit(1), minimumScaleFactor(0.5)]}>{fmt(k.eaten)}</Text>
          <Text modifiers={[font({ size: 9 }), foregroundStyle(C.secondary), lineLimit(1), minimumScaleFactor(0.6)]}>{`/ ${fmt(k.target)}`}</Text>
        </VStack>
      }>
      <Text>kcal</Text>
    </Gauge>
  );

  const bar = (m: { short: string; eaten: number; target: number }, width: number, height: number) => (
    <ZStack alignment="leading" modifiers={[frame({ width, height })]}>
      <Capsule modifiers={[foregroundStyle(C.track), frame({ width, height })]} />
      <Capsule modifiers={[foregroundStyle(MACRO_COLORS[m.short] ?? C.secondary), frame({ width: Math.max(height, width * frac(m.eaten, m.target)), height })]} />
    </ZStack>
  );

  if (family === 'systemSmall') {
    return (
      <VStack spacing={8} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground(C.bg, 'widget')]}>
        {ring(84, 18)}
        <HStack spacing={8}>
          {props.macros.map((m) => (
            <VStack key={m.short} spacing={3} alignment="leading">
              {bar(m, 34, 4)}
              <Text modifiers={[font({ size: 10, weight: 'medium' }), monospacedDigit(), foregroundStyle(C.text), lineLimit(1), minimumScaleFactor(0.7)]}>
                {m.short} {fmt(m.eaten)}
              </Text>
            </VStack>
          ))}
        </HStack>
      </VStack>
    );
  }

  return (
    <HStack spacing={16} modifiers={[widgetURL('fitlab:///nutrition'), containerBackground(C.bg, 'widget')]}>
      {ring(104, 21)}
      <VStack alignment="leading" spacing={9}>
        {props.macros.map((m) => (
          <VStack key={m.short} alignment="leading" spacing={4}>
            <HStack>
              <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(C.text)]}>{m.label}</Text>
              <Spacer />
              <Text modifiers={[font({ size: 11 }), monospacedDigit(), foregroundStyle(C.secondary)]}>
                {fmt(m.eaten)}/{fmt(m.target)} g
              </Text>
            </HStack>
            {bar(m, 140, 5)}
          </VStack>
        ))}
      </VStack>
    </HStack>
  );
};

/** The name must match the widget's `name` in app.json (expo-widgets plugin). */
export default createWidget<CalorieWidgetProps>('FitlabMacroWidget', MacroWidget);
