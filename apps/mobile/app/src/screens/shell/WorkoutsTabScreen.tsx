import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration, formatWeight } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppText,
  AvatarView,
  ScreenContainer,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useResponsiveLayout } from '../../theme/useResponsiveLayout';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { buildGuestDay1Preset } from '../../utils/tierPresentation';

export function WorkoutsTabScreen() {
  const { theme } = useTheme();
  const layout = useResponsiveLayout();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const unit = user?.unitWeight ?? 'kg';
  const session = useWorkoutStore((s) => s.session);
  const startEmpty = useWorkoutStore((s) => s.startEmpty);
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);
  const openSheet = useWorkoutStore((s) => s.openSheet);

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  const foldersQuery = trpc.preset.listFolders.useQuery();
  const presetsQuery = trpc.preset.list.useQuery();
  const historyQuery = trpc.post.myHistory.useQuery({ limit: 30 });

  const deletePreset = trpc.preset.delete.useMutation({
    onSuccess: () => void utils.preset.list.invalidate(),
  });

  const folders = foldersQuery.data ?? [];
  const allPresets = presetsQuery.data ?? [];
  const visiblePresets = selectedFolderId
    ? allPresets.filter((p) => p.folderId === selectedFolderId)
    : allPresets;
  const history = historyQuery.data ?? [];

  const starterTemplates = (['bodyweight', 'dumbbells', 'gym'] as const).map((tier) => ({
    tier,
    preset: buildGuestDay1Preset(tier, l),
  }));

  return (
    <ScreenContainer
      scroll
      refreshing={presetsQuery.isRefetching || historyQuery.isRefetching}
      onRefresh={() => {
        void presetsQuery.refetch();
        void historyQuery.refetch();
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <AppText size="xxsm" weight="xbold" tone="constant" style={{ letterSpacing: 1 }}>
            {l('TRAIN', 'ENTRAÎNER', 'تدرّب')}
          </AppText>
          <AppText size="xxl" weight="black">
            {l('Workouts & History', 'Séances & historique', 'التمارين والسجل')}
          </AppText>
        </View>
        <Pressable onPress={() => navigation.navigate('ProfileSettings')} hitSlop={6}>
          <AvatarView config={user?.avatarConfig} name={user?.displayName} size={38} />
        </Pressable>
      </View>

      {/* Quick Actions */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <AppButton
          title={
            session
              ? l('Resume Active Session', 'Reprendre la séance', 'متابعة التمرين')
              : l('Smart Session', 'Séance adaptée', 'جلسة ذكية')
          }
          variant={session ? 'check' : 'primary'}
          onPress={() => (session ? openSheet() : navigation.navigate('WorkoutGenerator'))}
          style={{ flex: 1, minWidth: 160 }}
        />
        <AppButton
          title={l('Empty Workout', 'Séance libre', 'تمرين حر')}
          variant="secondary"
          onPress={() => startEmpty(l('Freestyle Workout', 'Séance libre', 'تمرين حر'))}
          style={{ flex: 1, minWidth: 140 }}
        />
        <AppButton
          title={l('Exercise Library', 'Exercices', 'مكتبة التمارين')}
          variant="secondary"
          onPress={() => navigation.navigate('ExerciseLibrary', { mode: 'browse' })}
          style={{ minWidth: 140 }}
        />
      </View>

      {/* My Routines */}
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText size="lg" weight="black">
            {l(`My Routines (${visiblePresets.length})`, `Mes routines (${visiblePresets.length})`, `برامجي (${visiblePresets.length})`)}
          </AppText>
          <Pressable
            onPress={() => navigation.navigate('NewPreset')}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: RADII.pill,
              backgroundColor: hexToRgba(c.constant, 0.16),
              borderWidth: 1,
              borderColor: hexToRgba(c.constant, 0.4),
            }}
          >
            <AppText size="xxsm" weight="bold" tone="constant">
              {l('+ New Routine', '+ Nouvelle routine', '+ برنامج جديد')}
            </AppText>
          </Pressable>
        </View>

        {folders.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable
              onPress={() => setSelectedFolderId(null)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: RADII.pill,
                backgroundColor: selectedFolderId === null ? c.constant : c.secondBg,
              }}
            >
              <AppText size="xxsm" weight="bold" tone={selectedFolderId === null ? 'constantT' : 'sub'}>
                {l('All', 'Tous', 'الكل')}
              </AppText>
            </Pressable>
            {folders.map((f) => {
              const active = selectedFolderId === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setSelectedFolderId(active ? null : f.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? c.constant : c.secondBg,
                  }}
                >
                  <AppText size="xxsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                    {f.name}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {visiblePresets.length === 0 ? (
          <AppCard style={{ gap: 10 }}>
            <AppText size="sm" tone="sub">
              {l(
                'Launch a real starter routine right away or build your own.',
                'Lance une routine de départ ou crée la tienne.',
                'ابدأ ببرنامج جاهز أو أنشئ برنامجك الخاص.'
              )}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {starterTemplates.map(({ tier, preset }) => (
                <AppButton
                  key={tier}
                  title={preset.name}
                  size="sm"
                  variant="secondary"
                  onPress={() => startFromPreset(preset)}
                />
              ))}
            </View>
          </AppCard>
        ) : (
          <View
            style={
              layout.isDesktop
                ? { flexDirection: 'row', flexWrap: 'wrap', gap: 14 }
                : { gap: 10 }
            }
          >
            {visiblePresets.map((preset) => (
              <AppCard
                key={preset.id}
                style={{
                  gap: 12,
                  ...(layout.isDesktop ? { width: '48.8%' } : {}),
                }}
              >
                <Pressable
                  onPress={() => navigation.navigate('PresetDetail', { presetId: preset.id })}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                >
                  <View style={{ flex: 1 }}>
                    <AppText size="md" weight="black" numberOfLines={1}>
                      {preset.name}
                    </AppText>
                    <AppText size="xsm" tone="sub" numberOfLines={1}>
                      {preset.exercises.length} {l('exercises', 'exercices', 'تمارين')} ·{' '}
                      {preset.exercises
                        .slice(0, 3)
                        .map((e) => e.exerciseName)
                        .join(', ')}
                    </AppText>
                  </View>
                  <Pressable
                    hitSlop={8}
                    onPress={() =>
                      showAlert({
                        title: l(`Delete "${preset.name}"?`, `Supprimer « ${preset.name} » ?`, `حذف "${preset.name}"؟`),
                        message: l('Removes this routine from your library.', 'Retire cette routine.', 'سيتم حذف البرنامج.'),
                        actions: [
                          { label: l('Cancel', 'Annuler', 'إلغاء'), variant: 'secondary' },
                          {
                            label: l('Delete', 'Supprimer', 'حذف'),
                            variant: 'danger',
                            onPress: () => deletePreset.mutate({ id: preset.id }),
                          },
                        ],
                      })
                    }
                  >
                    <Ionicons name="trash-outline" size={18} color={c.subText} />
                  </Pressable>
                </Pressable>

                <AppButton
                  title={l('Start Routine', 'Lancer', 'ابدأ التمرين')}
                  size="sm"
                  onPress={() =>
                    startFromPreset({
                      id: preset.id,
                      name: preset.name,
                      exercises: preset.exercises.map((ex) => ({
                        exerciseId: ex.exerciseId,
                        exerciseName: ex.exerciseName,
                        equipment: ex.equipment,
                        primaryMuscles: ex.primaryMuscles,
                        supersetGroup: ex.supersetGroup,
                        restSeconds: ex.restSeconds,
                        notes: ex.notes,
                        targetSets: ex.targetSets,
                      })),
                    })
                  }
                  fullWidth
                />
              </AppCard>
            ))}
          </View>
        )}
      </View>

      {/* Personal Chronological Training History (completely decoupled from any social feed) */}
      <View style={{ gap: 10 }}>
        <AppText size="lg" weight="black">
          {l('Training History', 'Historique des séances', 'سجل التمارين')}
        </AppText>

        {history.length === 0 ? (
          <AppCard>
            <AppText size="sm" tone="sub">
              {l(
                'Your completed workouts will appear here privately.',
                'Tes séances terminées apparaîtront ici en privé.',
                'ستظهر تمارينك المكتملة هنا بشكل خاص.'
              )}
            </AppText>
          </AppCard>
        ) : (
          history.map((log) => (
            <Pressable
              key={log.id}
              onPress={() => navigation.navigate('PostDetail', { postId: log.id })}
            >
              <AppCard
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  paddingVertical: 13,
                }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText size="md" weight="bold" numberOfLines={1}>
                    {log.title}
                  </AppText>
                  <AppText size="xsm" tone="sub">
                    {log.completedAt.slice(0, 10)} · {formatDuration(log.durationSeconds)} ·{' '}
                    {log.totalSets} {l('sets', 'séries', 'مجموعات')}
                  </AppText>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <AppText size="sm" weight="black" tone="constant">
                    {formatWeight(log.totalVolumeKg, unit)}
                  </AppText>
                  <Ionicons name="chevron-forward" size={16} color={c.subText} />
                </View>
              </AppCard>
            </Pressable>
          ))
        )}
      </View>
    </ScreenContainer>
  );
}
