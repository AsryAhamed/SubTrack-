import { CircleAlert, Search, X } from 'lucide-react-native';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, radius, spacing, typography } from '@/theme/tokens';

import { AppText } from './AppText';

export const KEYBOARD_ACCESSORY_ID = 'subtrack-keyboard-done';

/** A "Done" bar for keyboards without a return key. Render once per screen. */
export function KeyboardDoneBar() {
  const { colors } = useTheme();
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_ACCESSORY_ID}>
      <View
        style={[styles.accessory, { backgroundColor: colors.surface, borderColor: colors.separator }]}
      >
        <Pressable accessibilityRole="button" onPress={Keyboard.dismiss} style={styles.done}>
          <AppText tone="accent" weight="600">
            Done
          </AppText>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

export function FieldError({ message }: { message?: string }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View style={styles.error} accessibilityLiveRegion="polite">
      <CircleAlert size={15} color={colors.danger} style={styles.errorIcon} />
      <AppText variant="footnote" tone="danger" style={styles.flex}>
        {message}
      </AppText>
    </View>
  );
}

type Props = TextInputProps & {
  label: string;
  error?: string;
  /** Text shown inside the box before the input, e.g. a currency symbol. */
  prefix?: string;
};

export function TextField({ label, error, prefix, style, multiline, ...rest }: Props) {
  const { colors, isDark } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="subheadline" tone="secondary" weight="600">
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          multiline && styles.multilineBox,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : 'transparent' },
        ]}
      >
        {prefix ? <AppText tone="secondary">{prefix.trim()}</AppText> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.accent}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          multiline={multiline}
          maxFontSizeMultiplier={1.8}
          style={[styles.input, { color: colors.text }, multiline && styles.multiline, style]}
          {...rest}
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: colors.fill }]}>
      <Search size={18} color={colors.textSecondary} />
      <TextInput
        testID="search-input"
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        keyboardAppearance={isDark ? 'dark' : 'light'}
        returnKeyType="search"
        autoCorrect={false}
        maxFontSizeMultiplier={1.6}
        style={[styles.input, { color: colors.text }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={14}
          onPress={() => onChangeText('')}
        >
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: spacing.xs },
  box: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  multilineBox: { alignItems: 'flex-start' },
  input: {
    flex: 1,
    // Let the input shrink beside a prefix.
    minWidth: 0,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.sm,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  search: {
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  error: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  errorIcon: { marginTop: 2 },
  accessory: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  done: { minHeight: TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.lg },
});
