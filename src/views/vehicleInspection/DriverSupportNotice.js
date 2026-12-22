import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert } from '@material-ui/lab';
import { getDriverSupportStatus } from 'src/services/vehicleInspectionRecordService';

// One request per page load: the setting only changes with a Backend .env change.
let statusRequest = null;

/** True only when the Backend sends notices to Driver Support; false while loading or on error. */
export function useDriverSupportEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    if (!statusRequest) {
      statusRequest = getDriverSupportStatus()
        .then((data) => Boolean(data && data.enabled))
        .catch(() => { statusRequest = null; return false; });
    }
    statusRequest.then((value) => active && setEnabled(value));
    return () => { active = false; };
  }, []);
  return enabled;
}

/** Test seam: forget the cached status. */
export function resetDriverSupportStatus() {
  statusRequest = null;
}

/**
 * Red notice above the save button: saving a failed result (or a correction that now passes)
 * messages the vehicle's regular driver through Driver Support.
 */
export default function DriverSupportNotice({
  className, driverName, passed, unknownDriver
}) {
  const enabled = useDriverSupportEnabled();
  if (!enabled) return null;
  const message = passed
    ? 'ระบบจะส่งข้อความแจ้งว่ารายการแก้ไขเรียบร้อยแล้ว'
    : 'ระบบจะส่งข้อความแจ้งเตือนรายการแก้ไข';
  return (
    <Alert className={className} severity="error" variant="outlined" data-testid="driver-support-notice">
      {unknownDriver && `เมื่อกดบันทึก ${message}ไปยังระบบ Driver Support ของ พขร. ประจำรถคันนี้`}
      {!unknownDriver && (driverName
        ? `เมื่อกดบันทึกผลการตรวจ ${message}ไปยังระบบ Driver Support ของ พขร. ${driverName}`
        : 'รถคันนี้ไม่มี พขร. ประจำรถ ระบบจะไม่ส่งข้อความไปยัง Driver Support')}
    </Alert>
  );
}

DriverSupportNotice.propTypes = {
  className: PropTypes.string,
  driverName: PropTypes.string,
  passed: PropTypes.bool,
  // the correction dialog does not load the driver: the server finds the regular driver on save
  unknownDriver: PropTypes.bool
};
DriverSupportNotice.defaultProps = {
  className: undefined, driverName: null, passed: false, unknownDriver: false
};
