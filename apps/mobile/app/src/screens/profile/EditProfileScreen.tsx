import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { kgToLbs, lbsToKg, parseLocaleNumber, type RankingSex, type WeightUnit } from '@apexlift/shared';
import { trpc } from '../../api/trpc';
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
  { id: 'none', label: ['Bodyweight', 'Poids du corps', 'وزن الجسم'] },
  { id: 'pullup_bar', label: ['Pull-Up Bar', 'Barre traction', 'بار عقلة'] },
  { id: 'dumbbells', label: ['Dumbbells', 'Haltères', 'دمبل'] },
  { id: 'barbell', label: ['Barbell', 'Barre', 'بار'] },
  { id: 'machines', label: ['Machines / Cables', 'Machines / Poulies', 'أجهزة وكابلات'] },
  { id: 'outdoor', label: ['Outdoor / Track', 'Extérieur', 'خارجي / جري'] },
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
  const [age, setAge] = useState(String(user?.age ?? 25));
  const [bwInput, setBwInput] = useState(
    String(
      Math.round(
        (user?.unitWeight ?? 'kg') === 'lbs'
          ? kgToLbs(user?.bodyweightKg ?? 75)
          : (user?.bodyweightKg ?? 75)
      )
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
    const rawBw = parseLocaleNumber(bwInput) ?? 75;
    const bwKg = unitWeight === 'lbs' ? lbsToKg(rawBw) : rawBw;

    try {
      const [updated] = await Promise.all([
        updateProfile.mutateAsync({
          displayName: displayName.trim() || user?.displayName || 'Athlete',
          rankingSex,
          unitWeight,
          unitMeasure: unitWeight === 'lbs' ? 'in' : 'cm',
          age: Math.max(14, Math.min(99, parseInt(age, 10) || 25)),
          bodyweightKg: Math.max(35, Math.min(250, bwKg)),
          weeklyWorkoutGoal: weeklyGoal,
        }),
        updateWorkspace.mutateAsync({
          equipment,
          days: weeklyGoal,
        }),
      ]);
      setUser(updated);
      void utils.top1.getOverview.invalidate();
      void utils.gamification.getWeeklyReport.invalidate();
      showAlert({
        title: l('Saved', 'Enregistré', 'تم الحفظ'),
        message: l('Your profile and gear were updated.', 'Profil et matériel mis à jour.', 'تم تحديث ملفك ومعداتك.'),
      });
      navigation.goBack();
    } catch (err) {
      showAlert({
        title: l('Save Failed', 'Échec', 'فشل الحفظ'),
        message: err instanceof Error ? err.message : 'Error',
      });
    }
  };

  return (
    <ScreenContainer scroll contentStyle={{ maxWidth: 560, alignSelf: 'center', width: '100%' }}>
      <StackHeader
        title={l('Profile & Gear', 'Profil & matériel', 'الملف والمعدات')}
        onBack={() => navigation.goBack()}
      />

      <AppCard style={{ gap: 14 }}>
        <AppInput
          label={l('Name', 'Prénom / Nom', 'الاسم')}
          value={displayName}
          onChangeText={setDisplayName}
        />

        <SegmentedControl
          value={rankingSex}
          onChange={setRankingSex}
          options={[
            { label: l('Male Standards', 'Homme', 'ذكر'), value: 'Male' },
            { label: l('Female Standards', 'Femme', 'أنثى'), value: 'Female' },
          ]}
        />

        <SegmentedControl
          value={unitWeight}
          onChange={(next) => {
            if (next === unitWeight) return;
            const raw = parseLocaleNumber(bwInput) ?? 75;
            const converted = next === 'lbs' ? Math.round(kgToLbs(raw)) : Math.round(lbsToKg(raw));
            setBwInput(String(converted));
            setUnitWeight(next);
          }}
          options={[
            { label: 'kg', value: 'kg' },
            { label: 'lbs', value: 'lbs' },
          ]}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <AppInput
            label={l(`Bodyweight (${unitWeight})`, `Poids (${unitWeight})`, `الوزن (${unitWeight})`)}
            keyboardType="decimal-pad"
            value={bwInput}
            onChangeText={setBwInput}
            containerStyle={{ flex: 1 }}
          />
          <AppInput
            label={l('Age', 'Âge', 'العمر')}
            keyboardType="number-pad"
            value={age}
            onChangeText={setAge}
            containerStyle={{ flex: 1 }}
          />
        </View>

        <View style={{ gap: 6 }}>
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('WEEKLY SESSIONS TARGET', 'OBJECTIF HEBDOMADAIRE', 'الهدف الأسبوعي')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[2, 3, 4, 5, 6].map((d) => {
              const active = weeklyGoal === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setWeeklyGoal(d)}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: RADII.input,
                    alignItems: 'center',
                    backgroundColor: active ? hexToRgba(c.constant, 0.2) : c.thirdBg,
                  }}
                >
                  <AppText size="sm" weight="bold" tone={active ? 'constant' : 'default'}>
                    {d}d
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <AppText size="xxsm" weight="bold" tone="sub">
            {l('SAVED EQUIPMENT', 'MATÉRIEL ENREGISTRÉ', 'المعدات المحفوظة')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GEAR_CHOICES.map((g) => {
              const active = equipment.includes(g.id);
              return (
                <Pressable
                  key={g.id}
                  onPress={() => toggleGear(g.id)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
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
        </View>

        <AppButton
          title={l('Save Changes', 'Enregistrer', 'حفظ التغييرات')}
          loading={updateProfile.isPending || updateWorkspace.isPending}
          onPress={() => void handleSave()}
          fullWidth
        />
      </AppCard>
    </ScreenContainer>
  );
}
