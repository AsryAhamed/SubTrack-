/** Light tactile feedback. Failures are ignored: haptics are never essential. */
import * as Haptics from 'expo-haptics';

const quietly = (task: Promise<unknown>) => {
  task.catch(() => undefined);
};

export const haptics = {
  selection: () => quietly(Haptics.selectionAsync()),
  tap: () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
