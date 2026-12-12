import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { HorizontalScrollDefaults } from '@/constants/scroll';
import { BodySilhouette, type MeasurementZone } from '@/components/body/body-silhouette';
import { MeasurementInfoModal } from '@/components/body/measurement-info-modal';
import { PhotoDetailModal } from '@/components/body/photo-detail-modal';
import { PosePickerSheet } from '@/components/body/pose-picker-sheet';
import { QuickMeasurementSheet } from '@/components/body/quick-measurement-sheet';
import { TipsCard, type TipSection } from '@/components/body/tips-card';
import { WeightEntryModal } from '@/components/body/weight-entry-modal';
import { ScreenScroll } from '@/components/screen-scroll';
import { ThemedText } from '@/components/themed-text';
import { FlatCard } from '@/components/ui/flat-card';
import { GoalTrendChart } from '@/components/ui/goal-trend-chart';
import { Icon } from '@/components/ui/icon';
import { TabHeader } from '@/components/tab-header';
import { IconCircle, MonoLabel, OrraPanel, StatPill } from '@/components/orra/orra';
import { Orra } from '@/constants/theme';
import type { WeightPoint } from '@/components/ui/goal-trend-chart';
import { InsightCard } from '@/components/ui/insight-card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwipeToDelete } from '@/components/ui/swipe-to-delete';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useZoomWeightSeries, weightZoomGranularity, weightZoomWindow, type WeightZoom } from '@/hooks/use-weight-series';
import { generatePhotoInsight } from '@/lib/assistant/photo-insight';
import { latestSnapshot } from '@/lib/mock/body';
import { addDaysISO, daysAgoISO, formatFullDay } from '@/lib/mock/dates';
import { POSE_LABELS, useBodyStore, type BodyPhoto, type BodyPhotoPose } from '@/store/body-store';
import { useUserStore } from '@/store/user-store';
import { hapticSelection } from '@/lib/haptics';
import { appLocale } from '@/lib/i18n/locale';

const SCREEN_PADDING = Layout.screenGutter;
const CARD_RADIUS = Radius.large;

// Top to bottom, roughly following the body itself.
const MEASUREMENTS: { zone: MeasurementZone; label: string }[] = [
  { zone: 'shouldersCm', label: 'Spalle' },
  { zone: 'chestCm', label: 'Petto' },
  { zone: 'bicepsCm', label: 'Bicipite' },
  { zone: 'waistCm', label: 'Vita' },
  { zone: 'hipsCm', label: 'Fianchi' },
  { zone: 'thighCm', label: 'Coscia' },
];

const MEASURE_TIPS: TipSection[] = [
  {
    icon: 'ruler',
    title: 'Come misurarti',
    points: [
      'Metro da sarta morbido, aderente alla pelle ma senza stringere.',
      'Sempre nelle stesse condizioni: al mattino, a digiuno, prima dell’allenamento.',
      'Ogni 2–4 settimane: bastano 5 minuti. Tocca una zona per vedere dove e come misurare.',
    ],
  },
  {
    icon: 'trendDown',
    title: 'Perché prendere le misure',
    points: [
      'Se perdi grasso e metti muscolo il peso può restare fermo, mentre vita e fianchi scendono.',
      'I centimetri mostrano dove cambia il corpo e se il piano sta funzionando.',
    ],
  },
];

const PHOTO_TIPS: TipSection[] = [
  {
    icon: 'camera',
    title: 'Come scattare le foto',
    points: [
      'Un posto ben illuminato, con luce uniforme.',
      '6 foto a corpo intero: frontale, laterale destro e sinistro, posteriore rilassato, poi frontale e posteriore in flessione.',
      'Sempre alla stessa ora: idealmente al mattino, a digiuno.',
      'Ripeti l’intera sequenza una volta al mese.',
    ],
  },
];

const GRID_GAP = 10;

/** "-0,8" — Italian decimal comma, explicit sign. */
function signedKg(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  if (rounded === 0) return '0,0';
  return `${rounded < 0 ? '-' : '+'}${Math.abs(rounded).toFixed(1).replace('.', ',')}`;
}

/** Progressi, as in the Figma: weight card (change vs last week, quick add,
 * range switch, trend chart), goal card, body measurements and progress
 * photos. It replaces the old separate "Corpo" tab. */
