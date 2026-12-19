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
 * "Allenamento di oggi": the day's session from the training plan, with "Avvia" (it opens the session in the app), or
 * the rest day and the next session. Same data as the other FitLab widgets (widget-sync.tsx).
 */
const WorkoutWidget = (props: CalorieWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const C = {
    bg: dark ? '#222328' : '#FFFFFF',
    text: dark ? '#FFFFFF' : '#0B0B0D',
    secondary: dark ? '#A6A7AD' : '#89898A',
    chip: dark ? '#2D2E34' : '#F1F1F3',
    accent: '#FF7A00',
    good: dark ? '#5BEA91' : '#14904F',
  };
  const family = env.widgetFamily ?? 'systemSmall';
  const x = props.workout;

  if (props.state === 'off' || !x) {
    if (family === 'accessoryInline') return <Text>FITLAB · attiva il widget</Text>;
    return (
      <VStack spacing={6} modifiers={[widgetURL('fitlab:///settings'), containerBackground(family.startsWith('accessory') ? 'clear' : C.bg, 'widget')]}>
        <Image systemName="dumbbell.fill" size={20} color={C.accent} />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(family.startsWith('accessory') ? C.text : C.secondary), multilineTextAlignment('center')]}>
          Attiva in FITLAB › Impostazioni
        </Text>
      </VStack>
    );
  }

  const canStart = x.kind === 'workout' && !x.done;
  const startUrl = `fitlab:///training?start=${x.date}`;
  const url = canStart ? startUrl : x.kind === 'none' ? 'fitlab:///plans' : 'fitlab:///training';

  if (family === 'accessoryInline') return <Text>{x.done ? `${x.title} · fatto` : `${x.title}${x.detail ? ` · ${x.detail}` : ''}`}</Text>;
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[widgetURL(url), containerBackground('clear', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName={x.done ? 'checkmark.circle.fill' : 'dumbbell.fill'} size={12} />
          <Text modifiers={[font({ size: 12, weight: 'semibold' })]}>{x.kind === 'rest' ? 'Riposo' : 'Allenamento'}</Text>
        </HStack>
        <Text modifiers={[font({ size: 15, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{x.title}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.7)]}>{x.detail}</Text>
      </VStack>
    );
  }

  const header = (
    <HStack spacing={5}>
      <Image systemName="dumbbell.fill" size={11} color={C.accent} />
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(C.text)]}>Allenamento</Text>
      <Spacer />
      {x.done ? <Image systemName="checkmark.circle.fill" size={14} color={C.good} /> : null}
    </HStack>
  );

  const pill = (label: string, symbol: 'play.fill' | 'plus', width: number) => (
    <ZStack modifiers={[frame({ width, height: 30 })]}>
      <Capsule modifiers={[foregroundStyle(C.accent), frame({ width, height: 30 })]} />
      <HStack spacing={5}>
        <Image systemName={symbol} size={11} color="#FFFFFF" />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle('#FFFFFF')]}>{label}</Text>
      </HStack>
    </ZStack>
  );

  const action = canStart ? pill('Avvia', 'play.fill', 120) : x.kind === 'none' ? pill('Crea il piano', 'plus', 130) : null;

  const titleBlock = (size: number) => (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 11 }), foregroundStyle(C.secondary)]}>Oggi</Text>
      <Text modifiers={[font({ size, weight: 'bold' }), foregroundStyle(C.text), lineLimit(2), minimumScaleFactor(0.7)]}>{x.title}</Text>
      {x.detail ? <Text modifiers={[font({ size: 11 }), foregroundStyle(C.secondary), lineLimit(1), minimumScaleFactor(0.7)]}>{x.detail}</Text> : null}
    </VStack>
  );

  // Small: one tap target, so the whole widget does what the button says.
  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[widgetURL(url), containerBackground(C.bg, 'widget')]}>
        {header}
        <Spacer />
        {titleBlock(17)}
        {action ?? (x.done ? <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(C.good)]}>Completato</Text> : null)}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={6} modifiers={[widgetURL('fitlab:///training'), containerBackground(C.bg, 'widget')]}>
      {header}
      <HStack alignment="top" spacing={12}>
        <VStack alignment="leading" spacing={6}>
          {titleBlock(18)}
          {x.exercises.length > 0 ? (
            <VStack alignment="leading" spacing={2}>
              {x.exercises.map((e) => (
                <HStack key={e.name} spacing={6}>
                  <Text modifiers={[font({ size: 11 }), foregroundStyle(C.text), lineLimit(1), minimumScaleFactor(0.7)]}>{e.name}</Text>
                  <Spacer />
                  <Text modifiers={[font({ size: 11 }), monospacedDigit(), foregroundStyle(C.secondary)]}>{e.sets}</Text>
                </HStack>
              ))}
              {x.more > 0 ? <Text modifiers={[font({ size: 10 }), foregroundStyle(C.secondary)]}>{`+ altri ${x.more}`}</Text> : null}
            </VStack>
          ) : null}
        </VStack>
        <Spacer />
        {action ? (
          <VStack>
            <Spacer />
            <Link destination={url}>{action}</Link>
          </VStack>
        ) : null}
      </HStack>
    </VStack>
  );
};

/** The name must match the widget's `name` in app.json (expo-widgets plugin). */
export default createWidget<CalorieWidgetProps>('FitlabWorkoutWidget', WorkoutWidget);
