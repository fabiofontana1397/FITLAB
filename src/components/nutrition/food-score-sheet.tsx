import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { GlassPopup } from "@/components/glass/glass-popup";
import { MonoLabel } from "@/components/orra/orra";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import type { AdditiveRisk } from "@/lib/nutrition/additives";
import type {
  FoodScore,
  FoodScoreLevel,
  Tone,
} from "@/lib/nutrition/food-score";

/** The colour of a score level, as Yuka's: dark green, green, yellow, red (no orange: in FitLab orange is for buttons). */
export function useScoreColor(level: FoodScoreLevel): string {
  const theme = useTheme();
  return level === "eccellente"
    ? theme.success
    : level === "buono"
      ? theme.brandGreen
      : level === "mediocre"
        ? theme.brandYellow
        : theme.danger;
}

function useToneColor() {
  const theme = useTheme();
  return (tone: Tone | AdditiveRisk) =>
    tone === "good" || tone === "none"
      ? theme.success
      : tone === "ok" || tone === "limited"
        ? theme.brandYellow
        : theme.danger;
}

const RISK_LABEL: Record<AdditiveRisk, string> = {
  none: "Nessun rischio",
  limited: "Rischio limitato",
  moderate: "Rischio moderato",
  high: "Rischio alto",
};

/**
 * Why a food has its FitLab score: the three parts (nutrition 60, additives 30, organic 10), any cap that held it
 * down, the weak and strong points per 100 g, and the additives with their risk. Opened from the score on the
 * food's detail.
 */
export function FoodScoreSheet({
  score,
  visible,
  onClose,
}: {
  score: FoodScore;
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const toneColor = useToneColor();
  const color = useScoreColor(score.level);
  const { height } = useWindowDimensions();
  const d = score.detail;

  const parts = [
    {
      label: `Qualità nutrizionale · Nutri-Score ${score.grade.toUpperCase()}`,
      value: d.nutrition,
      max: 60,
    },
    { label: "Additivi", value: d.additives, max: 30 },
    { label: "Biologico", value: d.organic, max: 10 },
  ];

  return (
    <GlassPopup visible={visible} onClose={onClose} style={styles.popup}>
      <ScrollView
        style={{ maxHeight: height * 0.72 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.head}>
          <MonoLabel>Score FitLab</MonoLabel>
          <View style={styles.headRow}>
            <ThemedText style={[styles.headValue, { color }]}>
              {score.value}
            </ThemedText>
            <ThemedText style={styles.headMax} themeColor="textTertiary">
              /100
            </ThemedText>
            <ThemedText style={styles.headLabel}>{score.label}</ThemedText>
          </View>
        </View>

        {/* The three parts, each as a thin bar filled to its share. */}
        <View style={styles.section}>
          {parts.map((p) => (
            <View key={p.label} style={styles.part}>
              <View style={styles.partTop}>
                <ThemedText style={styles.partLabel} numberOfLines={1}>
                  {p.label}
                </ThemedText>
                <ThemedText style={styles.partValue}>
                  {p.value}/{p.max}
                </ThemedText>
              </View>
              <View
                style={[
                  styles.track,
                  { backgroundColor: theme.backgroundElement },
                ]}
              >
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${(p.value / p.max) * 100}%`,
                      backgroundColor: theme.text,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
          {d.cap ? (
            <ThemedText style={styles.note} themeColor="textSecondary">
              {d.cap}
            </ThemedText>
          ) : null}
        </View>

        {d.defects.length ? (
          <FactList title="Difetti" facts={d.defects} toneColor={toneColor} />
        ) : null}
        {d.qualities.length ? (
          <FactList title="Qualità" facts={d.qualities} toneColor={toneColor} />
        ) : null}

        <View style={styles.section}>
          <MonoLabel>Additivi</MonoLabel>
          {d.additiveList === null ? (
            <ThemedText style={styles.rowLabel} themeColor="textSecondary">
              Ingredienti non disponibili
            </ThemedText>
          ) : d.additiveList.length === 0 ? (
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: theme.success }]} />
              <ThemedText style={styles.rowLabel}>Nessun additivo</ThemedText>
            </View>
          ) : (
            d.additiveList.map((a) => (
              <View key={a.label} style={styles.row}>
                <View
                  style={[styles.dot, { backgroundColor: toneColor(a.risk) }]}
                />
                <ThemedText
                  style={[styles.rowLabel, styles.flex]}
                  numberOfLines={1}
                >
                  {a.label}
                </ThemedText>
                <ThemedText style={styles.rowValue} themeColor="textSecondary">
                  {RISK_LABEL[a.risk]}
                </ThemedText>
              </View>
            ))
          )}
        </View>

        <ThemedText style={styles.note} themeColor="textTertiary">
          {d.fromOpenFoodFacts
            ? "Valori per 100 g. Nutri-Score e additivi da Open Food Facts."
            : d.estimated
              ? "Valori per 100 g. Zuccheri, grassi saturi e sale stimati dal tipo di alimento."
              : "Valori per 100 g."}
        </ThemedText>
      </ScrollView>
    </GlassPopup>
  );
}

function FactList({
  title,
  facts,
  toneColor,
}: {
  title: string;
  facts: FoodScore["detail"]["defects"];
  toneColor: (t: Tone) => string;
}) {
  return (
    <View style={styles.section}>
      <MonoLabel>{title}</MonoLabel>
      {facts.map((f) => (
        <View key={f.label} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: toneColor(f.tone) }]} />
          <ThemedText style={[styles.rowLabel, styles.flex]}>
            {f.label}
          </ThemedText>
          <ThemedText style={styles.rowValue}>{f.value}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  popup: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12 },
  content: { gap: 20, paddingBottom: 12 },
  flex: { flex: 1, minWidth: 0 },
  head: { gap: 4 },
  headRow: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  headValue: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  headMax: { fontSize: 18, lineHeight: 24, fontWeight: "600" },
  headLabel: { fontSize: 20, lineHeight: 26, fontWeight: "700", marginLeft: 8 },
  section: { gap: 10 },
  part: { gap: 6 },
  partTop: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  partLabel: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  partValue: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowLabel: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  rowValue: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  note: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
});
