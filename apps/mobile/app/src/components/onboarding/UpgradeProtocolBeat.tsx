import React from 'react';
import { View } from 'react-native';
import type { OptimizerPreferences } from '../../stores/authStore';
import type { PercentUpgradeProtocol } from '../../utils/percentOptimizer';
import type { LocalePick } from '../../utils/tierPresentation';
import { PercentProtocolView } from '../rank/PercentProtocolView';
import { AppButton } from '../ui';

export function UpgradeProtocolBeat({
  protocol,
  prefs,
  onPatchPrefs,
  onSaveProtocol,
  onStartGuestSession,
  l,
}: {
  protocol: PercentUpgradeProtocol;
  prefs: OptimizerPreferences;
  onPatchPrefs: (partial: Partial<OptimizerPreferences>) => void;
  onSaveProtocol: () => void;
  onStartGuestSession: () => void;
  l: LocalePick;
}) {
  return (
    <>
      <PercentProtocolView protocol={protocol} prefs={prefs} onPatchPrefs={onPatchPrefs} />

      <View style={{ gap: 10, paddingBottom: 12 }}>
        <AppButton
          title={l('Save My Protocol', 'Sauvegarder mon plan', 'حفظ خطتي')}
          size="lg"
          fullWidth
          pill
          onPress={onSaveProtocol}
        />
        <AppButton
          title={l('Start #1 Session Now', 'Lancer la séance #1', 'ابدأ الجلسة الأولى الآن')}
          variant="secondary"
          size="md"
          fullWidth
          pill
          onPress={onStartGuestSession}
        />
      </View>
    </>
  );
}
