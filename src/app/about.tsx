import { Bell, Coins, FileJson, Lock } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { APP_NAME, APP_TAGLINE } from '@/constants/defaults';
import { APP_VERSION } from '@/constants/version';
import { spacing } from '@/theme/tokens';

export default function About() {
  return (
    <Screen>
      <View style={styles.hero}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.icon}
          accessibilityIgnoresInvertColors
        />
        <View style={styles.titles}>
          <AppText variant="title1" accessibilityRole="header">
            {APP_NAME}
          </AppText>
          <AppText tone="secondary">{APP_TAGLINE}</AppText>
          <AppText variant="footnote" tone="secondary">
            Version {APP_VERSION}
          </AppText>
        </View>
      </View>
      <ListGroup separatorInset={spacing.md + 21 + spacing.sm}>
        <ListRow
          icon={Lock}
          title="Private by design"
          subtitle="No account, no server, no analytics. Your data stays on this iPhone."
        />
        <ListRow
          icon={Coins}
          title="Honest totals"
          subtitle="Each currency is totalled on its own, with no guessed exchange rates."
        />
        <ListRow
          icon={Bell}
          title="Local reminders"
          subtitle="Renewal reminders are scheduled by your iPhone itself."
        />
        <ListRow
          icon={FileJson}
          title="Portable backups"
          subtitle="Export everything as a JSON file whenever you like."
        />
      </ListGroup>
      <AppText variant="footnote" tone="secondary" align="center">
        Service names belong to their owners. SubTrack isn’t affiliated with them.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.md },
  icon: { width: 104, height: 104, borderRadius: 24, borderCurve: 'continuous' },
  titles: { alignItems: 'center', gap: spacing.xxs },
});
