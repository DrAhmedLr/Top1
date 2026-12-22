import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { ExerciseDetailScreen } from '../screens/workout/ExerciseDetailScreen';
import { ExerciseLibraryScreen } from '../screens/workout/ExerciseLibraryScreen';
import { NewExerciseScreen } from '../screens/workout/NewExerciseScreen';
import { NewPresetScreen } from '../screens/workout/NewPresetScreen';
import { PresetDetailScreen } from '../screens/workout/PresetDetailScreen';
import { SaveWorkoutScreen } from '../screens/workout/SaveWorkoutScreen';
import { WorkoutGeneratorScreen } from '../screens/workout/WorkoutGeneratorScreen';
import { CoachHubScreen } from '../screens/workout/CoachHubScreen';
import { BenchmarkLabScreen } from '../screens/rank/BenchmarkLabScreen';
import { BodygraphScreen } from '../screens/rank/BodygraphScreen';
import { PostDetailScreen } from '../screens/workout/PostDetailScreen';
import { EditPostScreen } from '../screens/workout/EditPostScreen';
import { ProfileTabScreen } from '../screens/shell/ProfileTabScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { BottomNavTabs } from './BottomNavTabs';
import type { MainStackParamList } from './types';

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainNavigator() {
  const { theme } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      <Stack.Navigator
        initialRouteName="BottomNavTabs"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="BottomNavTabs" component={BottomNavTabs} />

        {/* Core Workout Engine */}
        <Stack.Screen name="ExerciseLibrary" component={ExerciseLibraryScreen} />
        <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
        <Stack.Screen name="NewExercise" component={NewExerciseScreen} />
        <Stack.Screen name="NewPreset" component={NewPresetScreen} />
        <Stack.Screen name="PresetDetail" component={PresetDetailScreen} />
        <Stack.Screen name="SaveWorkout" component={SaveWorkoutScreen} />
        <Stack.Screen name="WorkoutGenerator" component={WorkoutGeneratorScreen} />

        {/* Progress, Benchmarks & Adaptive Coach */}
        <Stack.Screen name="Bodygraph" component={BodygraphScreen} />
        <Stack.Screen name="BenchmarkLab" component={BenchmarkLabScreen} />
        <Stack.Screen name="CoachHub" component={CoachHubScreen} />

        {/* Private Logs */}
        <Stack.Screen name="PostDetail" component={PostDetailScreen} />
        <Stack.Screen name="EditPost" component={EditPostScreen} />

        {/* Settings & Privacy */}
        <Stack.Screen name="ProfileSettings" component={ProfileTabScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      </Stack.Navigator>
    </View>
  );
}
