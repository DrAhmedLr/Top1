import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppText,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { workspaceEquipmentToGeneratorList } from '../../utils/tierPresentation';

const SPLITS = [
  { id: 'push' as const, label: ['Push', 'Poussée', 'دفع'] as [string, string, string] },
  { id: 'pull' as const, label: ['Pull', 'Tirage', 'سحب'] as [string, string, string] },
  { id: 'legs' as const, label: ['Legs', 'Jambes', 'أرجل'] as [string, string, string] },
  { id: 'upper' as const, label: ['Upper', 'Haut du corps', 'علوي'] as [string, string, string] },
  { id: 'lower' as const, label: ['Lower', 'Bas du corps', 'سفلي'] as [string, string, string] },
  { id: 'full_body' as const, label: ['Full Body', 'Complet', 'كامل الجسم'] as [string, string, string] },
];

const DURATIONS = [20, 35, 45, 60];
const EQUIPMENT_CHOICES = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'];

export function WorkoutGeneratorScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<MainStackParamList, 'WorkoutGenerator'>>();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();
  const startFromPreset = useWorkoutStore((s) => s.startFromPreset);

  const overviewQuery = trpc.top1.getOverview.useQuery();

  const [mode, setMode] = useState<'smart_next' | 'target_muscles'>(
    route.params?.initialMode === 'target_muscles' ? 'target_muscles' : 'smart_next'
  );
  const [split, setSplit] = useState<(typeof SPLITS)[number]['id']>('push');
  const [durationMin, setDurationMin] = useState(45);
  const [intensity, setIntensity] = useState<'strength' | 'hypertrophy' | 'endurance'>(
    route.params?.initialIntensity ?? 'hypertrophy'
  );
  const [equipment, setEquipment] = useState<string[]>(['Barbell', 'Dumbbell', 'Bodyweight']);
  const [hydratedGear, setHydratedGear] = useState(false);

  // Respect user's saved onboarding/profile gear instead of resetting to all 5 tools!
  useEffect(() => {
    if (hydratedGear || !overviewQuery.data?.savedEquipment) return;
    setEquipment(workspaceEquipmentToGeneratorList(overviewQuery.data.savedEquipment));
    setHydratedGear(true);
  }, [hydratedGear, overviewQuery.data?.savedEquipment]);

  const genMutation = trpc.workoutGeneration.generateWorkout.useMutation();
  const savePreset = trpc.preset.create.useMutation({
    onSuccess: () => {
      void utils.preset.list.invalidate();
      showAlert({
        title: l('Saved to Routines', 'Enregistré dans tes routines', 'تم الحفظ في برامجك'),
        message: l('Ready to launch anytime from Train.', 'Disponible à tout moment dans Entraîner.', 'جاهز للبدء في أي وقت.'),
      });
    },
  });

  const toggleEq = (eq: string) => {
    setEquipment((prev) =>
      prev.includes(eq)
        ? prev.length > 1
          ? prev.filter((x) => x !== eq)
          : prev
        : [...prev, eq]
    );
  };

  const generated = genMutation.data;

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('Build a Session', 'Composer une séance', 'توليد جلسة')}
        subtitle={l(
          'Uses your saved gear and recovery state',
          'Adaptée à ton matériel et ta récupération',
          'مخصصة لمعداتك وحالة تعافيك'
        )}
      />

      <AppCard style={{ gap: 14 }}>
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { label: l('Smart Next', 'Automatique', 'تلقائي'), value: 'smart_next' },
            { label: l('Target Split', 'Split ciblé', 'عضلات محددة'), value: 'target_muscles' },
          ]}
        />

        {mode === 'target_muscles' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SPLITS.map((s) => {
              const active = split === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSplit(s.id)}
                  style={{
                    paddingHorizontal: 13,
                    paddingVertical: 8,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? c.constant : c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constantT' : 'sub'}>
                    {l(...s.label)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('TIME AVAILABLE', 'TEMPS DISPONIBLE', 'الوقت المتاح')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {DURATIONS.map((d) => {
              const active = durationMin === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDurationMin(d)}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: RADII.input,
                    alignItems: 'center',
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                    borderWidth: 1,
                    borderColor: active ? c.constant : 'transparent',
                  }}
                >
                  <AppText size="sm" weight="bold" tone={active ? 'constant' : 'default'}>
                    {d}m
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <SegmentedControl
          value={intensity}
          onChange={setIntensity}
          options={[
            { label: l('Strength', 'Force', 'قوة'), value: 'strength' },
            { label: l('Muscle', 'Muscle', 'تضخيم'), value: 'hypertrophy' },
            { label: l('Endurance', 'Endurance', 'تحمل'), value: 'endurance' },
          ]}
        />

        <View style={{ gap: 6 }}>
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('EQUIPMENT', 'MATÉRIEL', 'المعدات')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {EQUIPMENT_CHOICES.map((eq) => {
              const active = equipment.includes(eq);
              return (
                <Pressable
                  key={eq}
                  onPress={() => toggleEq(eq)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.check, 0.18) : c.thirdBg,
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'check' : 'sub'}>
                    {eq}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <AppButton
          title={l('Generate Session', 'Générer la séance', 'توليد الجلسة')}
          loading={genMutation.isPending}
          onPress={() =>
            genMutation.mutate({
              mode,
              split: mode === 'target_muscles' ? split : undefined,
              durationMin,
              intensity,
              equipment,
            })
          }
          fullWidth
        />
      </AppCard>

      {generated ? (
        <AppCard glowColor={c.constant} style={{ gap: 12 }}>
          <View>
            <AppText size="lg" weight="black">
              {generated.title}
            </AppText>
            {generated.status === 'generated' ? (
              <AppText size="xsm" tone="sub">
                {generated.timeBreakdown.totalMinutes} min · {generated.totalSets} {l('sets', 'séries', 'مجموعات')}
              </AppText>
            ) : null}
          </View>

          {generated.exercises.map((ex, i) => (
            <View
              key={`${ex.exerciseId}_${i}`}
              style={{
                padding: 10,
                borderRadius: RADII.input,
                backgroundColor: c.thirdBg,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View style={{ flex: 1 }}>
                <AppText size="sm" weight="bold">
                  {ex.exerciseName}
                </AppText>
                <AppText size="xxsm" tone="sub">
                  {ex.equipment}
                  {ex.suggestedLoadKg ? ` • ${ex.suggestedLoadKg} kg` : ''}
                </AppText>
              </View>
              <AppText size="sm" weight="black" tone="constant">
                {ex.sets.length} × {ex.sets[0]?.reps ?? 10}
              </AppText>
            </View>
          ))}

          {generated.status === 'generated' && generated.exercises.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AppButton
                title={l('Start Now', 'Lancer', 'ابدأ الآن')}
                onPress={() => {
                  startFromPreset({
                    name: generated.title,
                    exercises: generated.exercises.map((ex) => ({
                      exerciseId: ex.exerciseId,
                      exerciseName: ex.exerciseName,
                      equipment: ex.equipment,
                      primaryMuscles: ex.primaryMuscles,
                      restSeconds: ex.restSeconds,
                      targetSets: ex.sets,
                    })),
                  });
                  navigation.goBack();
                }}
                style={{ flex: 1 }}
              />
              <AppButton
                title={l('Save Routine', 'Sauvegarder', 'حفظ كبرنامج')}
                variant="secondary"
                loading={savePreset.isPending}
                onPress={() =>
                  savePreset.mutate({
                    name: generated.title,
                    exercises: generated.exercises.map((ex) => ({
                      exerciseId: ex.exerciseId,
                      restSeconds: ex.restSeconds,
                      targetSets: ex.sets,
                    })),
                  })
                }
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
