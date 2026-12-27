import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { EQUIPMENT_TYPES, RANKED_MUSCLE_GROUPS } from '@top1/shared/client';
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

export function NewExerciseScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState<string>('Barbell');
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>(['Upper Chest']);
  const [instructions, setInstructions] = useState('');

  const createMutation = trpc.exercise.create.useMutation({
    onSuccess: () => {
      void utils.exercise.list.invalidate();
      navigation.goBack();
    },
    onError: (err) => {
      showAlert({ title: l('Error', 'Erreur', 'خطأ'), message: err.message });
    },
  });

  const toggleMuscle = (m: string) => {
    setSelectedMuscles((prev) =>
      prev.includes(m)
        ? prev.length > 1
          ? prev.filter((x) => x !== m)
          : prev
        : [...prev, m]
    );
  };

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('New Exercise', 'Nouvel exercice', 'تمرين جديد')}
        subtitle={l('Private to your library', 'Disponible dans toutes tes séances', 'متاح في جميع تمارينك')}
      />

      <AppCard style={{ gap: 14 }}>
        <AppInput
          label={l('Name', 'Nom', 'الاسم')}
          placeholder={l('e.g. Deficit Pendlay Row', 'ex. Rowing Pendlay', 'مثال: سحب بار')}
          value={name}
          onChangeText={setName}
        />

        <View style={{ gap: 6 }}>
          <AppText size="xsm" weight="bold" tone="sub">
            {l('Equipment', 'Matériel', 'المعدات')}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {EQUIPMENT_TYPES.map((eq) => {
              const active = equipment === eq;
              return (
                <Pressable
                  key={eq}
                  onPress={() => setEquipment(eq)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                    borderWidth: 1,
                    borderColor: active ? c.constant : 'transparent',
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'default'}>
                    {eq}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: 6 }}>
          <AppText size="xsm" weight="bold" tone="sub">
            {l('Primary Muscles', 'Muscles principaux', 'العضلات الأساسية')} ({selectedMuscles.length})
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {RANKED_MUSCLE_GROUPS.map((m) => {
              const active = selectedMuscles.includes(m);
              return (
                <Pressable
                  key={m}
                  onPress={() => toggleMuscle(m)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                    borderWidth: 1,
                    borderColor: active ? c.constant : 'transparent',
                  }}
                >
                  <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'default'}>
                    {m}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <AppInput
          label={l('Cues / Notes', 'Notes', 'ملاحظات')}
          multiline
          value={instructions}
          onChangeText={setInstructions}
        />
      </AppCard>

      <AppButton
        title={l('Save Exercise', 'Enregistrer', 'حفظ التمرين')}
        loading={createMutation.isPending}
        onPress={() => {
          if (name.trim().length < 2) {
            showAlert({
              title: l('Name required', 'Nom requis', 'الاسم مطلوب'),
              message: l('Enter at least 2 characters.', 'Au moins 2 caractères.', 'أدخل حرفين على الأقل.'),
            });
            return;
          }
          createMutation.mutate({
            name: name.trim(),
            equipment,
            inputType: equipment === 'Bodyweight' ? 'bodyweight_reps' : 'weight_reps',
            primaryMuscles: selectedMuscles,
            secondaryMuscles: [],
            instructions: instructions.trim(),
          });
        }}
        fullWidth
      />
    </ScreenContainer>
  );
}
