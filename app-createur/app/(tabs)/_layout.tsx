import { Tabs } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';

import { T } from '../../src/theme';

function Icone({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
}

export default function DispositionOnglets() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: T.fond },
        headerTintColor: T.texte,
        tabBarActiveTintColor: T.accent,
        tabBarInactiveTintColor: T.texteDoux,
        tabBarStyle: { backgroundColor: T.carte, borderTopColor: T.bord },
        sceneStyle: { backgroundColor: T.fond },
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Boutique',
          tabBarIcon: ({ focused }) => <Icone emoji="🏪" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="produits"
        options={{
          title: 'Produits',
          tabBarIcon: ({ focused }) => <Icone emoji="📦" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ focused }) => <Icone emoji="📅" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ focused }) => <Icone emoji="✉️" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="suivi"
        options={{
          title: 'Suivi',
          tabBarIcon: ({ focused }) => <Icone emoji="📈" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
