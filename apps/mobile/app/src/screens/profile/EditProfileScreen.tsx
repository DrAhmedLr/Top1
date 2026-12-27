import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { kgToLbs, lbsToKg, type RankingSex, type WeightUnit } from '@top1/shared/client';
import { trpc } from '../../api/trpc';
import { HapticRulerInput } from '../../components/inputs';
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  ScreenContainer,
  SegmentedControl,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../theme/ThemeProvider';
import { hexToRgba, RADII } from '../../theme/tokens';
import { type WorkspaceEquipment } from '../../utils/tierPresentation';

const GEAR_CHOICES: Array<{ id: WorkspaceEquipment; label: [string, string, string] }> = [
  { id: 'none', label: ['Bodyweight', 'Poids corps', 'وزن الجسم'] },
  { id: 'pullup_bar', label: ['Bar', 'Barre traction', 'بار عقلة'] },
  { id: 'dumbbells', label: ['Dumbbells', 'Haltères', 'دمبل'] },
  { id: 'barbell', label: ['Barbell', 'Barre', 'بار'] },
  { id: 'machines', label: ['Machines', 'Machines', 'أجهزة'] },
  { id: 'outdoor', label: ['Track', 'Extérieur', 'خارجي'] },
];

export function EditProfileScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation();
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const overviewQuery = trpc.top1.getOverview.useQuery();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [unitWeight, setUnitWeight] = useState<WeightUnit>(user?.unitWeight ?? 'kg');
  const [rankingSex, setRankingSex] = useState<RankingSex>(user?.rankingSex ?? 'Male');
  const [age, setAge] = useState(user?.age ?? 25);
  const [bwDisplay, setBwDisplay] = useState(
    Math.round(
      (user?.unitWeight ?? 'kg') === 'lbs'
        ? kgToLbs(user?.bodyweightKg ?? 75)
        : (user?.bodyweightKg ?? 75)
    )
  );
  const [weeklyGoal, setWeeklyGoal] = useState(user?.weeklyWorkoutGoal ?? 4);
  const [equipment, setEquipment] = useState<WorkspaceEquipment[]>(['barbell', 'dumbbells', 'pullup_bar']);
  const [eqHydrated, setEqHydrated] = useState(false);

  useEffect(() => {
    if (eqHydrated || !overviewQuery.data?.savedEquipment) return;
    setEquipment(overviewQuery.data.savedEquipment as WorkspaceEquipment[]);
    setEqHydrated(true);
  }, [eqHydrated, overviewQuery.data?.savedEquipment]);

  const updateProfile = trpc.user.updateProfile.useMutation();
  const updateWorkspace = trpc.top1.updateWorkspace.useMutation();

  const toggleGear = (id: WorkspaceEquipment) => {
    setEquipment((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleSave = async () => {
    const bwKg = unitWeight === 'lbs' ? lbsToKg(bwDisplay) : bwDisplay;
    try {
      const [updated] = await Promise.all([
        updateProfile.mutateAsync({
          displayName: displayName.trim() || user?.displayName || 'Athlete',
          rankingSex,
          unitWeight,
          unitMeasure: unitWeight === 'lbs' ? 'in' : 'cm',
          age: Math.max(14, Math.min(99, age)),
          bodyweightKg: Math.max(35, Math.min(250, Number(bwKg.toFixed(1)))),
          weeklyWorkoutGoal: weeklyGoal,
        }),
        updateWorkspace.mutateAsync({
          equipment,
          days: weeklyGoal,
        }),
      ]);
      setUser(updated);
      void utils.top1.getOverview.invalidate();
      void utils.top1.listMetrics.invalidate();
      void utils.gamification.getWeeklyReport.invalidate();
      navigation.goBack();
    } catch (err) {
      showAlert({
        title: l('Error', 'Erreur', 'خطأ'),
        message: err instanceof Error ? err.message : 'Error',
      });
    }
  };

  return (
    <ScreenContainer scroll contentStyle={{ maxWidth: 520, alignSelf: 'center', width: '100%' }}>
      <StackHeader
        title={l('Profile', 'Profil', 'الملف')}
        onBack={() => navigation.goBack()}
      />

      <AppCard style={{ gap: 18 }}>
        <AppInput
          label={l('Name', 'Prénom', 'الاسم')}
          value={displayName}
          onChangeText={setDisplayName}
        />

        <SegmentedControl
          value={rankingSex}
          onChange={setRankingSex}
          options={[
            { label: l('Male', 'Homme', 'ذكر'), value: 'Male' },
            { label: l('Female', 'Femme', 'أنثى'), value: 'Female' },
          ]}
        />

        <SegmentedControl
          value={unitWeight}
          onChange={(next) => {
            if (next === unitWeight) return;
            const converted = next === 'lbs' ? Math.round(kgToLbs(bwDisplay)) : Math.round(lbsToKg(bwDisplay));
            setBwDisplay(converted);
            setUnitWeight(next);
          }}
          options={[
            { label: 'kg', value: 'kg' },
            { label: 'lbs', value: 'lbs' },
          ]}
        />

        <HapticRulerInput
          label={l('Bodyweight', 'Poids', 'الوزن')}
          value={bwDisplay}
          min={unitWeight === 'lbs' ? 80 : 35}
          max={unitWeight === 'lbs' ? 440 : 200}
          step={1}
          unit={unitWeight}
          onChange={setBwDisplay}
        />

        {/* Compact Age Stepper */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText size="sm" weight="bold" tone="sub">
            {l('Age', 'Âge', 'العمر')}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              onPress={() => setAge((a) => Math.max(14, a - 1))}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c.thirdBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText size="lg" weight="bold">−</AppText>
            </Pressable>
            <AppText size="lg" weight="black" tabular style={{ minWidth: 34, textAlign: 'center' }}>
              {age}
            </AppText>
            <Pressable
              onPress={() => setAge((a) => Math.min(99, a + 1))}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c.thirdBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText size="lg" weight="bold">+</AppText>
            </Pressable>
          </View>
        </View>

        {/* Weekly Days */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[2, 3, 4, 5, 6].map((d) => {
            const active = weeklyGoal === d;
            return (
              <Pressable
                key={d}
                onPress={() => setWeeklyGoal(d)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  alignItems: 'center',
                  backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  borderWidth: 1,
                  borderColor: active ? c.constant : 'transparent',
                }}
              >
                <AppText size="sm" weight="bold" tone={active ? 'constant' : 'default'} tabular>
                  {d}d
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Equipment */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GEAR_CHOICES.map((g) => {
            const active = equipment.includes(g.id);
            return (
              <Pressable
                key={g.id}
                onPress={() => toggleGear(g.id)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: RADII.pill,
                  backgroundColor: active ? hexToRgba(c.check, 0.18) : c.thirdBg,
                }}
              >
                <AppText size="xsm" weight="bold" tone={active ? 'check' : 'sub'}>
                  {l(...g.label)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppButton
          title={l('Save', 'Enregistrer', 'حفظ')}
          size="lg"
          pill
          loading={updateProfile.isPending || updateWorkspace.isPending}
          onPress={() => void handleSave()}
          fullWidth
        />
      </AppCard>
    </ScreenContainer>
  );
}
