import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  FormControlLabel, Switch, Typography, withStyles
} from '@material-ui/core';
import { closeRound, openRound } from 'src/services/vehicleInspectionRecordService';
import useInspectionSession from './useInspectionSession';

// MUI v4 Switch only has primary/secondary colors: open is green, closed stays grey
const GreenSwitch = withStyles((theme) => ({
  switchBase: {
    '&$checked': { color: theme.palette.success.main },
    '&$checked + $track': { backgroundColor: theme.palette.success.main, opacity: 0.5 }
  },
  checked: {},
  track: {}
}))(Switch);

/** Open/closed switch for a round; calls the API, then onChanged (reload). Errors go to onError. */
function RoundStatusSwitch({
  roundId, open, onChanged, onError
}) {
  const { csrfToken } = useInspectionSession();
  const [busy, setBusy] = useState(false);

  const toggle = async (event) => {
    const next = event.target.checked;
    setBusy(true);
    onError('');
    try {
      await (next ? openRound : closeRound)(roundId, csrfToken);
      onChanged();
    } catch (error) {
      onError(error.status === 403 ? 'บัญชีนี้ไม่มีสิทธิ์เปิดหรือปิดรอบ' : 'เปลี่ยนสถานะรอบไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormControlLabel
      control={<GreenSwitch checked={open} disabled={busy} onChange={toggle} />}
      label={(
        <Typography variant="body2" style={{ fontWeight: 700, color: open ? '#2e7d32' : '#757575' }}>
          {open ? 'เปิดรับผลตรวจ' : 'ปิดรอบ'}
        </Typography>
      )}
    />
  );
}

RoundStatusSwitch.propTypes = {
  roundId: PropTypes.number.isRequired,
  open: PropTypes.bool.isRequired,
  onChanged: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired
};

export default RoundStatusSwitch;
