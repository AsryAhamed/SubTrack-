import { router } from 'expo-router';

import { Section } from '@/components/ui/Card';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { CURRENCIES } from '@/constants/currencies';
import { useAppData } from '@/providers/AppDataProvider';
import { notify } from '@/services/dialog';
import { haptics } from '@/services/haptics';
import { CURRENCY_CODES } from '@/types';

export default function DefaultCurrency() {
  const { settings, updateSettings } = useAppData();

  return (
    <Screen>
      <Section footer="Each subscription keeps its own currency. Totals are shown separately for each one; exchange-rate conversion isn’t part of this version.">
        <ListGroup>
          {CURRENCY_CODES.map((code) => (
            <ListRow
              key={code}
              testID={`currency-option-${code}`}
              title={CURRENCIES[code].name}
              subtitle={`${code} · ${CURRENCIES[code].symbol.trim()}`}
              checked={settings.primaryCurrency === code}
              onPress={async () => {
                try {
                  await updateSettings({ primaryCurrency: code });
                  haptics.selection();
                  if (router.canGoBack()) router.back();
                } catch (error) {
                  notify('Couldn’t save', error instanceof Error ? error.message : undefined);
                }
              }}
            />
          ))}
        </ListGroup>
      </Section>
    </Screen>
  );
}
