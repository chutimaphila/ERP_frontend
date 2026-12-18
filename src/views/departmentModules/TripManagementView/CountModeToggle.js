import React from 'react';
import PropTypes from 'prop-types';
import { Button, ButtonGroup } from '@material-ui/core';

/**
 * "นับตาม: วันกะ | วันที่ตามเวลา" (2026-12-18), shared by "จัดการเที่ยววิ่ง" and "สรุปเที่ยววิ่ง".
 * วันกะ: an out round before 12:00 belongs to the day before (the night shift that came in at
 * 20:00 goes home at 05:00 the next morning and is billed on the day it started).
 */
const MODES = [
  {
    value: 'shift',
    label: 'วันกะ',
    hint: 'รอบออกก่อน 12:00 (กะดึกกลับบ้าน) นับเป็นของวันก่อนหน้า ตามที่ลงบิล'
  },
  { value: 'date', label: 'วันที่ตามเวลา', hint: 'นับตามวันที่ของเวลารอบจริง' }
];

export default function CountModeToggle({ value, onChange, disabled }) {
  return (
    <ButtonGroup size="small" color="primary" aria-label="นับตาม" disabled={disabled}>
      {MODES.map((mode) => (
        <Button
          key={mode.value}
          title={mode.hint}
          variant={value === mode.value ? 'contained' : 'outlined'}
          aria-pressed={value === mode.value}
          onClick={() => onChange(mode.value)}
        >
          {`นับตาม${mode.label}`}
        </Button>
      ))}
    </ButtonGroup>
  );
}

CountModeToggle.propTypes = {
  value: PropTypes.oneOf(['shift', 'date']).isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool
};

CountModeToggle.defaultProps = {
  disabled: false
};
