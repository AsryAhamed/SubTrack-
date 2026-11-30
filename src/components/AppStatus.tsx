/** Full-screen states: loading, unreadable data, and unexpected crashes. */
import type { ErrorBoundaryProps } from 'expo-router';
import { TriangleAlert } from 'lucide-react-native';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/providers/AppDataProvider';
import { confirm } from '@/services/dialog';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

/** Covers the navigator until stored data is ready. */
export function AppStatusOverlay() {
  const { load, retryLoad, resetDamagedData } = useAppData();
  const { colors } = useTheme();
  if (load.phase === 'ready') return null;

  const reset = async () => {
    const confirmed = await confirm({
      title: 'Start with an empty list?',
      message:
        'The unreadable data is kept as a recovery copy inside the app. You can then import a backup.',
      confirmLabel: 'Start Fresh',
      destructive: true,
    });
    if (confirmed) await resetDamagedData();
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}>
      {load.phase === 'loading' ? (
        <ActivityIndicator size="large" color={colors.accent} accessibilityLabel="Loading" />
      ) : (
        <EmptyState
          icon={TriangleAlert}
          title="Couldn’t open your data"
          message={load.message}
          action={{ label: 'Try Again', onPress: retryLoad, testID: 'error-retry' }}
          secondaryAction={
            load.damaged ? { label: 'Start Fresh', onPress: reset, testID: 'error-reset' } : undefined
          }
        />
      )}
    </View>
  );
}

function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.crash}
    >
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong"
        message={`Your saved data is untouched. ${error.message}`}
        action={{ label: 'Try Again', onPress: retry }}
      />
    </ScrollView>
  );
}

/** Renders outside the app's providers, so it brings its own theme. */
export function AppErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <ThemeProvider preference="system">
      <CrashScreen {...props} />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center' },
  crash: { flexGrow: 1, justifyContent: 'center' },
});
