import { useState } from 'react';

import { useAppData } from '@/providers/AppDataProvider';
import { confirm, notify } from '@/services/dialog';
import { haptics } from '@/services/haptics';
import { plural } from '@/utils/labels';

/** Adding and removing sample data, always at the user's request. */
export function useDemoData() {
  const { subscriptions, loadDemoData, removeDemoData } = useAppData();
  const [busy, setBusy] = useState(false);
  const demoCount = subscriptions.filter((sub) => sub.isDemo).length;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      haptics.error();
      notify('Sample data', error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    demoCount,

    load: () =>
      run(async () => {
        const added = await loadDemoData();
        if (added === 0) {
          notify('Nothing to add', 'You already track every service in the sample set.');
        } else {
          haptics.success();
        }
      }),

    async remove() {
      const confirmed = await confirm({
        title: 'Remove sample data?',
        message: `This deletes ${plural(demoCount, 'sample subscription')}. Anything you added or edited stays.`,
        confirmLabel: 'Remove',
        destructive: true,
      });
      if (confirmed) {
        await run(async () => {
          await removeDemoData();
          haptics.success();
        });
      }
    },
  };
}
