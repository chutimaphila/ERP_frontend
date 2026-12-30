import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  CircularProgress, InputAdornment, Paper, TextField, makeStyles
} from '@material-ui/core';
import SearchIcon from '@material-ui/icons/Search';
import { fetchExtraDrivers } from 'src/services/extraLinkService';
import { thaiDate } from '../TripManagementView/tripRows';

const useStyles = makeStyles((theme) => ({
  root: { position: 'relative' },
  list: {
    position: 'absolute', left: 0, right: 0, zIndex: 5, marginTop: 2, maxHeight: 300, overflowY: 'auto'
  },
  row: {
    display: 'block',
    width: '100%',
    textAlign: 'left',
    border: 0,
    borderBottom: '1px solid #E2E8F0',
    background: '#FFFFFF',
    padding: theme.spacing(1, 1.5),
    cursor: 'pointer',
    font: 'inherit',
    '&:hover, &:focus': { background: '#F5F3FF', outline: 'none' }
  },
  sub: { display: 'block', fontSize: 12, color: theme.palette.text.secondary },
  fresh: { color: '#6D28D9', fontWeight: 600 },
  none: { padding: theme.spacing(1, 1.5), fontSize: 13, color: theme.palette.text.secondary }
}));

/** "081-234-5678 · กสิกรไทย ···7890 · วิ่งล่าสุด 29 ธ.ค. 69 (AFT)" */
export function driverLine(driver) {
  return [
    driver.phone,
    driver.accountLast4 ? `${driver.bank} ···${driver.accountLast4}` : driver.bank,
    driver.lastDate ? `วิ่งล่าสุด ${thaiDate(driver.lastDate)}${driver.lastCompany ? ` (${driver.lastCompany})` : ''}` : null
  ].filter(Boolean).join(' · ');
}

/**
 * "คนขับที่เคยวิ่ง" (2026-12-30): search the outside drivers KPN DRIVER remembers from the payment
 * slips by name, plate or phone, and pick one. "+ คนขับใหม่" just closes the list.
 */
function DriverPicker({ onPick, disabled }) {
  const classes = useStyles();
  const mounted = useRef(true);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => () => {
    mounted.current = false;
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => {
      fetchExtraDrivers(q)
        .then((drivers) => {
          if (!mounted.current) return;
          setList(drivers.slice(0, 8));
          setFailed(false);
        })
        .catch(() => {
          if (mounted.current) setFailed(true);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, open]);

  const pick = (driver) => {
    setOpen(false);
    setQ('');
    onPick(driver);
  };

  return (
    <div className={classes.root}>
      <TextField
        fullWidth
        size="small"
        variant="outlined"
        label="คนขับที่เคยวิ่ง"
        placeholder="พิมพ์ชื่อ เบอร์ หรือทะเบียน"
        value={q}
        disabled={disabled}
        onChange={(event) => setQ(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => {
          if (mounted.current) setOpen(false);
        }, 200)}
        inputProps={{ maxLength: 100, autoComplete: 'off', 'aria-label': 'คนขับที่เคยวิ่ง' }}
        // eslint-disable-next-line react/jsx-no-duplicate-props
        InputProps={{
          startAdornment: (
            <InputAdornment position="start"><SearchIcon fontSize="small" color="action" /></InputAdornment>
          )
        }}
      />
      {open && (
        <Paper className={classes.list} elevation={6}>
          {list === null && !failed && (
            <div className={classes.none}><CircularProgress size={16} /></div>
          )}
          {failed && <div className={classes.none}>โหลดรายชื่อไม่สำเร็จ</div>}
          {list && list.length === 0 && !failed && (
            <div className={classes.none}>ยังไม่มีคนขับที่ตรงกัน</div>
          )}
          {list && list.map((driver) => (
            <button
              key={driver.id}
              type="button"
              className={classes.row}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(driver)}
            >
              <strong>{driver.name}</strong>
              {driver.plate ? ` · ${driver.plate}` : ''}
              <span className={classes.sub}>{driverLine(driver)}</span>
            </button>
          ))}
          <button type="button" className={`${classes.row} ${classes.fresh}`} onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen(false)}>
            + คนขับใหม่ (พิมพ์เอง)
          </button>
        </Paper>
      )}
    </div>
  );
}

DriverPicker.propTypes = {
  onPick: PropTypes.func.isRequired,
  disabled: PropTypes.bool
};

DriverPicker.defaultProps = {
  disabled: false
};

export default DriverPicker;
