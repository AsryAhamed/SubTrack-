/** Native alerts and action sheets behind one small promise-based API. */
import { ActionSheetIOS, Alert, Platform } from 'react-native';

export function notify(title: string, message?: string): void {
  Alert.alert(title, message);
}

export function confirm(options: {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}): Promise<boolean> {
  const { title, message, confirmLabel, cancelLabel = 'Cancel', destructive } = options;
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export interface Choice<T> {
  label: string;
  value: T;
  destructive?: boolean;
}

/** An action sheet on iOS. Resolves `null` when dismissed. */
export function choose<T>(options: {
  title: string;
  message?: string;
  choices: Choice<T>[];
}): Promise<T | null> {
  const { title, message, choices } = options;
  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      const destructive = choices.findIndex((choice) => choice.destructive);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title,
          message,
          options: [...choices.map((choice) => choice.label), 'Cancel'],
          cancelButtonIndex: choices.length,
          destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
        },
        (index) => resolve(index < choices.length ? choices[index].value : null),
      );
      return;
    }
    Alert.alert(
      title,
      message,
      choices.map((choice) => ({ text: choice.label, onPress: () => resolve(choice.value) })),
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
