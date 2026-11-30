import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';

import { SubscriptionFormScreen } from '@/components/subscriptions/form/SubscriptionFormScreen';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { useAppData } from '@/providers/AppDataProvider';

export default function EditSubscription() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { subscriptions } = useAppData();
  const subscription = subscriptions.find((sub) => sub.id === id);

  if (!subscription) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit Subscription' }} />
        <EmptyState
          icon={SearchX}
          title="Subscription not found"
          message="It may have been deleted."
          action={{ label: 'Go to Home', onPress: () => router.dismissTo('/') }}
        />
      </Screen>
    );
  }
  return <SubscriptionFormScreen key={subscription.id} existing={subscription} />;
}
