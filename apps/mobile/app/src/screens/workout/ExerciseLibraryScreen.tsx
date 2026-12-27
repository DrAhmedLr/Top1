import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EQUIPMENT_TYPES, RANKED_MUSCLE_GROUPS } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  StackHeader,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';

const MUSCLE_FILTERS = ['All', ...RANKED_MUSCLE_GROUPS];
const EQUIPMENT_FILTERS = ['All', ...EQUIPMENT_TYPES];
const PAGE_SIZE = 48;

export function ExerciseLibraryScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, 'ExerciseLibrary'>>();
  const mode = route.params?.mode ?? 'browse';

  const addExercise = useWorkoutStore((s) => s.addExercise);
  const openSheet = useWorkoutStore((s) => s.openSheet);

  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [equipment, setEquipment] = useState('All');
  const [customOnly, setCustomOnly] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedMap, setSelectedMap] = useState<
    Record<
      string,
      {
        id: string;
        name: string;
        equipment: string;
        primaryMuscles: string[];
        maleBaseFactor?: number;
        femaleBaseFactor?: number;
        includesBodyweight?: boolean;
      }
    >
  >({});

  const selectedList = Object.values(selectedMap);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [search, muscle, equipment, customOnly]);

  const listQuery = trpc.exercise.list.useQuery({
    search,
    muscle,
    equipment,
    customOnly,
  });

  const exercises = listQuery.data ?? [];
  const visibleExercises = exercises.slice(0, visibleLimit);
  const hasMore = exercises.length > visibleLimit;

  const toggleSelect = (ex: (typeof exercises)[number]) => {
    setSelectedMap((prev) => {
      if (prev[ex.id]) {
        const next = { ...prev };
        delete next[ex.id];
        return next;
      }
      return {
        ...prev,
        [ex.id]: {
          id: ex.id,
          name: ex.name,
          equipment: ex.equipment,
          primaryMuscles: ex.primaryMuscles,
          maleBaseFactor: ex.maleBaseFactor,
          femaleBaseFactor: ex.femaleBaseFactor,
          includesBodyweight: ex.includesBodyweight,
        },
      };
    });
  };

  const commitBatchAdd = () => {
    for (const ex of selectedList) {
      addExercise({
        exerciseId: ex.id,
        exerciseName: ex.name,
        equipment: ex.equipment,
        primaryMuscles: ex.primaryMuscles,
        maleBaseFactor: ex.maleBaseFactor,
        femaleBaseFactor: ex.femaleBaseFactor,
        includesBodyweight: ex.includesBodyweight,
        defaultWeightKg: ex.includesBodyweight ? 0 : 40,
      });
    }
    setSelectedMap({});
    navigation.goBack();
    openSheet();
  };

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={
          mode === 'addToWorkout'
            ? l('Add Exercise', 'Ajouter un exercice', 'إضافة تمرين')
            : l('Exercise Library', 'Bibliothèque d’exercices', 'مكتبة التمارين')
        }
        subtitle={`${exercises.length} ${l('movements', 'mouvements', 'تمارين')}`}
        right={
          <AppButton
            label={l('+ Custom', '+ Créer', '+ مخصص')}
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('NewExercise')}
          />
        }
      />

      <AppInput
        placeholder={l('Search bench, squat, cable, lats...', 'Rechercher couché, squat, dos...', 'ابحث عن تمرين...')}
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
        {MUSCLE_FILTERS.map((m) => {
          const active = muscle === m;
          return (
            <Pressable
              key={m}
              onPress={() => setMuscle(m)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: RADII.pill,
                backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.secondBg,
                borderWidth: 1,
                borderColor: active ? c.constant : c.thirdBg,
              }}
            >
              <AppText size="xsm" weight="bold" tone={active ? 'constant' : 'default'}>
                {m === 'All' ? l('All', 'Tous', 'الكل') : m}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
        <Pressable
          onPress={() => setCustomOnly((v) => !v)}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: RADII.pill,
            backgroundColor: customOnly ? hexToRgba(c.warning, 0.2) : c.secondBg,
            borderWidth: 1,
            borderColor: customOnly ? c.warning : c.thirdBg,
          }}
        >
          <AppText size="xsm" weight="bold" style={{ color: customOnly ? c.warning : c.subText }}>
            {l('Custom Only', 'Perso', 'مخصص فقط')}
          </AppText>
        </Pressable>
        {EQUIPMENT_FILTERS.map((eq) => {
          const active = equipment === eq;
          return (
            <Pressable
              key={eq}
              onPress={() => setEquipment(eq)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: RADII.pill,
                backgroundColor: active ? hexToRgba(c.constant, 0.18) : c.secondBg,
                borderWidth: 1,
                borderColor: active ? c.constant : c.thirdBg,
              }}
            >
              <AppText size="xsm" weight="medium" tone={active ? 'constant' : 'sub'}>
                {eq === 'All' ? l('All', 'Tous', 'الكل') : eq}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {mode === 'addToWorkout' && selectedList.length > 0 ? (
        <AppButton
          title={l(
            `Add ${selectedList.length} Selected`,
            `Ajouter (${selectedList.length})`,
            `إضافة (${selectedList.length})`
          )}
          onPress={commitBatchAdd}
          fullWidth
        />
      ) : null}

      <View style={{ gap: 8 }}>
        {visibleExercises.map((ex) => {
          const isPicked = Boolean(selectedMap[ex.id]);
          return (
            <AppCard key={ex.id} style={{ paddingVertical: 11 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable
                  onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: ex.id })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 11,
                      backgroundColor: hexToRgba(c.constant, 0.12),
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="barbell-outline" size={20} color={c.constant} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText size="md" weight="bold" numberOfLines={1}>
                      {ex.name}
                    </AppText>
                    <AppText size="xsm" tone="sub" numberOfLines={1}>
                      {ex.equipment} · {ex.primaryMuscles.join(', ')}
                    </AppText>
                  </View>
                </Pressable>

                {mode === 'addToWorkout' ? (
                  <Pressable
                    onPress={() => toggleSelect(ex)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: RADII.pill,
                      backgroundColor: isPicked ? c.check : c.thirdBg,
                    }}
                  >
                    <AppText size="xsm" weight="bold" style={{ color: isPicked ? '#08111D' : c.text }}>
                      {isPicked ? l('Added', 'Ajouté', 'أُضيف') : l('+ Add', '+ Ajouter', '+ إضافة')}
                    </AppText>
                  </Pressable>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={c.subText} />
                )}
              </View>
            </AppCard>
          );
        })}

        {hasMore ? (
          <AppButton
            title={l(
              `Load more (${exercises.length - visibleLimit} left)`,
              `Charger plus (${exercises.length - visibleLimit})`,
              `تحميل المزيد (${exercises.length - visibleLimit})`
            )}
            variant="secondary"
            onPress={() => setVisibleLimit((n) => n + PAGE_SIZE)}
          />
        ) : null}
      </View>
    </ScreenContainer>
  );
}
