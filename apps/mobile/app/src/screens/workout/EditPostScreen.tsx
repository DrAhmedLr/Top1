import React, { useEffect, useState } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { trpc } from '../../api/trpc';
import {
  AppButton,
  AppCard,
  AppInput,
  ScreenContainer,
  StackHeader,
  useAppAlert,
} from '../../components/ui';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MainStackParamList } from '../../navigation/types';

export function EditPostScreen() {
  const { l } = useLocale();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<MainStackParamList, 'EditPost'>>();
  const { postId } = route.params;
  const { showAlert } = useAppAlert();
  const utils = trpc.useUtils();

  const postQuery = trpc.post.getById.useQuery({ id: postId });
  const post = postQuery.data;

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!post) return;
    setTitle(post.title);
    setNotes((post as { notes?: string }).notes ?? '');
  }, [post]);

  const editPost = trpc.post.editPost.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.post.myHistory.invalidate(),
        utils.post.getById.invalidate({ id: postId }),
      ]);
      navigation.goBack();
    },
    onError: (err) => {
      showAlert({ title: l('Update Failed', 'Échec', 'فشل التحديث'), message: err.message });
    },
  });

  return (
    <ScreenContainer scroll>
      <StackHeader
        title={l('Edit Workout', 'Modifier la séance', 'تعديل التمرين')}
        subtitle={l('Private to your training log', 'Privé dans ton journal', 'خاص في سجل تمارينك')}
      />

      <AppCard style={{ gap: 12 }}>
        <AppInput
          label={l('Title', 'Titre', 'العنوان')}
          value={title}
          onChangeText={setTitle}
        />
        <AppInput
          label={l('Private Notes', 'Notes privées', 'ملاحظات خاصة')}
          value={notes}
          onChangeText={setNotes}
          multiline
        />
      </AppCard>

      <AppButton
        title={l('Save Changes', 'Enregistrer', 'حفظ التغييرات')}
        loading={editPost.isPending}
        onPress={() => {
          if (!title.trim()) return;
          editPost.mutate({
            id: postId,
            title: title.trim(),
            notes: notes.trim(),
            visibility: 'private',
          });
        }}
        fullWidth
      />
    </ScreenContainer>
  );
}
