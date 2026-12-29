import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment';
import MomentUtils from '@date-io/moment';
import EventIcon from '@material-ui/icons/Event';
import { KeyboardDatePicker, MuiPickersUtilsProvider } from '@material-ui/pickers';

const KINDS = {
  date: { iso: 'YYYY-MM-DD', shown: 'DD/MM/YYYY', hint: 'วว/ดด/ปปปป' },
  month: {
    iso: 'YYYY-MM', shown: 'MM/YYYY', hint: 'ดด/ปปปป', views: ['year', 'month'], openTo: 'month'
  }
};

/**
 * Date field that reads day/month/year (C.E.) on every machine; a native date input follows
 * the browser language. Same contract as the native one: value and onChange's
 * event.target.value are YYYY-MM-DD (YYYY-MM for a month), or '' while incomplete.
 */
export default function DateField({
  type, value, onChange, inputProps: { min, max, ...inputProps },
  error, helperText, variant, ...props
}) {
  const kind = KINDS[type];
  const parse = (text) => {
    const parsed = moment(text || '', kind.iso, true);
    return parsed.isValid() ? parsed : null;
  };
  const [date, setDate] = useState(() => parse(value));
  const known = useRef(value);
  const inputRef = useRef(null);

  // Follow the owner's value, but keep half-typed text whose '' it was just told about.
  useEffect(() => {
    if (value !== known.current) setDate(parse(value));
    known.current = value;
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const iso = date && date.isValid() ? date.format(kind.iso) : '';
  let problem = '';
  if (date && !iso) problem = `กรอกเป็น ${kind.hint} (ค.ศ.)`;
  else if (iso && min && iso < min) problem = `ต้องไม่ก่อน ${parse(min).format(kind.shown)}`;
  else if (iso && max && iso > max) problem = `ต้องไม่หลัง ${parse(max).format(kind.shown)}`;

  // Forms that rely on the browser's own check still refuse to submit.
  useEffect(() => {
    if (inputRef.current) inputRef.current.setCustomValidity(problem);
  }, [problem]);

  const change = (next) => {
    setDate(next);
    const text = next && next.isValid() ? next.format(kind.iso) : '';
    known.current = text;
    onChange({ target: { value: text } });
  };

  return (
    <MuiPickersUtilsProvider utils={MomentUtils}>
      <KeyboardDatePicker
        {...props}
        autoOk
        disableToolbar
        variant="inline"
        inputVariant={variant}
        format={kind.shown}
        views={kind.views}
        openTo={kind.openTo}
        placeholder={kind.hint}
        value={date}
        onChange={change}
        minDate={min ? parse(min) : undefined}
        maxDate={max ? parse(max) : undefined}
        error={Boolean(error || problem)}
        helperText={problem || helperText}
        // the picker overwrites its own inputRef prop, so the ref goes here
        inputProps={{ inputMode: 'numeric', ...inputProps, ref: inputRef }}
        keyboardIcon={<EventIcon fontSize="small" />}
        KeyboardButtonProps={{ 'aria-label': 'เลือกจากปฏิทิน', size: 'small' }}
      />
    </MuiPickersUtilsProvider>
  );
}

DateField.propTypes = {
  type: PropTypes.oneOf(['date', 'month']),
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  inputProps: PropTypes.object,
  error: PropTypes.bool,
  helperText: PropTypes.node,
  variant: PropTypes.string
};
DateField.defaultProps = {
  type: 'date', value: '', inputProps: {}, error: false, helperText: undefined, variant: 'standard'
};
