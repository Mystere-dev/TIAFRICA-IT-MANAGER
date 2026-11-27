import { Stack, ThemeProvider, DefaultTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { initDatabase } from '@/database';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;

    initDatabase()
      .then(() => {
        if (active) setReady(true);
      })
      .catch((error: unknown) => {
        if (active) {
          setDatabaseError(error instanceof Error ? error.message : String(error));
        }
      })
      .finally(() => {
        if (active) void SplashScreen.hideAsync();
      });

    return () => {
      active = false;
    };
  }, []);

  if (databaseError) {
    return (
      <View style={styles.errorPage}>
        <Text style={styles.errorTitle}>Impossible de démarrer l’application</Text>
        <Text style={styles.errorMessage}>La base de données n’a pas pu être initialisée.</Text>
        <Text selectable style={styles.errorDetails}>
          {databaseError}
        </Text>
      </View>
    );
  }

  if (!ready) return null;
  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="tabs" />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  errorPage: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f1f5f9' },
  errorTitle: { color: '#b91c1c', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  errorMessage: { color: '#334155', marginBottom: 8 },
  errorDetails: { color: '#64748b' },
});
