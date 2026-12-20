import React, { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { parseLocaleNumber } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { AppButton, AppInput, AppModal, AppText, useAppAlert } from '../ui';

const DUEL_METRICS = [
  { id: 'pushups', label: ['Push-ups', 'Pompes', 'ضغط'] as [string, string, string] },
  { id: 'pullups', label: ['Pull-ups', 'Tractions', 'عقلة'] as [string, string, string] },
  { id: 'dead_hang', label: ['Dead Hang', 'Suspension', 'تعلق'] as [string, string, string] },
  { id: 'bench_1rm', label: ['Bench 1RM', 'Couché 1RM', 'صدر 1RM'] as [string, string, string] },
  { id: 'squat_1rm', label: ['Squat 1RM', 'Squat 1RM', 'سكوات 1RM'] as [string, string, string] },
  { id: 'deadlift_1rm', label: ['Deadlift 1RM', 'Soulevé 1RM', 'رفعة 1RM'] as [string, string, string] },
  { id: 'run_5k', label: ['5K Run', 'Course 5 km', 'جري 5 كم'] as [string, string, string] },
];

export function DuelModal({
  visible,
  onClose,
  defaultMetricId = 'pushups',
}: {
  visible: boolean;
  onClose: () => void;
  defaultMetricId?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const [metricId, setMetricId] = useState(
    DUEL_METRICS.some((m) => m.id === defaultMetricId) ? defaultMetricId : 'pushups'
  );
  const [title, setTitle] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinBaseline, setJoinBaseline] = useState('');

  const duelsQuery = trpc.duel.listMine.useQuery(undefined, { enabled: visible });
  const createDuel = trpc.duel.create.useMutation({
    onSuccess: (res) => {
      setTitle('');
      void utils.duel.listMine.invalidate();
      void utils.top1.getOverview.invalidate();
      const url = buildShareUrl(res.sharePath);
      showAlert({
        title: l('Private duel created', 'Duel privé créé', 'تم إنشاء التحدي'),
        message: l(
          `Share this revocable link:\n${url}`,
          `Partage ce lien révocable :\n${url}`,
          `شارك هذا الرابط الخاص:\n${url}`
        ),
        actions: [
          { label: l('Copy / Share', 'Partager', 'مشاركة'), onPress: () => void shareUrl(url, res.title) },
          { label: l('Done', 'OK', 'تم'), variant: 'secondary' },
        ],
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Could not create duel', 'Création impossible', 'تعذر إنشاء التحدي'),
        message: err.message,
      });
    },
  });

  const joinDuel = trpc.duel.join.useMutation({
    onSuccess: (res) => {
      setJoinCode('');
      setJoinBaseline('');
      void utils.duel.listMine.invalidate();
      void utils.top1.getOverview.invalidate();
      showAlert({
        title: l('Joined Duel!', 'Duel rejoint !', 'تم الانضمام للتحدي!'),
        message: res.title,
      });
    },
    onError: (err) => {
      showAlert({
        title: l('Could not join duel', 'Impossible de rejoindre', 'تعذر الانضمام'),
        message: err.message,
      });
    },
  });

  const revokeDuel = trpc.duel.revoke.useMutation({
    onSuccess: () => {
      void utils.duel.listMine.invalidate();
      void utils.top1.getOverview.invalidate();
    },
  });

  const buildShareUrl = (sharePath: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${sharePath}`;
    }
    return `https://top1.fit${sharePath}`;
  };

  const shareUrl = async (url: string, label: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        showAlert({ title: l('Link copied', 'Lien copié', 'تم نسخ الرابط'), message: url });
        return;
      }
      await Share.share({ message: `${label} — ${url}`, url });
    } catch {
      showAlert({ title: l('Share link', 'Lien de partage', 'رابط المشاركة'), message: url });
    }
  };

  const duels = duelsQuery.data ?? [];

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      title={l('Private Friend Duels', 'Duels privés entre amis', 'تحديات الأصدقاء الخاصة')}
      subtitle={l(
        'Compare improvement over baseline 1-on-1 — updates automatically on every retest.',
        'Comparez votre progression depuis le départ — mise à jour auto à chaque re-test.',
        'قارن تطورك مع صديق — يتحدث تلقائياً مع كل إعادة اختبار.'
      )}
    >
      <View style={{ gap: 14 }}>
        {/* Create Duel */}
        <View style={{ gap: 8 }}>
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('CREATE NEW DUEL', 'CRÉER UN DUEL', 'إنشاء تحدٍ جديد')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {DUEL_METRICS.map((m) => {
              const active = metricId === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setMetricId(m.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.22) : c.thirdBg,
                    borderWidth: 1,
                    borderColor: active ? c.constant : 'transparent',
                  }}
                >
                  <AppText size="xxsm" weight="bold" tone={active ? 'constant' : 'sub'}>
                    {l(...m.label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppInput
            value={title}
            onChangeText={setTitle}
            placeholder={l('Optional title (e.g. 30-day push-up climb)', 'Titre optionnel', 'عنوان اختياري')}
          />
          <AppButton
            title={l('Create Private Duel Link', 'Créer le lien de duel', 'إنشاء رابط التحدي')}
            loading={createDuel.isPending}
            onPress={() => createDuel.mutate({ metricId, title: title.trim() || undefined })}
            fullWidth
          />
        </View>

        {/* Join by Code */}
        <View
          style={{
            gap: 8,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: hexToRgba(c.text, 0.08),
          }}
        >
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('HAVE A DUEL CODE? JOIN', 'REJOINDRE AVEC UN CODE', 'لديك رمز تحدٍ؟ انضم')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <AppInput
              placeholder="CODE"
              autoCapitalize="characters"
              value={joinCode}
              onChangeText={setJoinCode}
              containerStyle={{ flex: 1 }}
            />
            <AppInput
              placeholder={l('Baseline (opt.)', 'Départ (opt.)', 'البداية')}
              keyboardType="decimal-pad"
              value={joinBaseline}
              onChangeText={setJoinBaseline}
              containerStyle={{ flex: 1 }}
            />
          </View>
          <AppButton
            title={l('Join Duel', 'Rejoindre', 'انضمام')}
            variant="secondary"
            size="sm"
            loading={joinDuel.isPending}
            onPress={() => {
              if (!joinCode.trim()) return;
              const parsed = joinBaseline.trim() ? parseLocaleNumber(joinBaseline) : undefined;
              joinDuel.mutate({
                code: joinCode.trim().toUpperCase(),
                baselineValue: parsed !== null && parsed !== undefined ? parsed : undefined,
              });
            }}
            fullWidth
          />
        </View>

        {/* Active Duels List */}
        {duels.length > 0 ? (
          <View style={{ gap: 8 }}>
            <AppText size="xxsm" weight="bold" tone="sub">
              {l(`ACTIVE DUELS (${duels.length})`, `DUELS ACTIFS (${duels.length})`, `التحديات النشطة (${duels.length})`)}
            </AppText>
            {duels.map((d) => {
              const url = buildShareUrl(d.sharePath);
              const myDelta = d.role === 'creator' ? d.creatorDelta : (d.challengerDelta ?? 0);
              const oppDelta = d.role === 'creator' ? d.challengerDelta : d.creatorDelta;
              const oppName = d.role === 'creator' ? d.challengerDisplayName : d.creatorDisplayName;
              return (
                <View
                  key={d.id}
                  style={{
                    padding: 10,
                    borderRadius: RADII.input,
                    backgroundColor: c.thirdBg,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText size="sm" weight="bold">
                      {d.title}
                    </AppText>
                    <AppText size="xxsm" tone="sub">
                      {l('You', 'Toi', 'أنت')}: {myDelta >= 0 ? `+${myDelta}` : myDelta} {d.unit}
                      {oppName && oppDelta !== null
                        ? ` · ${oppName}: ${oppDelta >= 0 ? `+${oppDelta}` : oppDelta} ${d.unit}`
                        : ` · ${l('Waiting for friend', 'En attente', 'بانتظار الصديق')}`}
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable
                      onPress={() => void shareUrl(url, d.title)}
                      style={{ padding: 7, borderRadius: 8, backgroundColor: hexToRgba(c.constant, 0.2) }}
                    >
                      <Ionicons name="copy-outline" size={15} color={c.constant} />
                    </Pressable>
                    {d.role === 'creator' ? (
                      <Pressable
                        onPress={() => revokeDuel.mutate({ id: d.id })}
                        style={{ padding: 7, borderRadius: 8, backgroundColor: hexToRgba(c.danger, 0.18) }}
                      >
                        <Ionicons name="close-outline" size={15} color={c.danger} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    </AppModal>
  );
}
