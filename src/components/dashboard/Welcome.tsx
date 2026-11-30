/** First-run screen: what the app does, and the two ways to begin. */
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ServiceIcon } from '@/components/subscriptions/ServiceIcon';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { APP_TAGLINE } from '@/constants/defaults';
import { spacing } from '@/theme/tokens';

const TILES = [
  { glyph: 'cloud', color: '#1F7AD6', size: 56, rotate: '-14deg', lift: 14 },
  { glyph: 'audio', color: '#14833B', size: 68, rotate: '-7deg', lift: 3 },
  { glyph: 'repeat', color: '#4A41C9', size: 88, rotate: '0deg', lift: -6 },
  { glyph: 'play', color: '#D9002B', size: 68, rotate: '7deg', lift: 3 },
  { glyph: 'sparkles', color: '#0D7F63', size: 56, rotate: '14deg', lift: 14 },
];

export function Welcome({
  onAdd,
  onLoadDemo,
  loadingDemo,
}: {
  onAdd: () => void;
  onLoadDemo: () => void;
  loadingDemo: boolean;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.fan}>
        {TILES.map((tile, index) => (
          <View
            key={tile.glyph}
            style={{
              marginHorizontal: -5,
              zIndex: 3 - Math.abs(index - 2),
              transform: [{ translateY: tile.lift }, { rotate: tile.rotate }],
            }}
          >
            <ServiceIcon icon={tile} name="" size={tile.size} />
          </View>
        ))}
      </View>
      <View style={styles.text}>
        <AppText variant="title1" align="center" accessibilityRole="header">
          {APP_TAGLINE}
        </AppText>
        <AppText tone="secondary" align="center">
          Add what you pay for to see what it costs and when it renews. Everything stays on this
          iPhone.
        </AppText>
      </View>
      <View style={styles.actions}>
        <Button testID="welcome-add" label="Add Subscription" icon={Plus} onPress={onAdd} />
        <Button
          testID="welcome-demo"
          variant="plain"
          label="Explore with Sample Data"
          loading={loadingDemo}
          onPress={onLoadDemo}
        />
        <AppText variant="footnote" tone="secondary" align="center">
          Samples can be removed at any time.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl, paddingTop: spacing.xxl },
  fan: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: 110 },
  text: { gap: spacing.sm, alignSelf: 'center', maxWidth: 360, paddingHorizontal: spacing.xs },
  actions: { gap: spacing.xs, alignSelf: 'center', width: '100%', maxWidth: 360 },
});
