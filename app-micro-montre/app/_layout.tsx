import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { T } from '../src/theme';

export default function Disposition() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: T.fond },
          headerTintColor: T.texte,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: T.fond },
        }}>
        <Stack.Screen name="index" options={{ title: 'Micro Montre' }} />
        <Stack.Screen name="diagnostic" options={{ title: 'Diagnostic audio' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
