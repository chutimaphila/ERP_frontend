import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import { Chip } from '@material-ui/core';
import { getNotices } from 'src/services/vehicleInspectionRecordService';

export const PLAN_NOTICE_CHANGED_EVENT = 'vehicle-inspection-plan-notice-changed';

/** Menu badge: appointments of the user's factories that nobody has acknowledged yet. */
export default function PlanNoticeBadge({ className }) {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const bump = () => setRefresh((value) => value + 1);
    window.addEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
    return () => window.removeEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    let active = true;
    // a failed count only hides the badge; the page itself reports errors
    getNotices()
      .then((data) => active && setCount(data.pendingCount))
      .catch(() => active && setCount(0));
    return () => { active = false; };
  }, [pathname, refresh]);

  if (!count) return null;
  return (
    <Chip
      className={className}
      size="small"
      color="secondary"
      label={count}
      aria-label={`แผนตรวจรถที่ยังไม่รับทราบ ${count} นัด`}
    />
  );
}

PlanNoticeBadge.propTypes = { className: PropTypes.string };
PlanNoticeBadge.defaultProps = { className: undefined };
