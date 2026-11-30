/** Confirmed, reported versions of the actions that change a subscription. */
import { router } from 'expo-router';
import { useState } from 'react';

import { useAppData } from '@/providers/AppDataProvider';
import { confirm, notify } from '@/services/dialog';
import { haptics } from '@/services/haptics';
import type { Subscription } from '@/types';

export function useSubscriptionActions() {
  const { pause, resume, cancel, remove } = useAppData();
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<void>, failure: string) => {
    setBusy(true);
    try {
      await task();
      haptics.success();
    } catch (error) {
      haptics.error();
      notify(failure, error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,

    pause: (sub: Subscription) =>
      run(() => pause(sub.id), 'Couldn’t pause'),

    resume: (sub: Subscription) =>
      run(() => resume(sub.id), 'Couldn’t resume'),

    async cancel(sub: Subscription) {
      const confirmed = await confirm({
        title: `Cancel ${sub.name}?`,
        message:
          'SubTrack stops counting it and sends no more reminders. This doesn’t cancel your plan with the provider, so do that on their site too.',
        confirmLabel: 'Mark as Cancelled',
        cancelLabel: 'Keep It',
        destructive: true,
      });
      if (confirmed) await run(() => cancel(sub.id), 'Couldn’t cancel');
    },

    async remove(sub: Subscription) {
      const confirmed = await confirm({
        title: `Delete ${sub.name}?`,
        message: 'Its details and payment history are removed from this iPhone. This can’t be undone.',
        confirmLabel: 'Delete',
        destructive: true,
      });
      if (!confirmed) return;
      await run(async () => {
        // Leave the screen first, so it never renders a missing subscription.
        if (router.canGoBack()) router.back();
        else router.replace('/');
        await remove(sub.id);
      }, 'Couldn’t delete');
    },
  };
}
