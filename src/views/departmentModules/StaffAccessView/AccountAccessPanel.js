import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, Card, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  accountStaffErrorMessage, listAccountStaff, saveAccountDuties, transferAccountWork
} from 'src/services/paymentRequestService';
import { canManageOpAccess } from 'src/utils/permissions';

const DUTIES = [
  { id: 'review', label: 'ตรวจทานใบเบิกเงิน', hint: 'ดูและแก้ใบเบิกทุกแผนกก่อนส่งให้อนุมัติ' },
  { id: 'pay', label: 'ผู้เตรียมจ่าย', hint: 'ถูกเลือกให้ทำจ่ายตอนอนุมัติ' },
  { id: 'spending', label: 'ดูยอดรวมรายจ่าย', hint: 'รายเดือนและรายปีทุกแผนก ตั้งงบไม่ได้' }
];

const useStyles = makeStyles((theme) => ({
  table: {
    minWidth: 860,
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 }
  },
  small: {
    display: 'block', color: theme.palette.text.secondary, fontSize: 12, fontWeight: 400
  },
  transfer: { marginLeft: theme.spacing(1) }
}));

const sameDuties = (a, b) => a.length === b.length && a.every((duty) => b.includes(duty));

/** The Account tab: the duties of each person, and handing over the work of someone who leaves. */
function AccountAccessPanel() {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const csrfToken = useCsrfToken();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canManageOpAccess(user);

  const [people, setPeople] = useState(null);
  const [draft, setDraft] = useState({}); // userId -> duties being edited; absent = unchanged
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [from, setFrom] = useState(null); // whose work is being handed over
  const [toUserId, setToUserId] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const rows = await listAccountStaff();
      if (isMountedRef.current) setPeople(rows);
    } catch (err) {
      if (isMountedRef.current) setError(accountStaffErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const message = await work();
      if (!isMountedRef.current) return;
      setNotice(message);
      await load();
    } catch (err) {
      if (isMountedRef.current) setError(accountStaffErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const dutiesOf = (person) => draft[person.userId] || person.duties;
  const changed = (people || []).filter((person) => !sameDuties(dutiesOf(person), person.duties));
  const toggle = (person, duty) => {
    const duties = dutiesOf(person);
    setNotice('');
    setDraft({
      ...draft,
      [person.userId]: duties.includes(duty)
        ? duties.filter((id) => id !== duty) : duties.concat(duty)
    });
  };

  const save = () => run(async () => {
    for (let index = 0; index < changed.length; index += 1) {
      const { userId } = changed[index];
      const duties = draft[userId];
      // one at a time: what is saved must show as saved even when the next one fails
      // eslint-disable-next-line no-await-in-loop
      await saveAccountDuties({ userId, duties }, csrfToken);
      setPeople((rows) => rows.map((row) => (row.userId === userId ? { ...row, duties } : row)));
    }
    setDraft({});
    return 'บันทึกสิทธิ์แล้ว มีผลเมื่อเจ้าตัวโหลดหน้าใหม่';
  });

  const transfer = () => {
    const target = people.find(({ userId }) => userId === toUserId);
    const { userId, name } = from;
    setFrom(null);
    run(async () => {
      const body = { fromUserId: userId, toUserId };
      const { transferred } = await transferAccountWork(body, csrfToken);
      return `โอน ${transferred} ใบ จาก ${name} ให้ ${target.name} แล้ว`;
    });
  };

  if (profileReady && !allowed) {
    return <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน</Alert>;
  }

  const holds = (duty) => (people || []).some(({ inDepartment, duties }) => (
    inDepartment && duties.includes(duty)
  ));
  const receivers = from ? people.filter(({ userId, inDepartment, duties }) => (
    userId !== from.userId && inDepartment && duties.includes('pay')
  )) : [];

  return (
    <>
      <Box mb={2} display="flex" alignItems="center" justifyContent="space-between">
        <Typography color="textSecondary">หนึ่งคนมีได้หลายสิทธิ์ เมนูที่คนแผนก Account เห็นเหมือนกันไม่ต้องกำหนดที่นี่</Typography>
        <Button
          variant="contained"
          color="primary"
          style={{ flexShrink: 0, marginLeft: 16 }}
          startIcon={<SaveOutlinedIcon />}
          disabled={busy || changed.length === 0 || csrfToken === null}
          onClick={save}
        >
          บันทึก
        </Button>
      </Box>
      <div role="status">
        {error && (
          <Box mb={2}>
            <Alert
              severity="error"
              action={!people && <Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}
            >
              {error}
            </Alert>
          </Box>
        )}
        {notice && <Box mb={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
      </div>
      {!people && !error && <Box p={4} textAlign="center"><CircularProgress /></Box>}
      {people && people.length === 0 && <Alert severity="info">ไม่พบผู้ใช้งานแผนก Account</Alert>}
      {people && people.length > 0 && (
        <>
          {!holds('review') && (
            <Box mb={2}><Alert severity="warning">ยังไม่มีผู้ตรวจทาน ใบเบิกที่ส่งเข้ามาจะค้างอยู่ที่ขั้นรอบัญชีตรวจสอบ</Alert></Box>
          )}
          {!holds('pay') && (
            <Box mb={2}><Alert severity="warning">ยังไม่มีผู้เตรียมจ่าย จึงอนุมัติใบเบิกไม่ได้ เพราะไม่มีคนให้เลือก</Alert></Box>
          )}
          <Card>
            <TableContainer>
              <Table className={classes.table}>
                <TableHead>
                  <TableRow>
                    <TableCell>พนักงาน</TableCell>
                    {DUTIES.map(({ id, label, hint }) => (
                      <TableCell key={id}>
                        {label}
                        <span className={classes.small}>{hint}</span>
                      </TableCell>
                    ))}
                    <TableCell>ใบที่ยังไม่จ่าย</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {people.map((person) => (
                    <TableRow key={person.userId}>
                      <TableCell>
                        {person.name}
                        <span className={classes.small}>
                          {person.inDepartment ? person.position || '-' : 'ไม่ได้อยู่แผนก Account แล้ว'}
                        </span>
                      </TableCell>
                      {DUTIES.map(({ id, label }) => {
                        const on = dutiesOf(person).includes(id);
                        const mustTransfer = id === 'pay' && on && person.openRequests > 0;
                        return (
                          <TableCell key={id}>
                            <Checkbox
                              color="primary"
                              checked={on}
                              disabled={busy || !person.inDepartment || mustTransfer}
                              onChange={() => toggle(person, id)}
                              inputProps={{ 'aria-label': `${label} ${person.name}` }}
                            />
                            {mustTransfer && (
                              <span className={classes.small}>โอนงานก่อนจึงถอดได้</span>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell>
                        {`${person.openRequests} ใบ`}
                        {person.openRequests > 0 && (
                          <Button
                            className={classes.transfer}
                            size="small"
                            variant="outlined"
                            color="primary"
                            disabled={busy || csrfToken === null}
                            onClick={() => { setToUserId(''); setFrom(person); }}
                          >
                            โอนงาน
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </>
      )}
      {from && (
        <Dialog open onClose={() => setFrom(null)} fullWidth maxWidth="xs" aria-labelledby="transfer-title">
          <DialogTitle id="transfer-title">{`โอนงานของ ${from.name}`}</DialogTitle>
          <DialogContent>
            <Typography gutterBottom>{`ใบเบิกที่ยังไม่จ่ายทั้ง ${from.openRequests} ใบจะย้ายไปให้คนที่เลือก`}</Typography>
            {receivers.length === 0 ? (
              <Alert severity="info">ยังไม่มีคนอื่นที่เป็นผู้เตรียมจ่าย ให้สิทธิ์และบันทึกก่อน</Alert>
            ) : (
              <TextField
                select
                fullWidth
                variant="outlined"
                size="small"
                margin="dense"
                id="transfer-to"
                label="ผู้รับงาน"
                value={toUserId}
                onChange={(event) => setToUserId(event.target.value)}
              >
                {receivers.map(({ userId, name }) => (
                  <MenuItem key={userId} value={userId}>{name}</MenuItem>
                ))}
              </TextField>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setFrom(null)}>ยกเลิก</Button>
            <Button color="primary" variant="contained" disabled={!toUserId} onClick={transfer}>โอนงาน</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}

export default AccountAccessPanel;
