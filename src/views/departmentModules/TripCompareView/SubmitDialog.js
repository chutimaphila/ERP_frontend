import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell,
  TableHead, TableRow
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { slashDay, toneOf } from './compareTable';

/** The last look before the days are sent to Account and locked. */
export default function SubmitDialog({
  company, days, waiting, onSend, onClose
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    setSending(true);
    setError('');
    const problem = await onSend();
    // on success the page closes this dialog
    if (problem) {
      setError(problem);
      setSending(false);
    }
  };
  return (
    <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="compare-send">
      <DialogTitle id="compare-send">{`ส่งยอดเที่ยว ${company} ให้บัญชี`}</DialogTitle>
      <DialogContent>
        <Alert severity="warning">ส่งแล้วยอดจะล็อก แก้ไขหรือยกเลิกเองไม่ได้ กรุณาตรวจก่อนยืนยัน</Alert>
        {waiting.length > 0 && (
          <Box mt={1}>
            <Alert severity="info">
              {`ยังส่งไม่ได้ ${waiting.length} วัน เพราะมีรอบรอสแกน: ${waiting.map(slashDay).join(', ')}`}
            </Alert>
          </Box>
        )}
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>วันที่</TableCell>
              {['วางบิล', 'ยอดที่ส่ง', 'ผลลัพธ์'].map((head) => <TableCell key={head} align="right">{head}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {days.map(({ day, cell }) => (
              <TableRow key={day}>
                <TableCell>{slashDay(day)}</TableCell>
                <TableCell align="right">{cell.planned}</TableCell>
                <TableCell align="right"><b>{cell.ran}</b></TableCell>
                <TableCell align="right" style={toneOf(cell.diff) || undefined}>{cell.diff}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={sending}>ยกเลิก</Button>
        <Button onClick={send} color="primary" variant="contained" disabled={sending}>
          {sending ? 'กำลังส่ง...' : `ยืนยันส่ง ${days.length} วัน`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

SubmitDialog.propTypes = {
  company: PropTypes.string.isRequired,
  days: PropTypes.arrayOf(PropTypes.object).isRequired,
  waiting: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSend: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};
