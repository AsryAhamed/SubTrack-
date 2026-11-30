/** The export, import and clear flows behind the Settings screen. */
import { useState } from 'react';

import { useAppData } from '@/providers/AppDataProvider';
import { pickBackupFile, shareBackupFile } from '@/services/backupFile';
import { choose, confirm, notify } from '@/services/dialog';
import { haptics } from '@/services/haptics';
import { backupFileName, parseBackup, type ImportMode } from '@/storage';
import { plural } from '@/utils/labels';

export function useBackup() {
  const { subscriptions, today, exportBackup, importBackup, clearAllData } = useAppData();
  const [busy, setBusy] = useState<'export' | 'import' | 'clear' | null>(null);

  const run = async (kind: NonNullable<typeof busy>, failure: string, task: () => Promise<void>) => {
    setBusy(kind);
    try {
      await task();
    } catch (error) {
      haptics.error();
      notify(failure, error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,

    exportData: () =>
      run('export', 'Export failed', async () => {
        await shareBackupFile(backupFileName(today), await exportBackup());
      }),

    importData: () =>
      run('import', 'Import failed', async () => {
        const text = await pickBackupFile();
        if (text === null) return;

        const parsed = parseBackup(text);
        if (!parsed.ok) {
          haptics.error();
          notify('Import failed', parsed.error);
          return;
        }

        const { backup } = parsed;
        const found = plural(backup.subscriptions.length, 'subscription');
        const skipped =
          backup.skipped > 0
            ? ` ${plural(backup.skipped, 'invalid or duplicate record')} will be skipped.`
            : '';
        const mode = await choose<ImportMode>({
          title: 'Import backup',
          message: `This file has ${found}.${skipped}`,
          choices: [
            { label: 'Merge with Current Data', value: 'merge' },
            { label: 'Replace All Data', value: 'replace', destructive: true },
          ],
        });
        if (!mode) return;
        if (mode === 'replace' && subscriptions.length > 0) {
          const confirmed = await confirm({
            title: 'Replace everything?',
            message: `Your current ${plural(subscriptions.length, 'subscription')} and settings will be overwritten.`,
            confirmLabel: 'Replace',
            destructive: true,
          });
          if (!confirmed) return;
        }

        const result = await importBackup(backup, mode);
        haptics.success();
        notify(
          'Import complete',
          mode === 'replace'
            ? `Restored ${plural(result.added, 'subscription')}.`
            : `${result.added} added, ${result.updated} updated, ${result.unchanged} left unchanged.`,
        );
      }),

    async clearData() {
      const confirmed = await confirm({
        title: 'Clear all data?',
        message:
          'Every subscription, its history, your settings and scheduled reminders will be removed from this iPhone. This can’t be undone, so export a backup first if you may want it.',
        confirmLabel: 'Clear Everything',
        destructive: true,
      });
      if (!confirmed) return;
      await run('clear', 'Couldn’t clear data', async () => {
        await clearAllData();
        haptics.success();
        notify('Data cleared', 'SubTrack is back to a fresh start.');
      });
    },
  };
}
