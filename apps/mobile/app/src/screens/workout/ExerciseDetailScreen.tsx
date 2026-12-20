import React from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatWeight, ratingToRank, type RankTier } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppText,
  RankBadge,
  ScreenContainer,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';

export function ExerciseDetailScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, 'ExerciseDetail'>>();
  const { exerciseId } = route.params;

  const user = useAuthStore((s) => s.user);
  const unit = user?.unitWeight ?? 'kg';
  const addExercise = useWorkoutStore((s) => s.addExercise);
  const openSheet = useWorkoutStore((s) => s.openSheet);

  const exQuery = trpc.exercise.getById.useQuery({ id: exerciseId });
  const historyQuery = trpc.exercise.getHistory.useQuery({ exerciseId });
  const myRanksQuery = trpc.rank.getMyRanks.useQuery();

  const ex = exQuery.data;
  const rankEntry = myRanksQuery.data?.find((r) => r.exerciseId === exerciseId);
  const rankInfo = ratingToRank(rankEntry?.peakRating ?? 0);
  const tier = rankInfo.tier as RankTier;
  const history = historyQuery.data ?? [];

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={ex?.name ?? l('Exercise', 'Exercice', 'تمرين')}
        subtitle={ex ? `${ex.equipment} · ${ex.primaryMuscles.join(', ')}` : undefined}
      />

      {ex ? (
        <>
          <AppCard style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <RankBadge tier={tier} division={rankInfo.division} size={58} />
            <View style={{ flex: 1, gap: 3 }}>
              <AppText size="xxsm" weight="xbold" tone="constant">
                {l('PERSONAL BEST', 'RECORD PERSONNEL', 'أفضل رقم شخصي')}
              </AppText>
              <AppText size="xl" weight="black">
                {rankEntry
                  ? `${formatWeight(rankEntry.peakE1rmKg, unit)} ${l('est. 1RM', '1RM est.', '1RM تقريبي')}`
                  : l('No logs yet', 'Aucun historique', 'لا توجد سجلات')}
              </AppText>
              <AppText size="xsm" tone="sub">
                {rankEntry
                  ? rankInfo.label
                  : l('Log a working set to track progress.', 'Enregistre une série pour suivre.', 'سجّل مجموعة لمتابعة تقدمك.')}
              </AppText>
            </View>
          </AppCard>

          <AppButton
            title={l('Add to Active Workout', 'Ajouter à la séance', 'إضافة للتمرين')}
            onPress={() => {
              addExercise({
                exerciseId: ex.id,
                exerciseName: ex.name,
                equipment: ex.equipment,
                primaryMuscles: ex.primaryMuscles,
              });
              openSheet();
              navigation.goBack();
            }}
            fullWidth
          />

          <AppCard style={{ gap: 10 }}>
            <AppText size="md" weight="bold">
              {l('Target Muscles', 'Muscles ciblés', 'العضلات المستهدفة')}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ex.primaryMuscles.map((m) => (
                <View
                  key={`p_${m}`}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: RADII.pill,
                    backgroundColor: hexToRgba(c.constant, 0.16),
                  }}
                >
                  <AppText size="xsm" weight="bold" tone="constant">
                    {m}
                  </AppText>
                </View>
              ))}
              {ex.secondaryMuscles.map((m) => (
                <View
                  key={`s_${m}`}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: RADII.pill,
                    backgroundColor: c.thirdBg,
                  }}
                >
                  <AppText size="xsm" tone="sub">
                    {m}
                  </AppText>
                </View>
              ))}
            </View>
            {ex.instructions ? (
              <AppText size="sm" tone="sub" style={{ lineHeight: 20 }}>
                {ex.instructions}
              </AppText>
            ) : null}
          </AppCard>

          <View style={{ gap: 8 }}>
            <AppText size="md" weight="bold">
              {l(`History (${history.length})`, `Historique (${history.length})`, `السجل (${history.length})`)}
            </AppText>
            {history.length === 0 ? (
              <AppCard>
                <AppText size="sm" tone="sub">
                  {l('No sessions logged yet.', 'Aucune séance enregistrée.', 'لا توجد جلسات مسجلة بعد.')}
                </AppText>
              </AppCard>
            ) : (
              history.map((h) => (
                <AppCard key={h.postId} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText size="sm" weight="bold">
                      {h.postTitle}
                    </AppText>
                    <AppText size="xsm" tone="sub">
                      {h.completedAt.slice(0, 10)}
                    </AppText>
                  </View>
                  {h.sets.map((s, idx) => (
                    <AppText key={s.id} size="xsm" tone="sub">
                      {l('Set', 'Série', 'مج')} {idx + 1}: {formatWeight(s.weightKg, unit)} × {s.reps}
                      {s.isPr ? ' · PR' : ''}
                    </AppText>
                  ))}
                </AppCard>
              ))
            )}
          </View>
        </>
      ) : null}
    </ScreenContainer>
  );
}
