import { usePanelColor } from '@/hooks/use-panel-color';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { GlassPopup } from '@/components/glass/glass-popup';
import { FlatCard } from '@/components/ui/flat-card';
import { EditAnswersSheet } from '@/components/profile/edit-answers-sheet';
import { MODE_LABEL, OutcomeBanner, QuestionnaireSheet } from '@/components/profile/questionnaire-sheet';
import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { PageScreen } from '@/components/ui/page-screen';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { Orra } from '@/constants/theme';
import { useAnswersEditor, type SaveOutcome } from '@/hooks/use-answers-editor';
import { useTheme } from '@/hooks/use-theme';
import { latestSnapshot, seriesOf } from '@/lib/mock/body';
import { MonoLabel, ThinBar } from '@/components/orra/orra';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { sportIcon, sportMeta } from '@/lib/mock';
import { answerText, findGroup, groupsForMode, type ProfileGroup } from '@/lib/questionnaire/profile-sections';
import type { OnboardingMode } from '@/lib/questionnaire/schema';
import { useAppStore } from '@/store/app-store';
import { useBodyStore } from '@/store/body-store';
import { useOnboardingStore, type AnswerValue } from '@/store/onboarding-store';
import { usePlanStore } from '@/store/plan-store';
import { useUserStore } from '@/store/user-store';
import { appLocale } from '@/lib/i18n/locale';

const GOAL_LABEL: Record<string, string> = {
  loseFat: 'Perdere grasso',
  gainMuscle: 'Aumentare massa muscolare',
  maintainImprove: 'Mantenimento e forma fisica',
  gainStrength: 'Aumentare forza',
  improveEndurance: 'Migliorare resistenza',
  generalHealth: 'Salute generale',
};

const AVATAR_SIZE = 72;

