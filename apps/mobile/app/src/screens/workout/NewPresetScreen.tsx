import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';

interface DraftPresetExercise {
  exerciseId: string;
  exerciseName: string;
  setsCount: number;
  reps: number;
  weightKg: number;
  restSeconds: number;
}

export function NewPresetScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<DraftPresetExercise[]>([]);

  const exercisesQuery = trpc.exercise.list.useQuery({ search });
  const createMutation = trpc.preset.create.useMutation({
    onSuccess: () => {
      void utils.preset.list.invalidate();
      navigation.goBack();
    },
    onError: (err) => showAlert({ title: l('Error', 'Erreur', 'خطأ'), message: err.message }),
  });

  const addEx = (ex: { id: string; name: string }) => {
    if (picked.some((p) => p.exerciseId === ex.id)) return;
    setPicked((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        setsCount: 3,
        reps: 8,
        weightKg: 40,
        restSeconds: 90,
      },
    ]);
  };

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('New Routine', 'Nouvelle routine', 'برنامج جديد')}
        subtitle={l('Save a repeatable workout', 'Enregistre une séance réutilisable', 'احفظ تمريناً قابلاً للتكرار')}
      />

      <AppCard style={{ gap: 12 }}>
        <AppInput
          label={l('Routine Name', 'Nom de la routine', 'اسم البرنامج')}
          placeholder={l('e.g. Upper Body A', 'ex. Haut du corps A', 'مثال: علوي أ')}
          value={name}
          onChangeText={setName}
        />
        <AppInput
          label={l('Notes (optional)', 'Notes (optionnel)', 'ملاحظات (اختياري)')}
          value={description}
          onChangeText={setDescription}
        />
      </AppCard>

      <View style={{ gap: 8 }}>
        <AppText size="md" weight="bold">
          {l(`Selected (${picked.length})`, `Sélectionnés (${picked.length})`, `المختارة (${picked.length})`)}
        </AppText>
        {picked.map((item, idx) => (
          <AppCard key={item.exerciseId} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText size="sm" weight="bold">
                {idx + 1}. {item.exerciseName}
              </AppText>
              <Pressable onPress={() => setPicked((prev) => prev.filter((p) => p.exerciseId !== item.exerciseId))}>
                <Ionicons name="close-circle" size={20} color={c.danger} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.thirdBg, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setPicked((prev) =>
                      prev.map((p) =>
                        p.exerciseId === item.exerciseId
                          ? { ...p, setsCount: Math.max(1, p.setsCount - 1) }
                          : p
                      )
                    )
                  }
                >
                  <AppText size="md" weight="bold">−</AppText>
                </Pressable>
                <AppText size="xsm" weight="bold" tabular>
                  {item.setsCount} {l('sets', 'sér.', 'مج')}
                </AppText>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setPicked((prev) =>
                      prev.map((p) =>
                        p.exerciseId === item.exerciseId
                          ? { ...p, setsCount: Math.min(10, p.setsCount + 1) }
                          : p
                      )
                    )
                  }
                >
                  <AppText size="md" weight="bold">+</AppText>
                </Pressable>
              </View>

              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.thirdBg, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setPicked((prev) =>
                      prev.map((p) =>
                        p.exerciseId === item.exerciseId
                          ? { ...p, reps: Math.max(1, p.reps - 1) }
                          : p
                      )
                    )
                  }
                >
                  <AppText size="md" weight="bold">−</AppText>
                </Pressable>
                <AppText size="xsm" weight="bold" tabular>
                  {item.reps} {l('reps', 'rép.', 'تكرار')}
                </AppText>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setPicked((prev) =>
                      prev.map((p) =>
                        p.exerciseId === item.exerciseId
                          ? { ...p, reps: Math.min(50, p.reps + 1) }
                          : p
                      )
                    )
                  }
                >
                  <AppText size="md" weight="bold">+</AppText>
                </Pressable>
              </View>
            </View>
          </AppCard>
        ))}
      </View>

      <AppCard style={{ gap: 10 }}>
        <AppText size="md" weight="bold">
          {l('Add Exercises', 'Ajouter des exercices', 'إضافة تمارين')}
        </AppText>
        <AppInput
          placeholder={l('Search library...', 'Rechercher...', 'ابحث...')}
          value={search}
          onChangeText={setSearch}
        />
        <View style={{ gap: 6 }}>
          {(exercisesQuery.data ?? []).slice(0, 14).map((ex) => {
            const isAdded = picked.some((p) => p.exerciseId === ex.id);
            return (
              <Pressable
                key={ex.id}
                onPress={() => addEx(ex)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 9,
                  paddingHorizontal: 10,
                  borderRadius: RADII.input,
                  backgroundColor: isAdded ? hexToRgba(c.check, 0.14) : c.thirdBg,
                }}
              >
                <View style={{ flex: 1 }}>
                  <AppText size="sm" weight="bold">
                    {ex.name}
                  </AppText>
                  <AppText size="xsm" tone="sub">
                    {ex.equipment} · {ex.primaryMuscles[0]}
                  </AppText>
                </View>
                <Ionicons
                  name={isAdded ? 'checkmark-circle' : 'add-circle-outline'}
                  size={22}
                  color={isAdded ? c.check : c.constant}
                />
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppButton
        title={l('Save Routine', 'Enregistrer la routine', 'حفظ البرنامج')}
        loading={createMutation.isPending}
        onPress={() => {
          if (!name.trim() || picked.length === 0) {
            showAlert({
              title: l('Incomplete routine', 'Routine incomplète', 'البرنامج غير مكتمل'),
              message: l('Add a name and at least one exercise.', 'Ajoute un nom et un exercice.', 'أضف اسماً وتمريناً واحداً على الأقل.'),
            });
            return;
          }
          createMutation.mutate({
            name: name.trim(),
            description: description.trim(),
            isPublic: false,
            exercises: picked.map((p) => ({
              exerciseId: p.exerciseId,
              restSeconds: p.restSeconds,
              notes: '',
              targetSets: Array.from({ length: p.setsCount }, () => ({
                weightKg: p.weightKg,
                reps: p.reps,
                setType: 'normal' as const,
              })),
            })),
          });
        }}
        fullWidth
      />
    </ScreenContainer>
  );
}
