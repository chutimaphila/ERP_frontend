import React from 'react';
import PropTypes from 'prop-types';
import { listPaymentRequests } from 'src/services/paymentRequestService';
import { NoticeCountBadge, PLAN_NOTICE_CHANGED_EVENT } from 'src/views/vehicleInspection/PlanNoticeBadge';

// every menu badge reloads its count on the same event
export const PAYMENT_REQUEST_CHANGED_EVENT = PLAN_NOTICE_CHANGED_EVENT;

const loadCount = async () => (
  (await listPaymentRequests()).requests.filter(({ todo }) => todo).length
);

/** Requests that wait for this user, the same ones as the "ต้องดำเนินการ" tab. */
function PaymentRequestBadge({ className }) {
  return (
    <NoticeCountBadge
      className={className}
      load={loadCount}
      describe={(count) => `ใบเบิกเงินที่ต้องดำเนินการ ${count} ใบ`}
    />
  );
}

PaymentRequestBadge.propTypes = { className: PropTypes.string };
PaymentRequestBadge.defaultProps = { className: undefined };

export default PaymentRequestBadge;