export default function ProfileScreen() {
  const panel = usePanelColor();
  const theme = useTheme();
  const currentUser = useUserStore();
  const setAvatarUri = useUserStore((s) => s.setAvatarUri);
  const answers = useOnboardingStore((s) => s.answers);
  const bodyEntries = useBodyStore((s) => s.entries);
  const isGenerating = usePlanStore((s) => s.isGenerating);
  const startQuestionnaireRedo = useAppStore((s) => s.startQuestionnaireRedo);
  const saveAnswers = useAnswersEditor();

  const [editing, setEditing] = useState<ProfileGroup | null>(null);
  const [questionnaireOpen, setQuestionnaireOpen] = useState(false);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);
  const [saving, setSaving] = useState(false);

  // The save feedback stays until the plans are rebuilt, then fades after a few seconds.
  useEffect(() => {
    if (!outcome || isGenerating) return;
    const t = setTimeout(() => setOutcome(null), 6000);
    return () => clearTimeout(t);
  }, [outcome, isGenerating]);

  const mode: OnboardingMode = (answers.mode as OnboardingMode | undefined) ?? 'both';
  const groups = groupsForMode(mode);
  const latestWeight = latestSnapshot(bodyEntries).weightKg;
  const weightKg = latestWeight > 0 ? latestWeight : Number(answers.currentWeightKg) || 0;
  const toGoal = currentUser.targetWeightKg > 0 && weightKg > 0 ? Math.round((currentUser.targetWeightKg - weightKg) * 10) / 10 : null;
  const sexLabel = answerText('sex', answers);
  // The goal bar runs from the first weigh-in (or the questionnaire weight) to the target.
  const startKg = seriesOf(bodyEntries, 'weightKg').find((w) => w > 0) ?? (Number(answers.currentWeightKg) || 0);
  const span = currentUser.targetWeightKg - startKg;
  const goalProgress = span !== 0 && startKg > 0 ? Math.max(0, Math.min(1, (weightKg - startKg) / span)) : 0;
  // Wells inside the dark card: a step lighter than the panel in both themes.
  const well = useColorScheme() === 'dark' ? Orra.panelLine : Orra.panelRow;

  const restartOnboarding = () => {
    setQuestionnaireOpen(false);
    startQuestionnaireRedo();
    router.replace('/onboarding');
  };

  const pickPhoto = async (source: 'library' | 'camera') => {
    setPhotoMenuOpen(false);
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.35, base64: true };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    // Kept as a data: URI so the photo survives restarts (the picker's file:// is a temporary cache file).
    setAvatarUri(asset.base64 ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` : asset.uri);
  };

  const onAvatarPress = () => {
    if (!currentUser.avatarUri && Platform.OS === 'web') void pickPhoto('library');
    else setPhotoMenuOpen(true);
  };

  const onSave = (group: ProfileGroup, draft: Record<string, AnswerValue>) => {
    setEditing(null);
    setSaving(true);
    // The impact check runs the plan engine twice (a few hundred ms): let the sheet close first.
    setTimeout(() => {
      setOutcome(saveAnswers(group, draft));
      setSaving(false);
    }, 60);
  };

  const editor = <EditAnswersSheet key={editing?.id ?? 'closed'} group={editing} answers={answers} onClose={() => setEditing(null)} onSave={onSave} />;

  return (
    <PageScreen
      title="Profilo"
      subtitle="I tuoi dati e il questionario"
      overlays={
        <>
          <QuestionnaireSheet
            visible={questionnaireOpen}
            onClose={() => setQuestionnaireOpen(false)}
            groups={groups}
            answers={answers}
            mode={mode}
            onEdit={setEditing}
            onRestart={restartOnboarding}
            saving={saving}
            isGenerating={isGenerating}
            outcome={outcome}>
            {questionnaireOpen ? editor : null}
          </QuestionnaireSheet>
          {questionnaireOpen ? null : editor}

          <GlassPopup visible={photoMenuOpen} onClose={() => setPhotoMenuOpen(false)} style={{ gap: Spacing.two }}>
            <ThemedText type="subtitle" style={{ marginBottom: Spacing.one }}>
              Foto profilo
            </ThemedText>
            <MenuItem icon="addCircle" label="Scegli dalla galleria" onPress={() => void pickPhoto('library')} />
            {Platform.OS !== 'web' ? <MenuItem icon="camera" label="Scatta una foto" onPress={() => void pickPhoto('camera')} /> : null}
            {currentUser.avatarUri ? (
              <MenuItem
                icon="trash"
                label="Rimuovi foto"
                danger
                onPress={() => {
                  setAvatarUri(null);
                  setPhotoMenuOpen(false);
                }}
              />
            ) : null}
          </GlassPopup>
        </>
      }>
      <FlatCard radius={26} tint={panel} style={styles.identityCard}>
        <View style={styles.identityTop}>
          <Pressable onPress={onAvatarPress} accessibilityRole="button" accessibilityLabel="Cambia foto profilo">
            <View style={[styles.avatar, { backgroundColor: well }]}>
              {currentUser.avatarUri ? (
                <Image source={{ uri: currentUser.avatarUri }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <ThemedText type="display" style={{ color: Orra.textOnDark }}>
                  {currentUser.name.charAt(0).toUpperCase() || '?'}
                </ThemedText>
              )}
            </View>
            <View style={[styles.cameraBadge, { backgroundColor: theme.accent, borderColor: panel }]}>
              <Icon name="camera" size={14} color={theme.onAccent} />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <ThemedText type="title" numberOfLines={1} style={{ color: Orra.textOnDark }}>
              {currentUser.name || 'Il tuo profilo'}
            </ThemedText>
            <ThemedText type="small" numberOfLines={1} style={{ color: Orra.inactiveOnDark }}>
              {[currentUser.age > 0 ? `${currentUser.age} anni` : null, sexLabel, currentUser.heightCm > 0 ? `${currentUser.heightCm} cm` : null]
                .filter(Boolean)
                .join(' · ') || 'Completa i tuoi dati'}
            </ThemedText>
          </View>
          <Pressable onPress={() => setEditing(findGroup('identity'))} hitSlop={4} accessibilityRole="button" accessibilityLabel="Modifica profilo">
            <View style={[styles.editButton, { backgroundColor: well }]}>
              <Icon name="edit" size={17} color={Orra.textOnDark} />
            </View>
          </Pressable>
        </View>

        <View style={[styles.goalBox, { backgroundColor: well }]}>
          <View style={styles.goalHead}>
            <View style={{ flex: 1, gap: 6 }}>
              <MonoLabel color={Orra.inactiveOnDark}>Obiettivo</MonoLabel>
              <ThemedText type="smallBold" style={{ color: Orra.textOnDark, fontSize: 17, lineHeight: 22 }}>
                {GOAL_LABEL[currentUser.goal]}
              </ThemedText>
            </View>
            {toGoal != null && toGoal !== 0 ? (
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <ThemedText style={[styles.goalDelta, { color: theme.accent }]}>
                  {toGoal > 0 ? '+' : '−'}
                  {Math.abs(toGoal).toLocaleString(appLocale())}
                </ThemedText>
                <ThemedText type="caption" style={{ color: Orra.inactiveOnDark }}>
                  kg mancanti
                </ThemedText>
              </View>
            ) : null}
          </View>

          {currentUser.targetWeightKg > 0 && weightKg > 0 ? (
            <View style={{ gap: Spacing.two }}>
              <ThinBar progress={goalProgress} color={theme.accent} track={Orra.panelLine} />
              <View style={styles.goalEnds}>
                <GoalEnd label="Peso attuale" value={weightKg} />
                <GoalEnd label="Traguardo" value={currentUser.targetWeightKg} alignEnd />
              </View>
            </View>
          ) : (
            <View style={styles.goalEnds}>
              <GoalEnd label="Peso attuale" value={weightKg} />
              <GoalEnd label="Traguardo" value={currentUser.targetWeightKg} alignEnd />
            </View>
          )}
        </View>

        <View style={styles.sportsRow}>
          <MonoLabel color={Orra.inactiveOnDark}>Sport praticati</MonoLabel>
          <View style={styles.chipsWrap}>
            {currentUser.sports.length === 0 ? (
              <ThemedText type="caption" style={{ color: Orra.inactiveOnDark }}>
                Nessuno: hai scelto un piano solo alimentare.
              </ThemedText>
            ) : null}
            {currentUser.sports.map((sport) => {
              const freq = answerText(`freq_${sport}`, answers);
              return (
                <Pressable key={sport} onPress={() => setEditing(findGroup('training'))}>
                  <View style={[styles.sportChip, { backgroundColor: well }]}>
                    <Icon name={sportIcon[sport]} size={16} color={Orra.textOnDark} />
                    <ThemedText type="caption" style={{ fontWeight: '700', color: Orra.textOnDark }}>
                      {sportMeta[sport].label}
                    </ThemedText>
                    {freq ? (
                      <ThemedText type="caption" style={{ color: Orra.inactiveOnDark }}>
                        {freq.replace(' a settimana', '/sett.')}
                      </ThemedText>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </FlatCard>

      <View style={{ gap: Spacing.three }}>
        <ThemedText type="subtitle" accessibilityRole="header">Questionario</ThemedText>
        <OutcomeBanner saving={saving && !questionnaireOpen} isGenerating={isGenerating && !questionnaireOpen} outcome={questionnaireOpen ? null : outcome} />
        <FlatCard radius={26} style={styles.questionnaireCard}>
          <View style={styles.questionnaireTop}>
            <View style={styles.questionnaireIcon}>
              <Icon name="checkCircleLine" size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText type="smallBold">Il tuo questionario</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {MODE_LABEL[mode]} · {groups.length} sezioni
              </ThemedText>
            </View>
          </View>
          <ThemedText type="caption" themeColor="textSecondary">
            Le risposte da cui nascono i tuoi piani. Modificale quando cambia qualcosa: aggiorniamo i piani solo se serve.
          </ThemedText>
          <PrimaryButton label="Vedi e modifica il questionario" icon="edit" onPress={() => setQuestionnaireOpen(true)} />
          <Pressable onPress={restartOnboarding} accessibilityRole="button" style={styles.textButton}>
            <ThemedText type="smallBold" style={{ color: theme.text, textDecorationLine: 'underline' }}>
              Rifai il questionario da capo
            </ThemedText>
          </Pressable>
        </FlatCard>
      </View>

    </PageScreen>
  );
}

function GoalEnd({ label, value, alignEnd }: { label: string; value: number; alignEnd?: boolean }) {
  return (
    <View style={{ alignItems: alignEnd ? 'flex-end' : 'flex-start', gap: 2 }}>
      <View style={styles.statValueRow}>
        <ThemedText type="subtitle" style={{ color: Orra.textOnDark }}>
          {value > 0 ? value.toLocaleString(appLocale()) : '—'}
        </ThemedText>
        {value > 0 ? (
          <ThemedText type="caption" style={{ color: Orra.inactiveOnDark }}>
            kg
          </ThemedText>
        ) : null}
      </View>
      <ThemedText type="caption" style={{ color: Orra.inactiveOnDark }}>
        {label}
      </ThemedText>
    </View>
  );
}

function MenuItem({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.menuItem, { backgroundColor: theme.backgroundElement }]}>
      <Icon name={icon} size={20} color={color} />
      <ThemedText type="default" style={{ color, fontWeight: '600' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  questionnaireCard: {
    padding: Layout.cardPadding,
    gap: Spacing.three,
  },
  textButton: {
    minHeight: Layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -Spacing.two,
    marginBottom: -Spacing.two,
  },
  questionnaireTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  questionnaireIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCard: {
    padding: Layout.cardPadding,
    gap: Spacing.three + 4,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalBox: {
    gap: Spacing.three,
    padding: Spacing.three + 2,
    borderRadius: 22,
  },
  goalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  goalDelta: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  goalEnds: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sportsRow: {
    gap: Spacing.two,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  menuItem: {
    minHeight: Layout.minTouch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
  },
});
