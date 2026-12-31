import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, Card, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, InputAdornment, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import DeleteOutlinedIcon from '@material-ui/icons/DeleteOutlined';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  changeUserAccount, listUserAccounts, userAccountErrorMessage
} from 'src/services/paymentRequestService';
import { canManageOpAccess } from 'src/utils/permissions';
import { dateTimeText } from 'src/views/paymentRequest/paymentRequestUtils';

const DIRECTOR = 'Managing Director';

const useStyles = makeStyles((theme) => ({
  table: {
    minWidth: 900,
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 }
  },
  small: {
    display: 'block', color: theme.palette.text.secondary, fontSize: 12, fontWeight: 400
  }
}));

/** "ผู้ใช้งาน": department and position of every portal account, delete and restore. */
function UserAccountPanel() {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const csrfToken = useCsrfToken();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canManageOpAccess(user);

  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({}); // userId -> { role, position }
  const [search, setSearch] = useSessionState('staff-access.search', '');
  const [deleting, setDeleting] = useState(null);
  const [leaving, setLeaving] = useState(false); // asks before the own department changes
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const next = await listUserAccounts();
      if (isMountedRef.current) setData(next);
    } catch (err) {
      if (isMountedRef.current) setError(userAccountErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !busy && Object.keys(draft).length === 0);

  if (profileReady && !allowed) {
    return <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน</Alert>;
  }

  const users = data ? data.users : [];
  const chosen = (person) => draft[person.userId] || person;
  // the own account goes last: after it this page may be closed to the user
  const changed = users.filter((person) => (
    chosen(person).role !== person.role || chosen(person).position !== person.position
  )).sort((a, b) => Number(a.isSelf) - Number(b.isSelf));
  const self = changed.find((person) => person.isSelf && chosen(person).role !== person.role);
  const choose = (person, field, value) => {
    const { role, position } = chosen(person);
    setNotice('');
    setDraft({ ...draft, [person.userId]: { role, position, [field]: value } });
  };

  const run = async (work, message) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      const next = await listUserAccounts();
      if (!isMountedRef.current) return;
      setData(next);
      setNotice(message);
    } catch (err) {
      if (isMountedRef.current) setError(userAccountErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const save = () => run(async () => {
    setLeaving(false);
    for (let index = 0; index < changed.length; index += 1) {
      const { userId } = changed[index];
      const values = draft[userId];
      // one at a time: what is saved must show as saved even when the next one fails
      // eslint-disable-next-line no-await-in-loop
      await changeUserAccount({ action: 'update', userId, ...values }, csrfToken);
      setData((old) => ({
        ...old, users: old.users.map((row) => (row.userId === userId ? { ...row, ...values } : row))
      }));
    }
    setDraft({});
    if (self) window.location.reload(); // the menus and rights of this page follow the department
  }, 'บันทึกแล้ว มีผลทันที เจ้าตัวเห็นเมนูใหม่เมื่อโหลดหน้าใหม่');

  const remove = () => {
    const { userId, name, email } = deleting;
    setDeleting(null);
    run(async () => {
      await changeUserAccount({ action: 'delete', userId }, csrfToken);
      setDraft(({ [userId]: gone, ...rest }) => rest);
    }, `ลบบัญชี ${name || email} แล้ว กู้คืนได้จากรายการด้านล่าง`);
  };

  const restore = ({ logId, name, email }) => run(
    () => changeUserAccount({ action: 'restore', logId }, csrfToken),
    `กู้คืนบัญชี ${name || email} แล้ว`
  );

  const directors = users.filter(({ name, role }) => name && role === DIRECTOR);
  /** why this person must stay where they are; '' = may move or be deleted */
  const stayReason = (person) => {
    if (person.openRequests > 0) return `ถือใบเบิกที่ยังไม่จ่าย ${person.openRequests} ใบ ให้ General Manager เปลี่ยนผู้รับผิดชอบในใบก่อน`;
    if (directors.length === 1 && directors[0] === person) return 'ต้องมี Managing Director อย่างน้อย 1 คน';
    return '';
  };
  const words = search.trim().toLowerCase();
  const shown = users.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(words));

  const select = (person, field, label, options, disabled) => (
    <TextField
      select
      fullWidth
      variant="outlined"
      size="small"
      id={`${field}-${person.userId}`}
      SelectProps={{ SelectDisplayProps: { 'aria-label': `${label} ${person.name || person.email}` } }}
      disabled={busy || disabled}
      value={chosen(person)[field]}
      onChange={(event) => choose(person, field, event.target.value)}
    >
      {(options.includes(person[field]) ? options : [person[field], ...options]).map((option) => (
        <MenuItem key={option} value={option}>{option || '-'}</MenuItem>
      ))}
    </TextField>
  );

  return (
    <>
      <Box mb={2} display="flex" alignItems="center" justifyContent="space-between">
        <Typography color="textSecondary">
          แผนกกำหนดเมนูที่เห็น ตำแหน่งกำหนดหัวหน้าที่อนุมัติใบเบิก
          {' '}
          ERP ตัวเก่าใช้บัญชีชุดเดียวกัน การแก้และลบจึงมีผลที่นั่นด้วย
        </Typography>
        <Button
          variant="contained"
          color="primary"
          style={{ flexShrink: 0, marginLeft: 16 }}
          startIcon={<SaveOutlinedIcon />}
          disabled={busy || changed.length === 0 || csrfToken === null}
          onClick={self ? () => setLeaving(true) : save}
        >
          บันทึก
        </Button>
      </Box>
      <div role="status">
        {error && (
          <Box mb={2}>
            <Alert
              severity="error"
              action={!data && <Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}
            >
              {error}
            </Alert>
          </Box>
        )}
        {notice && <Box mb={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
      </div>
      {!data && !error && <Box p={4} textAlign="center"><CircularProgress /></Box>}
      {data && (
        <>
          <Box mb={2} maxWidth={360}>
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              placeholder="ค้นหาชื่อหรืออีเมล"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              inputProps={{ 'aria-label': 'ค้นหาชื่อหรืออีเมล' }}
              // eslint-disable-next-line react/jsx-no-duplicate-props
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchOutlinedIcon /></InputAdornment>
              }}
            />
          </Box>
          <Card>
            <TableContainer>
              <Table className={classes.table}>
                <TableHead>
                  <TableRow>
                    <TableCell>ผู้ใช้งาน</TableCell>
                    <TableCell>แผนก</TableCell>
                    <TableCell>ตำแหน่ง</TableCell>
                    <TableCell>แก้ไขล่าสุด</TableCell>
                    <TableCell align="center">ลบ</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.map((person) => {
                    const reason = stayReason(person);
                    const keepReason = reason || (person.isSelf ? 'ลบบัญชีของตัวเองไม่ได้' : '');
                    return (
                      <TableRow key={person.userId}>
                        <TableCell>
                          {person.name || 'ไม่มีชื่อ'}
                          <span className={classes.small}>{person.email}</span>
                          {person.isSelf && <span className={classes.small}>บัญชีของคุณเอง</span>}
                          {reason && <span className={classes.small}>{reason}</span>}
                        </TableCell>
                        <TableCell>{select(person, 'role', 'แผนก', data.roles, reason !== '')}</TableCell>
                        <TableCell>{select(person, 'position', 'ตำแหน่ง', data.positions)}</TableCell>
                        <TableCell>
                          {person.changedBy || '-'}
                          {person.changedAt && (
                            <span className={classes.small}>{dateTimeText(person.changedAt)}</span>
                          )}
                        </TableCell>
                        <TableCell align="center">
                          <Tooltip title={keepReason || 'ลบบัญชี'}>
                            <span>
                              <IconButton
                                aria-label={`ลบบัญชี ${person.name || person.email}`}
                                disabled={busy || keepReason !== '' || csrfToken === null}
                                onClick={() => setDeleting(person)}
                              >
                                <DeleteOutlinedIcon />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {shown.length === 0 && (
                    <TableRow><TableCell colSpan={5} align="center">ไม่พบผู้ใช้งาน</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
          {data.deleted.length > 0 && (
            <Box mt={4}>
              <Typography variant="h5" component="h2" gutterBottom>บัญชีที่ลบแล้ว</Typography>
              <Card>
                <TableContainer>
                  <Table className={classes.table}>
                    <TableHead>
                      <TableRow>
                        <TableCell>ผู้ใช้งาน</TableCell>
                        <TableCell>แผนก / ตำแหน่ง</TableCell>
                        <TableCell>ลบโดย</TableCell>
                        <TableCell align="center">กู้คืน</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.deleted.map((person) => (
                        <TableRow key={person.logId}>
                          <TableCell>
                            {person.name || 'ไม่มีชื่อ'}
                            <span className={classes.small}>{person.email}</span>
                          </TableCell>
                          <TableCell>{`${person.role} / ${person.position}`}</TableCell>
                          <TableCell>
                            {person.deletedBy}
                            <span className={classes.small}>{dateTimeText(person.deletedAt)}</span>
                          </TableCell>
                          <TableCell align="center">
                            <Button
                              size="small"
                              variant="outlined"
                              color="primary"
                              disabled={busy || csrfToken === null}
                              onClick={() => restore(person)}
                            >
                              กู้คืน
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Card>
            </Box>
          )}
        </>
      )}
      {leaving && self && (
        <Dialog open onClose={() => setLeaving(false)} fullWidth maxWidth="xs" aria-labelledby="own-department-title">
          <DialogTitle id="own-department-title">เปลี่ยนแผนกของตัวเอง</DialogTitle>
          <DialogContent>
            <Typography>
              {`แผนกของคุณจะเปลี่ยนจาก ${self.role} เป็น ${chosen(self).role} ทันที`}
              {' '}
              คุณอาจเข้าหน้านี้ไม่ได้อีก ถ้าจะเปลี่ยนกลับต้องให้ผู้มีสิทธิ์คนอื่นทำให้
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setLeaving(false)}>ยกเลิก</Button>
            <Button color="primary" variant="contained" onClick={save}>เปลี่ยนแผนก</Button>
          </DialogActions>
        </Dialog>
      )}
      {deleting && (
        <Dialog open onClose={() => setDeleting(null)} fullWidth maxWidth="xs" aria-labelledby="delete-account-title">
          <DialogTitle id="delete-account-title">{`ลบบัญชี ${deleting.name || deleting.email}`}</DialogTitle>
          <DialogContent>
            <Typography>
              คนนี้จะเข้าใช้ ERP Portal และ ERP ตัวเก่าไม่ได้
              {' '}
              ข้อมูลและใบเบิกเดิมยังอยู่ และกู้คืนบัญชีได้ภายหลัง
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleting(null)}>ยกเลิก</Button>
            <Button color="secondary" variant="contained" onClick={remove}>ลบบัญชี</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}

export default UserAccountPanel;
