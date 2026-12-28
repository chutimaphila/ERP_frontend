import React from 'react';
import PropTypes from 'prop-types';
import {
  Button, Card, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { STATUSES, money, paidAmountOf } from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(2), padding: theme.spacing(3), [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) } },
  people: { overflowWrap: 'anywhere', marginBottom: theme.spacing(1) },
  buttons: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    // flex gap does not render in this app; use child margins
    margin: theme.spacing(1, -0.5, 0),
    '& > *': { flex: '1 1 auto', minHeight: 44, margin: theme.spacing(0.5) }
  },
  // the owner's panel is as wide as the page: buttons keep their own width
  wide: { [theme.breakpoints.up('sm')]: { '& > *': { flex: '0 0 auto', minWidth: 160 } } },
  main: { flexBasis: '100%' },
  returnButton: { color: theme.palette.error.main, borderColor: theme.palette.error.main }
}));

function titleOf({ can, status }) {
  if (can.submit) return '';
  if (can.headApprove) return 'หัวหน้าแผนกพิจารณา';
  if (can.review) return 'ตรวจสอบข้อมูล';
  if (can.approve) return 'General Manager อนุมัติ';
  if (can.complete) return 'ทำจ่าย';
  return STATUSES[status].label;
}

/** What this user can do with the request now; without a turn, who it waits for. */
function ActionPanel({
  request, note, onNote, accountants, accountantId, onAccountant, payMethod, total,
  paidAmount, onPaidAmount, pvNo, onPvNo, busy, onSave, onAction, children
}) {
  const classes = useStyles();
  const { can, status, waitingFor = [] } = request;
  // whoever pays does not hand the work on: that is for the General Manager
  const reassigns = can.assign && !can.complete;
  const title = titleOf(request);
  let people = '';
  if (waitingFor.length) people = `ผู้อนุมัติ: ${waitingFor.join(', ')}`;
  else if (request.accountantName) people = `ผู้รับผิดชอบ: ${request.accountantName}`;

  const paid = paidAmountOf(paidAmount);
  let paidHint = 'กรอกก่อนจึงจะกดทำรายการสำเร็จได้';
  const differs = Boolean(paid) && Number(paid) !== total;
  if (paid) paidHint = differs ? `ไม่ตรงกับยอดในใบ ${money(total)} บาท ต้องใส่หมายเหตุ` : '';
  else if (paidAmount.trim()) paidHint = 'ต้องเป็นตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง';
  let noteLabel = can.return ? 'หมายเหตุ (ต้องใส่เมื่อส่งกลับ)' : 'หมายเหตุ (ถ้ามี)';
  if (differs) noteLabel = 'หมายเหตุ (ยอดไม่ตรงกับใบ หรือส่งกลับ)';

  const button = (action, label, props = {}) => (
    <Button key={action} disabled={busy} variant="outlined" onClick={() => onAction(action)} {...props}>{label}</Button>
  );
  const main = { variant: 'contained', color: 'primary', className: can.submit ? '' : classes.main };
  const returnButton = (label) => button('return', label, { className: classes.returnButton });
  let buttons = null;
  if (can.submit) {
    buttons = [
      <Button key="save" disabled={busy} variant="outlined" onClick={onSave}>บันทึกร่าง</Button>,
      button('submit', status === 'returned' ? 'ส่งคำขออีกครั้ง' : 'ส่งคำขอ', main)
    ];
  } else if (can.headApprove) {
    buttons = [button('head_approve', 'อนุมัติ', main), returnButton('ส่งกลับผู้เบิก')];
  } else if (can.review) {
    buttons = [button('review', 'ตรวจสอบแล้ว ส่งอนุมัติ', main), returnButton('ส่งกลับผู้เบิก')];
  } else if (can.approve) {
    buttons = [button('approve', 'อนุมัติและส่งต่อ', main), returnButton('ไม่อนุมัติ ส่งกลับผู้เบิก')];
  } else if (can.complete) {
    buttons = [
      button('complete', 'ทำรายการสำเร็จ', { ...main, disabled: busy || !paid || !pvNo.trim() || (differs && !note.trim()) }),
      returnButton('ส่งกลับผู้เบิก')
    ];
  } else if (reassigns) {
    buttons = [button('assign', 'เปลี่ยนผู้รับผิดชอบ', { disabled: busy || !accountantId })];
  }

  return (
    <Card className={classes.card} component="section" aria-label="ดำเนินการ">
      {title && <Typography variant="h4" component="h2" gutterBottom>{title}</Typography>}
      {people && <Typography variant="body2" color="textSecondary" className={classes.people}>{people}</Typography>}
      {buttons && (
        <>
          {(can.approve || reassigns) && (
            <TextField
              select
              fullWidth
              variant="outlined"
              size="small"
              margin="dense"
              id="payment-request-accountant"
              label={can.approve ? 'ผู้เตรียมจ่าย (เลือกเมื่ออนุมัติ)' : 'ผู้รับผิดชอบคนใหม่'}
              helperText={accountants.length ? '' : 'ยังไม่มีใครมีสิทธิ์ผู้เตรียมจ่าย ให้สิทธิ์ที่เมนูจัดการสิทธิ์พนักงาน'}
              value={accountantId}
              onChange={(event) => onAccountant(event.target.value)}
            >
              {accountants.map(({ userId, name, position }) => (
                <MenuItem key={userId} value={userId}>{position ? `${name} (${position})` : name}</MenuItem>
              ))}
            </TextField>
          )}
          {can.complete && (
            <>
              <TextField
                fullWidth
                required
                variant="outlined"
                size="small"
                margin="dense"
                id="payment-request-pvNo"
                label="เลข PV"
                inputProps={{ maxLength: 50 }}
                value={pvNo}
                onChange={(event) => onPvNo(event.target.value)}
              />
              <TextField
                fullWidth
                required
                variant="outlined"
                size="small"
                margin="dense"
                id="payment-request-paidAmount"
                label={payMethod === 'cash' ? 'จำนวนเงินที่จ่าย (บาท)' : 'จำนวนเงินที่โอน (บาท)'}
                inputProps={{ inputMode: 'decimal', maxLength: 20 }}
                value={paidAmount}
                onChange={(event) => onPaidAmount(event.target.value)}
                error={Boolean(paidAmount.trim()) && !paid}
                helperText={paidHint}
              />
            </>
          )}
          <TextField
            fullWidth
            multiline
            rows={2}
            variant="outlined"
            size="small"
            margin="dense"
            id="payment-request-note"
            required={differs}
            label={noteLabel}
            inputProps={{ maxLength: 1000 }}
            value={note}
            onChange={(event) => onNote(event.target.value)}
          />
          <div className={`${classes.buttons} ${can.submit ? classes.wide : ''}`}>{buttons}</div>
        </>
      )}
      {children}
    </Card>
  );
}

ActionPanel.propTypes = {
  request: PropTypes.object.isRequired,
  note: PropTypes.string.isRequired,
  onNote: PropTypes.func.isRequired,
  accountants: PropTypes.array.isRequired,
  accountantId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  onAccountant: PropTypes.func.isRequired,
  payMethod: PropTypes.string.isRequired,
  total: PropTypes.number.isRequired,
  paidAmount: PropTypes.string.isRequired,
  onPaidAmount: PropTypes.func.isRequired,
  pvNo: PropTypes.string.isRequired,
  onPvNo: PropTypes.func.isRequired,
  busy: PropTypes.bool.isRequired,
  onSave: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired,
  /** messages about the last press */
  children: PropTypes.node
};

ActionPanel.defaultProps = { children: null };

export default ActionPanel;
