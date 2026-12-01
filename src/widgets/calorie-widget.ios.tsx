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
  offset,
  rotationEffect,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

/**
 * FitLab's Home Screen / Lock Screen widget: the day's deficit/surplus on the same semi-ring of radial strips as
 * Home (surplus left, deficit right, the goal at the top, the strip where the day is enlarged) and the three macros
 * against the day's targets.
 *
 * Runs in the isolated widget runtime: no hooks, no app state, no module-scope values — every constant lives inside
 * the function and every figure arrives through props (see widget-sync.tsx).
 */
const CalorieWidget = (props: CalorieWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const C = {
    bg: dark ? '#222328' : '#FFFFFF',
    text: dark ? '#FFFFFF' : '#0B0B0D',
    secondary: dark ? '#A6A7AD' : '#89898A',
    track: dark ? '#2D2E34' : '#F1F1F3',
    good: dark ? '#5BEA91' : '#14904F',
    warn: '#FF7A00',
  };
  const MACRO_COLORS: Record<string, string> = { P: '#FF7A00', C: '#22B35E', G: '#F6B21B' };
  const toneColor = props.tone === 'good' ? C.good : props.tone === 'warn' ? C.warn : C.secondary;
  const family = env.widgetFamily;
  // Thousands with a dot ("1.250"). No regex: the widget's source travels as a string, where backslashes are lost.
  const fmt = (n: number) => {
    const s = String(Math.round(Math.max(0, n)));
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += '.';
      out += s[i];
    }
    return out;
  };
  const frac = (m: { eaten: number; target: number }) => (m.target > 0 ? Math.min(1, Math.max(0, m.eaten / m.target)) : 0);

  // ─── Off: switched off in Impostazioni ────────────────────────────────────
  if (props.state === 'off') {
    if (family === 'accessoryInline') return <Text>FITLAB · attiva il widget</Text>;
    if (family === 'accessoryCircular' || family === 'accessoryRectangular') {
      return (
        <VStack modifiers={[widgetURL('fitlab:///settings'), containerBackground('clear', 'widget')]}>
          <Image systemName="flame" size={18} />
          {family === 'accessoryRectangular' ? <Text modifiers={[font({ size: 12 })]}>Attiva in FITLAB</Text> : null}
        </VStack>
      );
    }
    return (
      <VStack spacing={8} modifiers={[widgetURL('fitlab:///settings'), containerBackground(C.bg, 'widget')]}>
        <Image systemName="flame" size={22} color={C.warn} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(C.text), multilineTextAlignment('center')]}>
          Widget disattivato
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundStyle(C.secondary), multilineTextAlignment('center'), lineLimit(3)]}>
          Attivalo in FITLAB › Impostazioni
        </Text>
      </VStack>
    );
  }

  // ─── Lock Screen ──────────────────────────────────────────────────────────
  if (family === 'accessoryInline') {
    return <Text>{props.state === 'ok' ? `${props.value} kcal · ${props.badge}` : 'FITLAB · nessun pasto'}</Text>;
  }
  if (family === 'accessoryCircular') {
    // Where the day sits between the two ends of the ring: 0 = surplus end, 1 = deficit end, 0.5 = on the goal.
    const n = props.stripsLight.length;
    const pos = props.marker >= 0 && n > 1 ? props.marker / (n - 1) : 0.5;
    return (
      <Gauge
        value={pos}
        modifiers={[gaugeStyle('circular'), widgetURL('fitlab:///'), containerBackground('clear', 'widget')]}
        currentValueLabel={<Text modifiers={[font({ size: 12, weight: 'semibold' }), monospacedDigit(), minimumScaleFactor(0.6)]}>{props.value}</Text>}
        minimumValueLabel={<Text>S</Text>}
        maximumValueLabel={<Text>D</Text>}>
        <Text>kcal</Text>
      </Gauge>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[widgetURL('fitlab:///'), containerBackground('clear', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName="flame.fill" size={12} />
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), monospacedDigit()]}>{props.state === 'ok' ? `${props.value} kcal` : 'Nessun pasto'}</Text>
        </HStack>
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.7)]}>{props.state === 'ok' ? props.badge : `Obiettivo ${props.goal}`}</Text>
        <Text modifiers={[font({ size: 12 }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.7)]}>
          {props.macros.map((m) => `${m.short} ${fmt(m.eaten)}`).join(' · ')} g
        </Text>
      </VStack>
    );
  }

  // ─── Home Screen: the semi-ring ───────────────────────────────────────────
  const medium = family === 'systemMedium' || family === 'systemLarge';
  const strips = dark ? props.stripsDark : props.stripsLight;
  const count = strips.length;
  const mid = (count - 1) / 2;
  const R = medium ? 50 : 46;
  const LEN = medium ? 12 : 11;
  const SW = medium ? 5 : 4.5;
  const ringW = 2 * R + LEN + 8;
  const ringH = R + LEN / 2 + 8;

  const ring = (
    <ZStack modifiers={[frame({ width: ringW, height: ringH })]}>
      <ZStack modifiers={[offset({ y: R / 2 + 2 })]}>
        {strips.map((color, i) => {
          const deg = ((i - mid) / mid) * 90;
          const on = i === props.marker;
          // The strip where the day is swells, more inwards than outwards (as on Home).
          const len = on ? LEN + 7 : LEN;
          const sw = on ? SW + 2 : SW;
          const r = on ? R - 1.5 : R;
          return (
            <Capsule
              key={i}
              modifiers={[foregroundStyle(color), frame({ width: sw, height: len }), offset({ y: -r }), rotationEffect(deg)]}
            />
          );
        })}
      </ZStack>
      {/* The goal's tip over the centre strip. */}
      <Image systemName="arrowtriangle.down.fill" size={6} color={C.good} modifiers={[offset({ y: -ringH / 2 + 1 })]} />
    </ZStack>
  );

  const centre = (
    <VStack spacing={0} modifiers={[offset({ y: medium ? 6 : 5 })]}>
      <Text modifiers={[font({ size: medium ? 24 : 21, weight: 'semibold' }), monospacedDigit(), foregroundStyle(C.text), lineLimit(1), minimumScaleFactor(0.6)]}>
        {props.value}
      </Text>
      <Text modifiers={[font({ size: 9 }), foregroundStyle(C.secondary)]}>kcal di bilancio</Text>
    </VStack>
  );

  const gauge = (
    <VStack spacing={4}>
      <ZStack alignment="bottom">
        {ring}
        {centre}
      </ZStack>
      <HStack spacing={4}>
        <Capsule modifiers={[foregroundStyle(toneColor), frame({ width: 5, height: 5 })]} />
        <Text modifiers={[font({ size: 10, weight: 'semibold' }), foregroundStyle(toneColor), lineLimit(1), minimumScaleFactor(0.7)]}>{props.badge}</Text>
      </HStack>
    </VStack>
  );

  const bar = (m: { short: string; eaten: number; target: number }, width: number, height: number) => (
    <ZStack alignment="leading" modifiers={[frame({ width, height })]}>
      <Capsule modifiers={[foregroundStyle(C.track), frame({ width, height })]} />
      <Capsule modifiers={[foregroundStyle(MACRO_COLORS[m.short] ?? C.secondary), frame({ width: Math.max(height, width * frac(m)), height })]} />
    </ZStack>
  );

  // Small: the ring, then the three macros side by side under it.
  if (!medium) {
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///'), containerBackground(C.bg, 'widget')]}>
        {gauge}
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

  // Medium: the ring on the left, the macros with their targets on the right.
  return (
    <HStack spacing={14} modifiers={[widgetURL('fitlab:///'), containerBackground(C.bg, 'widget')]}>
      {gauge}
      <VStack alignment="leading" spacing={9}>
        <HStack>
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(C.secondary)]}>Obiettivo</Text>
          <Spacer />
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), monospacedDigit(), foregroundStyle(C.good)]}>{props.goal}</Text>
        </HStack>
        {props.macros.map((m) => (
          <VStack key={m.short} alignment="leading" spacing={4}>
            <HStack>
              <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(C.text)]}>{m.label}</Text>
              <Spacer />
              <Text modifiers={[font({ size: 11 }), monospacedDigit(), foregroundStyle(C.secondary)]}>
                {fmt(m.eaten)}/{fmt(m.target)} g
              </Text>
            </HStack>
            {bar(m, 132, 5)}
          </VStack>
        ))}
      </VStack>
    </HStack>
  );
};

/** The name must match the widget's `name` in app.json (expo-widgets plugin). */
export default createWidget<CalorieWidgetProps>('FitlabCalorieWidget', CalorieWidget);
