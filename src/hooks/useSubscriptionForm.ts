import { useState } from 'react';

import type { ServicePreset } from '@/constants/services';
import { useAppData } from '@/providers/AppDataProvider';
import type { Subscription } from '@/types';
import {
  applyDraftChange,
  draftFromSubscription,
  emptyDraft,
  suggestedNextDate,
} from '@/utils/formModel';
import { validateDraft, type DraftErrors, type SubscriptionDraft } from '@/utils/validation';

export function useSubscriptionForm(existing?: Subscription) {
  const { today, settings, subscriptions } = useAppData();
  const [initial] = useState(() =>
    existing ? draftFromSubscription(existing) : emptyDraft(today, settings),
  );
  const [draft, setDraft] = useState<SubscriptionDraft>(initial);
  const [nextIsManual, setNextIsManual] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const check = () => validateDraft(draft, { today, subscriptions, existing });

  // After the first save attempt, errors update as the user fixes them.
  const result = submitted ? check() : null;
  const errors: DraftErrors = result && !result.ok ? result.errors : {};

  const update = (patch: Partial<SubscriptionDraft>) => {
    const manual = nextIsManual || 'nextBillingDate' in patch;
    if (manual !== nextIsManual) setNextIsManual(manual);
    setDraft((current) => applyDraftChange(current, patch, { today, nextIsManual: manual }));
  };

  const suggestion = suggestedNextDate(draft, today);

  return {
    draft,
    errors,
    update,
    isDirty: JSON.stringify(draft) !== JSON.stringify(initial),
    /** The automatic renewal date, when the user has chosen a different one. */
    suggestion: suggestion && suggestion !== draft.nextBillingDate ? suggestion : null,
    useSuggestedDate() {
      if (!suggestion) return;
      setNextIsManual(false);
      setDraft((current) => ({ ...current, nextBillingDate: suggestion }));
    },
    applyPreset(preset: ServicePreset) {
      update({ name: preset.name, category: preset.category, icon: preset.icon });
    },
    /** Validates for saving and turns on live error messages. */
    submit() {
      setSubmitted(true);
      return check();
    },
  };
}

export type SubscriptionForm = ReturnType<typeof useSubscriptionForm>;
