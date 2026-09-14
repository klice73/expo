import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FournisseurBoutique } from '../src/store';
import { T } from '../src/theme';

export default function DispositionRacine() {
  return (
    <SafeAreaProvider>
      <FournisseurBoutique>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: T.fond },
            headerTintColor: T.texte,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: T.fond },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="apercu" options={{ title: 'Apercu de la page' }} />
          <Stack.Screen name="publier" options={{ title: 'Publier gratuitement' }} />
        </Stack>
      </FournisseurBoutique>
    </SafeAreaProvider>
  );
}