/** Zoom of the weight chart, as in the iPhone Health app: S(ettimana), M(ese), 3 and 6 mesi, A(nno). */
const WEIGHT_ZOOMS: WeightZoom[] = ['S', 'M', '3M', '6M', 'A'];
const ZOOM_LABELS: Record<WeightZoom, string> = { S: 'Ultima settimana', M: 'Ultimo mese', '3M': 'Ultimi 3 mesi', '6M': 'Ultimi 6 mesi', A: 'Ultimo anno' };

export default function ProgressScreen() {
  const theme = useTheme();
  const currentUser = useUserStore();
  const entries = useBodyStore((s) => s.entries);
  const photos = useBodyStore((s) => s.photos);
  const addWeightEntry = useBodyStore((s) => s.addWeightEntry);
  const addMeasurement = useBodyStore((s) => s.addMeasurement);
  const removeMeasurement = useBodyStore((s) => s.removeMeasurement);
  const removePhoto = useBodyStore((s) => s.removePhoto);
  const removeEntry = useBodyStore((s) => s.removeEntry);
  const addPhoto = useBodyStore((s) => s.addPhoto);

  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [editDate, setEditDate] = useState<string | undefined>(undefined);
  const [infoZone, setInfoZone] = useState<MeasurementZone | null>(null);
  const [addMeasurementZone, setAddMeasurementZone] = useState<{ zone: MeasurementZone; label: string } | null>(null);
  const [posePickerOpen, setPosePickerOpen] = useState(false);
  const [detailPhoto, setDetailPhoto] = useState<BodyPhoto | null>(null);
  const [tab, setTab] = useState<'peso' | 'misure' | 'foto'>('peso');
  const [gridWidth, setGridWidth] = useState(0);
  const tileSize = gridWidth > 0 ? Math.floor((gridWidth - GRID_GAP * 2) / 3) : 0;
  const [zoom, setZoom] = useState<WeightZoom>('M');
  // S = days, M = days labelled by week, 3M/6M = weekly averages labelled by month, A = monthly averages: one zoom
  // window fills the card's width, older slots stay a scroll away.
  const weightSeries = useZoomWeightSeries(entries, zoom);
  const zoomCount = weightZoomWindow(zoom);

  const latest = useMemo(() => latestSnapshot(entries), [entries]);
  const startBody = entries[0] ?? latest;
  const photoInsight = generatePhotoInsight(photos, entries);

  // Change against the last weigh-in at least a week old (falls back to the
  // very first entry).
  const weekAgo = addDaysISO(daysAgoISO(0), -7);
  const lastWeekBody = [...entries].reverse().find((e) => e.date <= weekAgo) ?? startBody;
  const weekDelta = latest.weightKg - lastWeekBody.weightKg;

  const sinceStart = latest.weightKg - startBody.weightKg;
  // design-new: with no weigh-in yet the figures read "—", never 0,0 kg.
  const hasWeight = entries.some((e) => e.weightKg > 0);
  // 0 = the person gave no goal weight: nothing about a goal is shown (never an invented one).
  const hasGoal = currentUser.targetWeightKg > 0;

  // Down is "good" green only when the goal is to lose weight.
  const wantsLoss = hasGoal ? currentUser.targetWeightKg < startBody.weightKg : currentUser.goal === 'loseFat';
  const deltaColor = (delta: number) => (delta === 0 ? theme.textTertiary : (delta < 0) === wantsLoss ? theme.brandGreen : theme.danger);

  // Contextual nudge above the measurement list: never measured, overdue
  // (4+ weeks since the last tape measure) or how many zones are still empty.
  const measureStatus = useMemo(() => {
    const lastMeasured = [...entries].reverse().find((e) => MEASUREMENTS.some((m) => Number.isFinite(e[m.zone])));
    if (!lastMeasured) return 'Non hai ancora preso nessuna misura: parti da vita e fianchi, sono le più indicative. Tocca + per registrarle.';
    if (lastMeasured.date <= addDaysISO(daysAgoISO(0), -28)) {
      return `Ultime misure del ${formatFullDay(lastMeasured.date)}: è passato quasi un mese, è il momento di aggiornarle.`;
    }
    const missing = MEASUREMENTS.filter((m) => !Number.isFinite(latest[m.zone])).length;
    if (missing > 0) return missing === 1 ? 'Ti manca 1 zona da misurare per avere il quadro completo.' : `Ti mancano ${missing} zone da misurare per avere il quadro completo.`;
    return null;
  }, [entries, latest]);

  // Every photo taken on the same day grouped into its own box, most recent
  // session first.
  const photosByDay = useMemo(() => {
    const map = new Map<string, BodyPhoto[]>();
    for (const p of photos) map.set(p.date, [...(map.get(p.date) ?? []), p]);
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [photos]);

  const pickPhoto = async (pose: BodyPhotoPose) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (!result.canceled && result.assets[0]) addPhoto(result.assets[0].uri, pose);
  };

  return (
    <ScreenScroll
      reveal
      contentContainerStyle={styles.page}
      header={
        <>
          <TabHeader title={tab === 'peso' ? 'Peso andamento' : tab === 'misure' ? 'Misure corpo' : 'Foto progressi'} breadcrumb="Progressi" />
          {/* Fixed under the title, as in Allenamento and Nutrizione. */}
          <View style={styles.tabs}>
            <SegmentedControl
              variant="dark"
              options={[
                { value: 'peso', label: 'Peso' },
                { value: 'misure', label: 'Misure' },
                { value: 'foto', label: 'Foto' },
              ]}
              value={tab}
              onChange={(v) => setTab(v as 'peso' | 'misure' | 'foto')}
            />
          </View>
        </>
      }>

      {tab === 'peso' ? (
        <View style={styles.pesoStack}>
      {/* design-new (orra): three pills on top — from the start, the last week, the goal — then the weight card with
          the current weight, the range selector and the weight as capsule bars. */}
      <View style={styles.orraPills}>
        <StatPill label="Da inizio" value={hasWeight ? signedKg(sinceStart) : '—'} unit={hasWeight ? 'kg' : undefined} />
        <StatPill label="Ult. sett." value={hasWeight ? signedKg(weekDelta) : '—'} unit={hasWeight ? 'kg' : undefined} />
        <StatPill label="Obiettivo" value={hasGoal ? String(currentUser.targetWeightKg).replace('.', ',') : '—'} unit={hasGoal ? 'kg' : undefined} />
      </View>

      <View style={[styles.orraWeightCard, { backgroundColor: theme.backgroundElevated }]}>
        <View style={styles.weightTop}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.orraCaption} themeColor="textSecondary">Peso attuale</ThemedText>
            <View style={styles.bigRow}>
              <ThemedText style={styles.bigNumber}>{hasWeight ? latest.weightKg.toFixed(1).replace('.', ',') : '—'}</ThemedText>
              {hasWeight ? (
                <ThemedText style={styles.bigUnit} themeColor="textSecondary">
                  kg
                </ThemedText>
              ) : null}
            </View>
          </View>
          <Pressable
            onPress={() => {
              setEditDate(undefined);
              setWeightModalOpen(true);
            }}
            accessibilityLabel="Registra peso"
            style={[styles.addWeight, { backgroundColor: theme.accent }]}>
            <Icon name="plus" size={20} color={theme.onAccent} />
          </Pressable>
        </View>

        <View style={[styles.orraZoom, { backgroundColor: theme.backgroundSelected === '#FFFFFF' ? '#E0E0E3' : theme.backgroundSelected }]}>
          {WEIGHT_ZOOMS.map((z) => {
            const active = z === zoom;
            return (
              <Pressable
                key={z}
                onPress={() => {
                  if (active) return;
                  hapticSelection();
                  setZoom(z);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={ZOOM_LABELS[z]}
                style={[styles.orraZoomItem, active && { backgroundColor: theme.background === '#000000' ? '#3A3A3C' : '#FFFFFF' }]}>
                <MonoLabel style={{ fontSize: 9 }} color={active ? theme.text : theme.textSecondary}>{z}</MonoLabel>
              </Pressable>
            );
          })}
        </View>

        <WeightCapsules points={weightSeries.slice(-zoomCount)} />
      </View>

      <OrraPanel title="Registrazioni">
        {[...entries]
          .sort((x, y) => y.date.localeCompare(x.date))
          .slice(0, 8)
          .map((entry, i) => (
            // Swipe left to delete, as for the foods in the calorie tracking; a tap edits the weigh-in.
            <SwipeToDelete
              key={entry.date}
              onDelete={() => removeEntry(entry.date)}
              onPress={() => {
                setEditDate(entry.date);
                setWeightModalOpen(true);
              }}
              accessibilityLabel={`Peso del ${entry.date}: ${entry.weightKg.toFixed(1)} kg`}>
            <View style={[styles.orraLogRow, { backgroundColor: theme.backgroundElement }]}>
              <IconCircle icon="scale" />
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.orraLogWeight}>{entry.weightKg.toFixed(1).replace('.', ',')} kg</ThemedText>
                <ThemedText style={styles.orraLogDate} themeColor="textSecondary">
                  {new Date(entry.date).toLocaleDateString(appLocale(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')}
                </ThemedText>
              </View>
              {(() => {
                const sorted = [...entries].sort((x, y) => y.date.localeCompare(x.date));
                const prev = sorted[i + 1];
                if (!prev) return null;
                const d = entry.weightKg - prev.weightKg;
                return (
                  <ThemedText style={styles.orraLogDate} themeColor="textSecondary">
                    <ThemedText style={[styles.orraLogDate, { color: Orra.dot }]}>● </ThemedText>
                    {`${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1).replace('.', ',')}`}
                  </ThemedText>
                );
              })()}
            </View>
            </SwipeToDelete>
          ))}
        {entries.length === 0 ? (
          <ThemedText style={[styles.hint, styles.emptyHint]} themeColor="textTertiary">
            Nessuna registrazione: tocca + per aggiungere il tuo peso.
          </ThemedText>
        ) : null}
      </OrraPanel>

        </View>
      ) : null}

      {tab === 'misure' ? (
      <View style={styles.measureList}>
        {measureStatus ? (
          <ThemedText style={styles.hint} themeColor="textTertiary">
            {measureStatus}
          </ThemedText>
        ) : null}
        <View style={styles.measureGrid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
          {tileSize > 0
            ? MEASUREMENTS.map((m) => {
                // Entries logged before this zone existed carry no value for it.
                const latestValue = latest[m.zone];
                // 0 means never measured (or the only measurement was deleted).
                const hasValue = Number.isFinite(latestValue) && latestValue > 0;
                return (
                  <Pressable
                    key={m.zone}
                    onPress={() => setInfoZone(m.zone)}
                    accessibilityRole="button"
                    accessibilityLabel={`${m.label}${hasValue ? `, ${latestValue} centimetri` : ''}. Come misurare e andamento`}
                    style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
                  >
                    <FlatCard radius={22} style={[styles.measureTile, { width: tileSize, height: tileSize + 16 }]}>
                      <View style={styles.tileTop}>
                        <BodySilhouette zone={m.zone} height={56} />
                        <Pressable
                          onPress={() => setAddMeasurementZone(m)}
                          hitSlop={10}
                          accessibilityLabel={`Aggiungi misura: ${m.label}`}
                          style={[styles.tileAdd, { backgroundColor: theme.accent }]}
                        >
                          <Icon name="plus" size={18} color="#FFFFFF" />
                        </Pressable>
                      </View>
                      <View style={styles.tileBottom}>
                        <ThemedText style={styles.tileLabel} themeColor="textSecondary" numberOfLines={1}>
                          {m.label}
                        </ThemedText>
                        {hasValue ? (
                          <View style={styles.tileValueRow}>
                            <ThemedText style={styles.tileValue}>{String(latestValue).replace('.', ',')}</ThemedText>
                            <ThemedText style={styles.tileUnit} themeColor="textSecondary">
                              cm
                            </ThemedText>
                          </View>
                        ) : (
                          <ThemedText style={styles.tileValue} themeColor="textTertiary">
                            —
                          </ThemedText>
                        )}
                      </View>
                    </FlatCard>
                  </Pressable>
                );
              })
            : null}
        </View>
        <TipsCard sections={MEASURE_TIPS} />
      </View>

      ) : null}

      {tab === 'foto' ? (
        <>
      <View style={{ gap: 14 }}>
        {/* design-new: a real orange pill button, not orange text. */}
        <Pressable onPress={() => setPosePickerOpen(true)} accessibilityRole="button" style={[styles.addPhotoRow, { borderColor: 'transparent', backgroundColor: theme.accent, borderRadius: 999, minHeight: 50 }]}>
          <Icon name="camera" size={20} color="#FFFFFF" />
          <ThemedText style={[styles.addPhotoLabel, { color: '#FFFFFF' }]}>Aggiungi foto</ThemedText>
        </Pressable>

        {photosByDay.length === 0 ? (
          <ThemedText style={styles.hint} themeColor="textTertiary">
            Non hai ancora scattato foto di progresso.
          </ThemedText>
        ) : (
          photosByDay.map(([date, dayPhotos]) => (
            <FlatCard key={date} radius={CARD_RADIUS} style={styles.photoDayCard}>
              <ThemedText style={styles.measureLabel}>{formatFullDay(date)}</ThemedText>
              <ScrollView {...HorizontalScrollDefaults} contentContainerStyle={{ gap: 8 }}>
                {dayPhotos.map((photo) => (
                  <Pressable key={photo.id} onPress={() => setDetailPhoto(photo)}>
                    <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                    <ThemedText style={styles.photoThumbLabel} themeColor="textSecondary" numberOfLines={1}>
                      {POSE_LABELS[photo.pose] ?? 'Foto'}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            </FlatCard>
          ))
        )}

        {photoInsight ? (
          <InsightCard icon="sparkle" tone="positive" headline="Cosa nota il coach AI" body={photoInsight} />
        ) : photos.length === 0 ? (
          <ThemedText style={styles.hint} themeColor="textTertiary">
            Aggiungi almeno 2 foto nel tempo per ricevere un confronto automatico dei tuoi progressi.
          </ThemedText>
        ) : null}

        <TipsCard sections={PHOTO_TIPS} />
      </View>

        </>
      ) : null}

      <WeightEntryModal
        visible={weightModalOpen}
        initialWeightKg={(editDate ? entries.find((e) => e.date === editDate)?.weightKg : undefined) ?? latest.weightKg}
        date={editDate}
        markedDates={entries.map((e) => e.date)}
        initialTime={editDate ? entries.find((e) => e.date === editDate)?.time : undefined}
        onClose={() => setWeightModalOpen(false)}
        onSave={(weightKg, date, time) => {
          // Moving an edited weigh-in to another day replaces the old one instead of leaving a copy behind.
          if (editDate && date && date !== editDate) removeEntry(editDate);
          addWeightEntry(weightKg, date, time);
        }}
        onDelete={editDate ? () => removeEntry(editDate) : undefined}
      />
      <MeasurementInfoModal
        zone={infoZone}
        entries={entries}
        onClose={() => setInfoZone(null)}
        onDelete={(zone, date) => removeMeasurement(zone, date)}
        onAdd={(zone) => {
          // The add sheet opens once the popup has left the screen.
          setInfoZone(null);
          const m = MEASUREMENTS.find((x) => x.zone === zone);
          if (m) setTimeout(() => setAddMeasurementZone(m), 220);
        }}
      />
      <QuickMeasurementSheet
        visible={addMeasurementZone != null}
        label={addMeasurementZone?.label ?? ''}
        currentValueCm={addMeasurementZone && Number.isFinite(latest[addMeasurementZone.zone]) ? Number(latest[addMeasurementZone.zone]) : 0}
        onClose={() => setAddMeasurementZone(null)}
        onSave={(valueCm) => {
          if (addMeasurementZone) addMeasurement({ [addMeasurementZone.zone]: valueCm });
        }}
      />
      <PosePickerSheet
        visible={posePickerOpen}
        onClose={() => setPosePickerOpen(false)}
        onSelect={(pose) => {
          setPosePickerOpen(false);
          pickPhoto(pose);
        }}
      />
      <PhotoDetailModal
        photo={detailPhoto}
        allPhotos={photos}
        entries={entries}
        onClose={() => setDetailPhoto(null)}
        onDelete={(id) => {
          setDetailPhoto(null);
          removePhoto(id);
        }}
      />
    </ScreenScroll>
  );
}

/** design-new (orra): the weight as capsule bars — up to seven, each the average of its slice of the range; the last
 * one in ink with its value on top, the others grey. Heights run between the range's lowest and highest weight. */
function WeightCapsules({ points }: { points: WeightPoint[] }) {
  const theme = useTheme();
  const real = points.filter((p) => p.value != null) as (WeightPoint & { value: number })[];
  if (real.length === 0) {
    return (
      <ThemedText style={{ textAlign: 'center', paddingVertical: 40, fontSize: 13 }} themeColor="textTertiary">
        Nessun peso nel periodo
      </ThemedText>
    );
  }
  const n = Math.min(7, real.length);
  const size = real.length / n;
  const bars = Array.from({ length: n }, (_, i) => {
    const slice = real.slice(Math.floor(i * size), Math.max(Math.floor((i + 1) * size), Math.floor(i * size) + 1));
    return { value: slice.reduce((a, p) => a + p.value, 0) / slice.length, label: slice[slice.length - 1].xLabel };
  });
  const min = Math.min(...bars.map((b) => b.value));
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.capsRow}>
        {bars.map((b, i) => {
          const last = i === bars.length - 1;
          const h = max > min ? 0.3 + ((b.value - min) / (max - min)) * 0.7 : 0.6;
          return (
            <View key={i} style={styles.capCol}>
              <ThemedText style={[styles.capValue, { color: last ? theme.text : 'transparent' }]}>{b.value.toFixed(1).replace('.', ',')}</ThemedText>
              <View style={[styles.capTrack, { backgroundColor: theme.backgroundElement }]}>
                <View style={[styles.capFill, { height: `${Math.round(h * 100)}%`, backgroundColor: last ? theme.text : theme.background === '#000000' ? '#48484A' : '#C7C7CC' }]} />
              </View>
              <MonoLabel style={{ fontSize: 8 }} color={last ? theme.text : theme.textSecondary}>{b.label}</MonoLabel>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same rhythm as Home: 12 pt between pills, weight card and Registrazioni, so the boxes never touch.
  pesoStack: { gap: 12, paddingTop: 4 },
  orraPills: { flexDirection: 'row', gap: 8 },
  orraWeightCard: { borderRadius: 26, padding: 16, gap: 14 },
  orraCaption: { fontSize: 13, lineHeight: 17 },
  orraZoom: { flexDirection: 'row', borderRadius: 999, padding: 3, alignSelf: 'flex-start' },
  orraZoomItem: { paddingHorizontal: 12, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  capsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  capCol: { flex: 1, alignItems: 'center', gap: 6 },
  capValue: { fontSize: 10, lineHeight: 13, fontWeight: '600' },
  capTrack: { width: '100%', maxWidth: 34, height: 130, borderRadius: 999, justifyContent: 'flex-end', overflow: 'hidden' },
  capFill: { width: '100%', borderRadius: 999 },
  orraLogRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 },
  orraLogWeight: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  orraLogDate: { fontSize: 11, lineHeight: 14 },
  page: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionTitle: {
    marginBottom: 14,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  // Sized so the whole card (weight, the three figures, chart) is visible as the page opens.
  weightCard: {
    padding: 16,
    gap: 12,
  },
  weightTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  bigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  bigNumber: {
    fontSize: 56,
    lineHeight: 62,
    fontWeight: '800',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  bigUnit: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '500',
  },
  statRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statTile: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 12,
    gap: 6,
  },
  statHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    flexShrink: 1,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  statValue: {
    flexShrink: 1,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  addWeight: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  },
  tabs: {
    marginTop: -4,
    marginBottom: 10,
  },
  chartBlock: {
    marginHorizontal: -4,
    marginTop: 2,
  },
  // A slim iOS segmented strip: grey track, the chosen period on a raised white (dark: popup grey) pill.
  zoomTrack: {
    flexDirection: 'row',
    height: 30,
    borderRadius: 9,
    padding: 2,
    marginTop: 12,
    marginBottom: 6,
  },
  zoomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
  },
  zoomItemActive: {
    boxShadow: '0px 1px 3px rgba(0,0,0,0.12)',
  },
  zoomLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
  },
  logHeader: {
    marginTop: 22,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logCard: {
    overflow: 'hidden',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  logDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  logDate: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  logWeight: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  },
  goalCard: {
    marginTop: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  goalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  goalDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  goalTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  goalValue: {
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  measureList: {
    gap: 12,
  },
  measureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  measureTile: {
    padding: 12,
    justifyContent: 'space-between',
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  // Same button as Allenamento's "+": solid accent, white plus.
  tileAdd: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBottom: {
    gap: 1,
  },
  tileLabel: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  tileValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  tileValue: {
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  tileUnit: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  measureLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  addPhotoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  addPhotoLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  emptyHint: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  hint: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
  },
  photoDayCard: {
    padding: 12,
    gap: 8,
  },
  photoThumb: {
    width: 84,
    height: 112,
    borderRadius: 12,
  },
  photoThumbLabel: {
    width: 84,
    textAlign: 'center',
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
