import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import {
  deleteExtraDriver, extraLinkErrorCode, fetchExtraDrivers
} from 'src/services/extraLinkService';
import { thaiDate } from '../TripManagementView/tripRows';
import { errorText } from './extraRows';

const useStyles = makeStyles((theme) => ({
  muted: { fontSize: 13, color: theme.palette.text.secondary },
  sub: { display: 'block', fontSize: 12, color: theme.palette.text.secondary },
  empty: { padding: theme.spacing(3), textAlign: 'center', color: theme.palette.text.secondary },
  remove: { color: '#B91C1C', borderColor: '#FCA5A5' },
  danger: { background: '#DC2626', color: '#FFFFFF', '&:hover': { background: '#B91C1C' } }
}));

/**
 * "👥 คนขับที่เคยวิ่ง" (2026-12-30): the outside drivers KPN DRIVER remembers from the payment
 * slips, shared by every factory. OP can only search and delete here; a changed account is fixed
 * in the slip dialog. Deleting never touches the slips already made.
 */
function ExtraDriversDialog({ open, csrfToken, onClose }) {
  const classes = useStyles();
  const mounted = useRef(true);
  const [q, setQ] = useState('');
  const [drivers, setDrivers] = useState(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(null); // the driver whose delete waits for a yes
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    mounted.current = false;
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => {
      fetchExtraDrivers(q)
        .then((list) => {
          if (!mounted.current) return;
          setDrivers(list);
          setError('');
        })
        .catch((err) => {
          if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, open]);

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteExtraDriver(asking.id, csrfToken);
      if (!mounted.current) return;
      setDrivers((current) => (current || []).filter((driver) => driver.id !== asking.id));
      setAsking(null);
    } catch (err) {
      if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setAsking(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="md">
      {!asking && (
        <>
          <DialogTitle>คนขับที่เคยวิ่ง (รถเสริม)</DialogTitle>
          <DialogContent>
            <Typography className={classes.muted}>
              ระบบจำคนขับจากใบสรุปเที่ยวรถเสริม ใช้ได้ทุกโรง · เลขบัญชีเปลี่ยน แก้ตอนกด
              &quot;ทำใบสรุป&quot;
            </Typography>
            <Box mt={2} mb={1}>
              <TextField
                variant="outlined"
                size="small"
                fullWidth
                placeholder="ค้นหาชื่อ เบอร์ หรือทะเบียน"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                inputProps={{ maxLength: 100, 'aria-label': 'ค้นหาคนขับ' }}
                // eslint-disable-next-line react/jsx-no-duplicate-props
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  )
                }}
              />
            </Box>
            {error && <Box mb={1}><Alert severity="error">{error}</Alert></Box>}
            {drivers === null && !error && (
              <div className={classes.empty}><CircularProgress size={24} /></div>
            )}
            {drivers && drivers.length === 0 && (
              <div className={classes.empty}>ยังไม่มีคนขับที่ตรงกัน</div>
            )}
            {drivers && drivers.length > 0 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>ชื่อ · ทะเบียน</TableCell>
                      <TableCell>เบอร์โทร</TableCell>
                      <TableCell>บัญชี</TableCell>
                      <TableCell>วิ่งล่าสุด</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {drivers.map((driver) => (
                      <TableRow key={driver.id}>
                        <TableCell>
                          <strong>{driver.name}</strong>
                          {driver.plate && <span className={classes.sub}>{driver.plate}</span>}
                        </TableCell>
                        <TableCell>{driver.phone || '-'}</TableCell>
                        <TableCell>
                          {driver.accountLast4
                            ? `${driver.bank} ···${driver.accountLast4}`
                            : driver.bank}
                          {driver.hasBankBook && (
                            <span className={classes.sub}>มีสำเนาสมุดบัญชี</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {driver.lastDate ? thaiDate(driver.lastDate) : '-'}
                          {driver.lastCompany && (
                            <span className={classes.sub}>{driver.lastCompany}</span>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            className={classes.remove}
                            onClick={() => setAsking(driver)}
                            disabled={!csrfToken}
                          >
                            ลบ
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={close}>ปิด</Button>
          </DialogActions>
        </>
      )}
      {asking && (
        <>
          <DialogTitle>{`ลบ ${asking.name} ออกจากรายชื่อ?`}</DialogTitle>
          <DialogContent>
            <Typography>
              ครั้งหน้าต้องกรอกบัญชีใหม่ ใบสรุปที่ทำไปแล้วยังอยู่ครบ
            </Typography>
            {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAsking(null)} disabled={busy}>ยกเลิก</Button>
            <Button variant="contained" className={classes.danger} onClick={remove} disabled={busy}>
              {busy ? 'กำลังลบ…' : 'ลบ'}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

ExtraDriversDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  csrfToken: PropTypes.string,
  onClose: PropTypes.func.isRequired
};

ExtraDriversDialog.defaultProps = {
  csrfToken: null
};

export default ExtraDriversDialog;
