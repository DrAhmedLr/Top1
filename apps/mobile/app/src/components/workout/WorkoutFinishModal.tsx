import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ActiveWorkoutExercise } from '../../stores/workoutStore';
import { useTheme } from '../../theme/ThemeProvider';
import type { LocalePick } from '../../utils/tierPresentation';
import { AppButton, AppModal, AppText } from '../ui';
import { SUPERSET_GROUPS } from './WorkoutExerciseCard';

interface WorkoutFinishModalProps {
  menuEx: ActiveWorkoutExercise | null;
  menuExIdx: number;
  exercises: ActiveWorkoutExercise[];
  reorderOpen: boolean;
  l: LocalePick;
  onCloseMenu: () => void;
  onCloseReorder: () => void;
  onOpenPlateCalc: (target: { localExId: string; setId: string; weightKg: number }) => void;
  onOpenCableGuide: () => void;
  onSetSuperset: (exerciseId: string, group: string | null) => void;
  onOpenNotes: (exerciseId: string) => void;
  onMoveExercise: (exerciseId: string, delta: -1 | 1) => void;
  onDeleteSet: (exerciseId: string, setId: string) => void;
  onRemoveExercise: (exerciseId: string) => void;
}

export function WorkoutFinishModal({
  menuEx,
  menuExIdx,
  exercises,
  reorderOpen,
  l,
  onCloseMenu,
  onCloseReorder,
  onOpenPlateCalc,
  onOpenCableGuide,
  onSetSuperset,
  onOpenNotes,
  onMoveExercise,
  onDeleteSet,
  onRemoveExercise,
}: WorkoutFinishModalProps) {
  const { theme } = useTheme();
  const c = theme.colors;

  return (
    <>
      {/* Clean Exercise ••• Action Sheet */}
      <AppModal visible={Boolean(menuEx)} onClose={onCloseMenu} title={menuEx?.exerciseName}>
        {menuEx ? (
          <View style={{ gap: 8 }}>
            <AppButton
              label={l('Plate Calculator', 'Calculateur disques', 'حاسبة الأوزان')}
              variant="secondary"
              fullWidth
              onPress={() => {
                const first = menuEx.sets[0];
                onCloseMenu();
                if (first) {
                  onOpenPlateCalc({
                    localExId: menuEx.id,
                    setId: first.id,
                    weightKg: first.weightKg,
                  });
                }
              }}
            />
            <AppButton
              label={l('Cable Guide', 'Guide poulie', 'دليل الكابل')}
              variant="secondary"
              fullWidth
              onPress={() => {
                onCloseMenu();
                onOpenCableGuide();
              }}
            />
            <AppButton
              label={
                menuEx.supersetGroup
                  ? `${l('Superset', 'Superset', 'سوبر سيت')}: ${menuEx.supersetGroup}`
                  : l('Add Superset', 'Ajouter superset', 'سوبر سيت')
              }
              variant="secondary"
              fullWidth
              onPress={() => {
                const supIdx = menuEx.supersetGroup
                  ? SUPERSET_GROUPS.indexOf(menuEx.supersetGroup)
                  : -1;
                const nextIdx = (supIdx + 1) % (SUPERSET_GROUPS.length + 1);
                onSetSuperset(
                  menuEx.id,
                  nextIdx === SUPERSET_GROUPS.length ? null : SUPERSET_GROUPS[nextIdx]
                );
              }}
            />
            <AppButton
              label={l('Add Note', 'Ajouter une note', 'إضافة ملاحظة')}
              variant="secondary"
              fullWidth
              onPress={() => {
                onOpenNotes(menuEx.id);
                onCloseMenu();
              }}
            />
            {menuExIdx > 0 ? (
              <AppButton
                label={l('Move Up', 'Monter', 'تحريك لأعلى')}
                variant="secondary"
                fullWidth
                onPress={() => {
                  onMoveExercise(menuEx.id, -1);
                  onCloseMenu();
                }}
              />
            ) : null}
            {menuExIdx >= 0 && menuExIdx < exercises.length - 1 ? (
              <AppButton
                label={l('Move Down', 'Descendre', 'تحريك لأسفل')}
                variant="secondary"
                fullWidth
                onPress={() => {
                  onMoveExercise(menuEx.id, 1);
                  onCloseMenu();
                }}
              />
            ) : null}
            {menuEx.sets.length > 1 ? (
              <AppButton
                label={l('Remove Last Set', 'Retirer dernière série', 'حذف آخر مجموعة')}
                variant="secondary"
                fullWidth
                onPress={() => {
                  onDeleteSet(menuEx.id, menuEx.sets[menuEx.sets.length - 1].id);
                  onCloseMenu();
                }}
              />
            ) : null}
            <AppButton
              label={l('Remove Exercise', 'Supprimer', 'حذف التمرين')}
              variant="danger"
              fullWidth
              onPress={() => {
                onRemoveExercise(menuEx.id);
                onCloseMenu();
              }}
            />
          </View>
        ) : null}
      </AppModal>

      {/* Reorder Modal */}
      <AppModal
        visible={reorderOpen}
        onClose={onCloseReorder}
        title={l('Reorder', 'Réorganiser', 'ترتيب')}
      >
        <View style={{ gap: 8 }}>
          {exercises.map((ex, idx) => (
            <View
              key={ex.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                padding: 10,
                borderRadius: 12,
                backgroundColor: c.thirdBg,
              }}
            >
              <AppText size="sm" weight="bold" style={{ flex: 1 }} numberOfLines={1}>
                {idx + 1}. {ex.exerciseName}
              </AppText>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  disabled={idx === 0}
                  onPress={() => onMoveExercise(ex.id, -1)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: c.secondBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: idx === 0 ? 0.3 : 1,
                  }}
                >
                  <Ionicons name="arrow-up" size={15} color={c.text} />
                </Pressable>
                <Pressable
                  disabled={idx === exercises.length - 1}
                  onPress={() => onMoveExercise(ex.id, 1)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: c.secondBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: idx === exercises.length - 1 ? 0.3 : 1,
                  }}
                >
                  <Ionicons name="arrow-down" size={15} color={c.text} />
                </Pressable>
              </View>
            </View>
          ))}
          <AppButton
            label={l('Done', 'Terminé', 'تم')}
            onPress={onCloseReorder}
            fullWidth
            pill
          />
        </View>
      </AppModal>
    </>
  );
}
