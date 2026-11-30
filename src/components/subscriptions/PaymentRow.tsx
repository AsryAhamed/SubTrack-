import { router } from 'expo-router';

import { ListRow } from '@/components/ui/ListGroup';
import type { ISODate } from '@/types';
import { formatDateFriendly, relativeDayLabel } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import type { Payment } from '@/utils/upcoming';

import { ServiceIcon } from './ServiceIcon';

/** One renewal in a list. Opens the subscription it belongs to. */
export function PaymentRow({
  payment,
  today,
  showDate,
}: {
  payment: Payment;
  today: ISODate;
  /** Include the date in the subtitle, for lists that aren't grouped by day. */
  showDate?: boolean;
}) {
  const { subscription, date, paid } = payment;
  const trialEnd = !paid && subscription.trialEndDate === date;
  const detail = showDate
    ? `${relativeDayLabel(date, today)} · ${formatDateFriendly(date, today)}`
    : trialEnd
      ? 'Free trial ends, first charge'
      : paid
        ? 'Paid'
        : subscription.category;

  return (
    <ListRow
      testID={`payment-row-${subscription.name}`}
      leading={<ServiceIcon icon={subscription.icon} name={subscription.name} size={38} />}
      title={subscription.name}
      subtitle={showDate && trialEnd ? `${detail} · trial ends` : detail}
      value={formatMoney(payment.amount, payment.currency)}
      onPress={() =>
        router.push({ pathname: '/subscription/[id]', params: { id: subscription.id } })
      }
    />
  );
}

/** Separator inset that lines up with the text beside a 38pt icon. */
export const PAYMENT_ROW_INSET = 16 + 38 + 12;
