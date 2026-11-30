/**
 * The app's storage service. Screens and providers import from here only.
 *
 * Save / retrieve / update / delete → `subscriptionStorage`
 * Settings                          → `settingsStorage`
 * Export / import / clear           → `backup`
 * Data validation                   → `@/utils/validation`
 */
export { StorageError } from './jsonStore';
export {
  deleteDemoSubscriptions,
  deleteSubscription,
  getSubscriptions,
  loadSubscriptions,
  replaceSubscriptions,
  resetDamagedSubscriptions,
  saveSubscription,
  saveSubscriptions,
  updateSubscription,
} from './subscriptionStorage';
export { getSettings, saveSettings } from './settingsStorage';
export {
  backupFileName,
  clearAllData,
  exportBackup,
  importBackup,
  parseBackup,
  type ImportMode,
  type MergeResult,
  type ParsedBackup,
} from './backup';
export { validateRecord, validateRecords, sanitizeSettings } from '@/utils/validation';
