import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { GlassPopup } from '@/components/glass/glass-popup';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { IosSwitch } from '@/components/ui/ios-switch';
import { PrimaryButton } from '@/components/ui/primary-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection, hapticSuccess } from '@/lib/haptics';
import { copyImage, downloadImage, shareImage } from '@/lib/share/share-image';
import { renderSticker, type StickerData, type StickerStyle } from '@/lib/share/stickers';

export type StickerToggle = { id: string; label: string; initial: boolean };

export type StickerSharePopupProps = {
  visible: boolean;
  onClose: () => void;
  /** Line under the title: what is being shared. */
  subtitle: string;
  /** Alternative layouts of the same sticker (the session as a card, or only the numbers). */
  variants?: { id: string; label: string }[];
  /** What the person can hide. */
  toggles?: StickerToggle[];
  /** The sticker for a layout and the toggles' values. */
  build: (variant: string | null, toggles: Record<string, boolean>) => StickerData;
  initialStyle?: StickerStyle;
  /** The PNG's name when it is shared or downloaded, without extension. */
  fileName: string;
};

const STYLES: { value: StickerStyle; label: string }[] = [
  { value: 'transparent', label: 'Trasparente' },
  { value: 'card', label: 'Card' },
  { value: 'dark', label: 'Scuro' },
];

/**
 * "Condividi": the popup that makes a FitLab sticker for an Instagram story. A preview on a photo-like background
 * (the sticker has no background of its own when transparent), the layout and style, what to show, then "Copia sticker"
 * (to paste it into a story, like Strava) or "Condividi" (the system share sheet, with the image).
 */
export function StickerSharePopup({ visible, onClose, subtitle, variants, toggles = [], build, initialStyle = 'transparent', fileName }: StickerSharePopupProps) {
  const theme = useTheme();
  const [variant, setVariant] = useState<string | null>(variants?.[0]?.id ?? null);
  const [style, setStyle] = useState<StickerStyle>(initialStyle);
  const [values, setValues] = useState<Record<string, boolean>>(() => Object.fromEntries(toggles.map((t) => [t.id, t.initial])));
  const [preview, setPreview] = useState<{ uri: string; ratio: number } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const urlRef = useRef<string | null>(null);

  const data = build(variant, values);
  const key = JSON.stringify([data, style]);

  // A new picture each time the layout, the style or a toggle changes (and on opening).
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    renderSticker(data, style)
      .then((blob) => {
        if (!alive) return;
        const uri = URL.createObjectURL(blob);
        const img = new window.Image();
        img.onload = () => {
          if (!alive) return URL.revokeObjectURL(uri);
          if (urlRef.current) URL.revokeObjectURL(urlRef.current);
          urlRef.current = uri;
          setPreview({ uri, ratio: img.width / img.height });
        };
        img.src = uri;
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // `key` stands for `data` and `style`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, visible]);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const name = `${fileName}.png`;

  const handleCopy = async () => {
    hapticSelection();
    const png = renderSticker(data, style);
    const ok = await copyImage(png);
    if (ok) {
      hapticSuccess();
      setStatus('Copiato. Apri una storia su Instagram e incolla lo sticker.');
    } else {
      downloadImage(await png, name);
      setStatus('Questo browser non copia immagini: lo sticker è stato scaricato.');
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const png = await renderSticker(data, style);
      const result = await shareImage(png, name);
      if (result === 'shared') {
        hapticSuccess();
        onClose();
      } else if (result === 'unsupported') {
        downloadImage(png, name);
        setStatus('Condivisione non disponibile: lo sticker è stato scaricato.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassPopup
      visible={visible}
      onClose={() => {
        setStatus(null);
        onClose();
      }}
      style={styles.popup}>
      <View style={styles.head}>
        <ThemedText style={styles.title}>Condividi</ThemedText>
        <ThemedText style={styles.subtitle} themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>

      {/* The sticker on a stand-in for the person's photo, as it will sit in the story. */}
      <LinearGradient colors={['#6B4C33', '#2A1D13', '#140D08']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.stage}>
        {preview ? (
          <Image
            source={{ uri: preview.uri }}
            accessibilityLabel="Anteprima dello sticker"
            resizeMode="contain"
            style={[styles.sticker, preview.ratio < 0.95 ? { height: '100%', aspectRatio: preview.ratio } : { width: '86%', aspectRatio: preview.ratio }]}
          />
        ) : (
          <ActivityIndicator color="#FFFFFF" />
        )}
      </LinearGradient>

      {variants && variants.length > 1 ? (
        <SegmentedControl
          options={variants.map((v) => ({ value: v.id, label: v.label }))}
          value={variant ?? variants[0].id}
          onChange={(v) => {
            hapticSelection();
            setVariant(v);
          }}
        />
      ) : null}

      <SegmentedControl<StickerStyle>
        options={STYLES}
        value={style}
        onChange={(v) => {
          hapticSelection();
          setStyle(v);
        }}
      />

      {toggles.length ? (
        <View style={[styles.toggles, { backgroundColor: theme.backgroundElement }]}>
          {toggles.map((t, i) => (
            <View key={t.id} style={[styles.toggleRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.textTertiary }]}>
              <ThemedText style={styles.toggleLabel}>{t.label}</ThemedText>
              <IosSwitch
                value={values[t.id]}
                onValueChange={(v) => {
                  hapticSelection();
                  setValues((s) => ({ ...s, [t.id]: v }));
                }}
              />
            </View>
          ))}
        </View>
      ) : null}

      {status ? (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)}>
          <ThemedText style={styles.status} themeColor="textSecondary">
            {status}
          </ThemedText>
        </Animated.View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={handleCopy}
          accessibilityRole="button"
          accessibilityLabel="Copia sticker"
          style={({ pressed }) => [styles.copy, { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 }]}>
          <Icon name="copy" size={18} color={theme.text} />
          <ThemedText style={styles.copyText}>Copia sticker</ThemedText>
        </Pressable>
        <PrimaryButton label={busy ? 'Un attimo…' : 'Condividi'} icon="share" onPress={handleShare} disabled={busy} style={styles.share} />
      </View>
    </GlassPopup>
  );
}

const styles = StyleSheet.create({
  popup: { gap: 14, paddingTop: 28 },
  head: { gap: 4 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, lineHeight: 20 },
  stage: { height: 250, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sticker: { maxWidth: '100%', maxHeight: '100%' },
  toggles: { borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 16 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 },
  toggleLabel: { fontSize: 15, lineHeight: 20 },
  status: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 'auto' },
  copy: { flex: 1, height: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  copyText: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
  share: { flex: 1 },
});
