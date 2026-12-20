import React from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatDuration, formatWeight } from '@apexlift/shared';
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
import { useTheme } from '../../theme/ThemeProvider';
import { RADII } from '../../theme/tokens';

export function PostDetailScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { l } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, 'PostDetail'>>();
  const { postId } = route.params;
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const user = useAuthStore((s) => s.user);
  const unit = user?.unitWeight ?? 'kg';

  const postQuery = trpc.post.getById.useQuery({ id: postId });
  const deletePost = trpc.post.delete.useMutation({
    onSuccess: () => {
      void utils.post.myHistory.invalidate();
      void utils.post.getPreviousSets.invalidate();
      void utils.top1.getOverview.invalidate();
      void utils.physiology.getBodyReport.invalidate();
      void utils.gamification.getWeeklyReport.invalidate();
      void utils.duel.listMine.invalidate();
      void utils.user.me.invalidate();
      navigation.goBack();
    },
    onError: (err) => showAlert({ title: l('Delete failed', 'Suppression impossible', 'فشل الحذف'), message: err.message }),
  });

  const post = postQuery.data;
  const isOwner = post?.userId === user?.id;

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={post?.title ?? l('Workout Log', 'Séance', 'سجل التمرين')}
        subtitle={post?.completedAt.slice(0, 10)}
      />

      {post ? (
        <>
          <AppCard style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <AppText size="lg" weight="black" tone="constant">
                {formatDuration(post.durationSeconds)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Duration', 'Durée', 'المدة')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="lg" weight="black">
                {formatWeight(post.totalVolumeKg, unit)}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Volume', 'Volume', 'الحجم')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText size="lg" weight="black" tone="check">
                {post.totalSets}
              </AppText>
              <AppText size="xsm" tone="sub">
                {l('Sets', 'Séries', 'مجموعات')}
              </AppText>
            </View>
          </AppCard>

          {(post as { notes?: string }).notes ? (
            <AppCard style={{ gap: 4 }}>
              <AppText size="xxsm" weight="bold" tone="sub">
                {l('PRIVATE NOTES', 'NOTES PRIVÉES', 'ملاحظات خاصة')}
              </AppText>
              <AppText size="sm">{(post as { notes?: string }).notes}</AppText>
            </AppCard>
          ) : null}

          <View style={{ gap: 10 }}>
            {post.exercises.map((ex) => (
              <AppCard key={ex.id} style={{ gap: 8 }}>
                <AppText size="md" weight="bold">
                  {ex.exerciseName}
                </AppText>
                {ex.sets.map((s, idx) => (
                  <View
                    key={s.id}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: RADII.input,
                      backgroundColor: c.thirdBg,
                    }}
                  >
                    <AppText size="xsm" tone="sub">
                      {l('Set', 'Série', 'مج')} {idx + 1}
                    </AppText>
                    <AppText size="sm" weight="bold">
                      {s.durationSeconds
                        ? `${s.durationSeconds}s`
                        : `${formatWeight(s.weightKg, unit)} × ${s.reps}`}
                      {s.isPr ? ' · PR' : ''}
                    </AppText>
                  </View>
                ))}
              </AppCard>
            ))}
          </View>

          {isOwner ? (
            <View style={{ gap: 8 }}>
              <AppButton
                title={l('Edit Title & Notes', 'Modifier titre & notes', 'تعديل العنوان والملاحظات')}
                variant="secondary"
                onPress={() => navigation.navigate('EditPost', { postId: post.id })}
                fullWidth
              />
              <AppButton
                title={l('Delete Workout', 'Supprimer la séance', 'حذف التمرين')}
                variant="danger"
                loading={deletePost.isPending}
                onPress={() =>
                  showAlert({
                    title: l('Delete permanently?', 'Supprimer définitivement ?', 'حذف نهائي؟'),
                    message: l(
                      'Removes this session and recalculates your stats.',
                      'Supprime cette séance et recalcule tes repères.',
                      'سيتم حذف الجلسة وإعادة حساب أرقامك.'
                    ),
                    actions: [
                      { label: l('Cancel', 'Annuler', 'إلغاء'), variant: 'secondary' },
                      {
                        label: l('Delete', 'Supprimer', 'حذف'),
                        variant: 'danger',
                        onPress: () => deletePost.mutate({ id: post.id }),
                      },
                    ],
                  })
                }
                fullWidth
              />
            </View>
          ) : null}
        </>
      ) : null}
    </ScreenContainer>
  );
}
