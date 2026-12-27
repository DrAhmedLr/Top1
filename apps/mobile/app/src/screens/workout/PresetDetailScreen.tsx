import React from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatWeight } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppText,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { useWorkoutStore } from '../../stores/workoutStore';

export function PresetDetailScreen() {
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, 'PresetDetail'>>();
  const { presetId } = route.params;
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const unit = user?.unitWeight ?? 'kg';
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);

  const presetQuery = trpc.preset.getById.useQuery({ id: presetId });
  const copyMutation = trpc.preset.copyFromUser.useMutation({
    onSuccess: () => {
      void utils.preset.list.invalidate();
      showAlert({
        title: l('Duplicated', 'Dupliqué', 'تم النسخ'),
        message: l('Added a copy to your routines.', 'Copie ajoutée à tes routines.', 'تمت إضافة نسخة إلى برامجك.'),
      });
    },
  });

  const preset = presetQuery.data;

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={preset?.name ?? l('Routine', 'Routine', 'برنامج')}
        subtitle={preset ? `${preset.exercises.length} ${l('exercises', 'exercices', 'تمارين')}` : undefined}
      />

      {preset ? (
        <>
          {preset.description ? (
            <AppCard>
              <AppText size="sm" tone="sub">
                {preset.description}
              </AppText>
            </AppCard>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              title={l('Start Routine', 'Lancer', 'ابدأ التمرين')}
              onPress={() => {
                startFromPreset(preset);
                navigation.goBack();
              }}
              style={{ flex: 1.5 }}
            />
            <AppButton
              title={l('Duplicate', 'Dupliquer', 'نسخ')}
              variant="secondary"
              loading={copyMutation.isPending}
              onPress={() => copyMutation.mutate({ presetId: preset.id })}
              style={{ flex: 1 }}
            />
          </View>

          <View style={{ gap: 10 }}>
            {preset.exercises.map((ex, idx) => (
              <AppCard key={ex.id} style={{ gap: 6 }}>
                <AppText size="md" weight="bold">
                  {idx + 1}. {ex.exerciseName}
                </AppText>
                <AppText size="xsm" tone="sub">
                  {ex.equipment} · {ex.primaryMuscles.join(', ')} · {l('Rest', 'Repos', 'راحة')} {ex.restSeconds}s
                </AppText>
                {ex.targetSets.map((s, si) => (
                  <AppText key={si} size="sm" tone="sub">
                    {l('Set', 'Série', 'مج')} {si + 1}: {formatWeight(s.weightKg, unit)} × {s.reps}
                  </AppText>
                ))}
              </AppCard>
            ))}
          </View>
        </>
      ) : null}
    </ScreenContainer>
  );
}
