import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import { Chip } from '@material-ui/core';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import { getCorrectionNotices, getNotices, listRegistrations } from 'src/services/vehicleInspectionRecordService';
import { waitingForApproval } from './registrationNotices';

// Dispatched after an acknowledge/receive so every notification badge reloads its count.
export const PLAN_NOTICE_CHANGED_EVENT = 'vehicle-inspection-plan-notice-changed';

/** Menu badge with a count loaded on every page change and after a notice action. */
export function NoticeCountBadge({
  className, load, describe, style
}) {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  const [refresh, setRefresh] = useState(0);
  useAutoRefresh(() => setRefresh((value) => value + 1));

  useEffect(() => {
    const bump = () => setRefresh((value) => value + 1);
    window.addEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
    return () => window.removeEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    let active = true;
    // a failed count only hides the badge; the page itself reports errors
    load()
      .then((value) => active && setCount(value))
      .catch(() => active && setCount(0));
    return () => { active = false; };
  }, [load, pathname, refresh]);

  if (!count) return null;
  return (
    <Chip className={className} style={style} size="small" color="secondary" label={count} aria-label={describe(count)} />
  );
}

NoticeCountBadge.propTypes = {
  className: PropTypes.string,
  load: PropTypes.func.isRequired,
  describe: PropTypes.func.isRequired,
  style: PropTypes.objectOf(PropTypes.string)
};
NoticeCountBadge.defaultProps = { className: undefined, style: undefined };

export const loadPlanNoticeCount = () => getNotices().then((data) => data.pendingCount);
export const loadCorrectionNoticeCount = () => (
  getCorrectionNotices().then((data) => data.pendingCount)
);
export const loadRegistrationNoticeCount = () => (
  listRegistrations(true).then((rows) => rows.length)
);
export const loadApprovalCount = () => (
  listRegistrations().then((rows) => waitingForApproval(rows).length)
);

/** Appointments of the user's factories that nobody has acknowledged yet. */
export default function PlanNoticeBadge({ className }) {
  return (
    <NoticeCountBadge
      className={className}
      load={loadPlanNoticeCount}
      describe={(count) => `แผนตรวจรถที่ยังไม่รับทราบ ${count} นัด`}
    />
  );
}

PlanNoticeBadge.propTypes = { className: PropTypes.string };
PlanNoticeBadge.defaultProps = { className: undefined };

/** Correction notices of the user's factories that nobody has acknowledged yet. */
export function CorrectionNoticeBadge({ className }) {
  return (
    <NoticeCountBadge
      className={className}
      load={loadCorrectionNoticeCount}
      describe={(count) => `รายการแก้ไขรถที่ยังไม่รับทราบ ${count} รายการ`}
    />
  );
}

CorrectionNoticeBadge.propTypes = { className: PropTypes.string };
CorrectionNoticeBadge.defaultProps = { className: undefined };

/** Accepted subcontract vehicles that AdminHR has not entered yet. */
export function RegistrationNoticeBadge({ className }) {
  return (
    <NoticeCountBadge
      className={className}
      load={loadRegistrationNoticeCount}
      describe={(count) => `รถร่วมใหม่รอ HR บันทึก ${count} คัน`}
    />
  );
}

RegistrationNoticeBadge.propTypes = { className: PropTypes.string };
RegistrationNoticeBadge.defaultProps = { className: undefined };
