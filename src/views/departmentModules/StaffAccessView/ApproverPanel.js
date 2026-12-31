import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, Card, CircularProgress, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  approverErrorMessage, listApprovers, saveApprover
} from 'src/services/paymentRequestService';
import { canManageOpAccess } from 'src/utils/permissions';
import { dateTimeText } from 'src/views/paymentRequest/paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  table: {
    minWidth: 900,
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 }
  },
  small: {
    display: 'block', color: theme.palette.text.secondary, fontSize: 12, fontWeight: 400
  }
}));

/** standInUserId: new requests skip the head step */
const SKIP_HEAD = 0;

const withPosition = ({ name, position }) => (position ? `${name} (${position})` : name);

/** "ผู้ดูแลแผนก": who approves each department's payment requests. */
function ApproverPanel() {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const csrfToken = useCsrfToken();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canManageOpAccess(user);

  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({}); // department -> { standInUserId, directorUserId }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const next = await listApprovers();
      if (isMountedRef.current) setData(next);
    } catch (err) {
      if (isMountedRef.current) setError(approverErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !busy && Object.keys(draft).length === 0);

  const rows = data ? data.departments : [];
  const chosen = (row) => draft[row.department] || row;
  const changed = rows.filter((row) => (
    chosen(row).standInUserId !== row.standInUserId
    || chosen(row).directorUserId !== row.directorUserId
  ));
  const choose = (row, field, value) => {
    const { standInUserId, directorUserId } = chosen(row);
    setNotice('');
    setDraft({
      ...draft,
      [row.department]: { standInUserId, directorUserId, [field]: value === '' ? null : value }
    });
  };

  const save = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      for (let index = 0; index < changed.length; index += 1) {
        const { department } = changed[index];
        // eslint-disable-next-line no-await-in-loop
        await saveApprover({ department, ...draft[department] }, csrfToken);
      }
      const next = await listApprovers();
      if (!isMountedRef.current) return;
      setData(next);
      setDraft({});
      setNotice('บันทึกแล้ว มีผลทันที รวมถึงใบเบิกที่กำลังรออนุมัติ');
    } catch (err) {
      if (isMountedRef.current) setError(approverErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  if (profileReady && !allowed) {
    return <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน</Alert>;
  }

  const select = (row, field, label, people, empty, skip) => (
    <TextField
      select
      fullWidth
      variant="outlined"
      size="small"
      id={`${field}-${row.department}`}
      SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': `${label} ${row.department}` } }}
      disabled={busy || !data.canEdit}
      value={chosen(row)[field] === null ? '' : chosen(row)[field]}
      onChange={(event) => choose(row, field, event.target.value)}
    >
      <MenuItem value="">{empty}</MenuItem>
      {skip && <MenuItem value={SKIP_HEAD}>{skip}</MenuItem>}
      {people.map((person) => (
        <MenuItem key={person.userId} value={person.userId}>
          <div>
            {person.name}
            <span className={classes.small}>{person.position}</span>
          </div>
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <>
      <Box mb={2} display="flex" alignItems="center" justifyContent="space-between">
        <Typography color="textSecondary">
          หัวหน้ามาจากตำแหน่งสูงสุดในแผนก
          {' '}
          แผนกที่มีแต่ Staff และไม่ได้เลือกผู้อนุมัติแทน จะข้ามขั้นหัวหน้าไปให้บัญชีตรวจสอบเลย
          {' '}
          แผนกที่มีหัวหน้าเลือก &quot;ไม่ต้องมี&quot; เพื่อข้ามได้
          {' '}
          ใบที่รอหัวหน้าอยู่แล้วยังต้องให้หัวหน้าอนุมัติ
        </Typography>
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
              action={!data && <Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}
            >
              {error}
            </Alert>
          </Box>
        )}
        {notice && <Box mb={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
        {data && !data.canEdit && (
          <Box mb={2}><Alert severity="info">ดูได้อย่างเดียว เฉพาะ General Manager ที่เปลี่ยนได้</Alert></Box>
        )}
      </div>
      {!data && !error && <Box p={4} textAlign="center"><CircularProgress /></Box>}
      {data && (
        <Card>
          <TableContainer>
            <Table className={classes.table}>
              <TableHead>
                <TableRow>
                  <TableCell>แผนก</TableCell>
                  <TableCell>
                    หัวหน้าแผนก
                    <span className={classes.small}>ตามตำแหน่ง ถ้ามีหลายคน ใครอนุมัติก็ได้</span>
                  </TableCell>
                  <TableCell>
                    ผู้อนุมัติแทน
                    <span className={classes.small}>General Manager ที่อนุมัติแทนหัวหน้าได้</span>
                  </TableCell>
                  <TableCell>
                    General Manager ที่ดูแล
                    <span className={classes.small}>อนุมัติหลังบัญชีตรวจสอบแล้ว</span>
                  </TableCell>
                  <TableCell>แก้ไขล่าสุด</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.department}>
                    <TableCell>{row.department}</TableCell>
                    <TableCell>
                      {row.heads.length === 0 && <Typography variant="body2" color="textSecondary">ไม่มี (มีแต่ Staff)</Typography>}
                      {row.heads.map((person) => (
                        <div key={person.userId}>{withPosition(person)}</div>
                      ))}
                    </TableCell>
                    <TableCell>
                      {select(row, 'standInUserId', 'ผู้อนุมัติแทน', data.directors, 'ไม่มี', 'ไม่ต้องมี (ข้ามขั้นหัวหน้า)')}
                    </TableCell>
                    <TableCell>
                      {select(row, 'directorUserId', 'General Manager ที่ดูแล', data.directors, 'คนไหนก็ได้')}
                    </TableCell>
                    <TableCell>
                      {row.changedBy || '-'}
                      {row.changedAt && (
                        <span className={classes.small}>{dateTimeText(row.changedAt)}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
    </>
  );
}

export default ApproverPanel;
