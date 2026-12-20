import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomTabBar } from '../components/ui';
import { HomeTabScreen } from '../screens/shell/HomeTabScreen';
import { RanksTabScreen } from '../screens/shell/RanksTabScreen';
import { WorkoutsTabScreen } from '../screens/shell/WorkoutsTabScreen';
import { useResponsiveLayout } from '../theme/useResponsiveLayout';
import type { BottomTabParamList } from './types';

const Tab = createBottomTabNavigator<BottomTabParamList>();

export function BottomNavTabs() {
  const { isDesktop } = useResponsiveLayout();

  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      tabBar={(props) => <BottomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
        tabBarPosition: isDesktop ? 'left' : 'bottom',
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeTabScreen} />
      <Tab.Screen name="WorkoutsTab" component={WorkoutsTabScreen} />
      <Tab.Screen name="RanksTab" component={RanksTabScreen} />
    </Tab.Navigator>
  );
}
