import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, Grid, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import Label from 'src/components/Label';
import {
  ACTIONS, changeText, dateTimeText, money, paidAmountOf
} from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  card: {
    display: 'flex', flexDirection: 'column', height: '100%', padding: theme.spacing(2)
  },
  active: { borderColor: theme.palette.primary.main, boxShadow: `inset 0 0 0 1px ${theme.palette.primary.main}` },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  person: { overflowWrap: 'anywhere', marginRight: theme.spacing(1) },
  entry: { marginTop: theme.spacing(1.5), paddingTop: theme.spacing(1.5), borderTop: '1px solid #D9E4EB' },
  entryHead: { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between' },
  changes: { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5), fontSize: 13 },
  text: { overflowWrap: 'anywhere' },
  act: { marginTop: 'auto', paddingTop: theme.spacing(2) },
  buttons: {
    display: 'flex',
    flexWrap: 'wrap',
    // flex gap does not render in this app; use child margins
    margin: theme.spacing(1, -0.5, 0),
    '& > *': { flex: '1 1 auto', minHeight: 44, margin: theme.spacing(0.5) }
  },
  returnButton: { color: theme.palette.error.main, borderColor: theme.palette.error.main }
}));

const WAITING = { label: 'ยังไม่ถึงขั้นตอน' };
const STEP_OF_ACTION = {
  submit: 0, resubmit: 0, return: 1, approve: 1, start: 2, complete: 2, edit: 2
};

/** The state of the three steps: what each card's label says, and which one is being waited for. */
export function stepsOf(status) {
  const sent = { label: 'ส่งคำขอแล้ว', color: 'success' };
  const approved = { label: 'อนุมัติแล้ว', color: 'success' };
  return {
    draft: { active: 0, labels: [{ label: 'ยังไม่ส่ง' }, WAITING, WAITING] },
    submitted: { active: 1, labels: [sent, { label: 'รออนุมัติ', color: 'warning' }, WAITING] },
    returned: { active: 0, labels: [{ label: 'รอแก้ไข', color: 'error' }, { label: 'ส่งกลับแล้ว', color: 'error' }, WAITING] },
    approved: { active: 2, labels: [sent, approved, { label: 'รอดำเนินการ', color: 'warning' }] },
    processing: { active: 2, labels: [sent, approved, { label: 'กำลังดำเนินการ', color: 'primary' }] },
    done: { active: -1, labels: [sent, approved, { label: 'เสร็จสิ้น', color: 'success' }] }
  }[status];
}

/** "สถานะคำขอ": requester, approver, accountant; the buttons sit in the card whose turn it is. */
function StatusSteps({
  request, note, onNote, accountants, accountantId, onAccountant, payMethod, total,
  paidAmount, onPaidAmount, busy, onSave, onAction
}) {
  const classes = useStyles();
  const { active, labels } = stepsOf(request.status);
  const { can } = request;
  const people = [
    `${request.ownerName} · ${request.department}`,
    request.approverName || 'Managing Director',
    request.accountantName || 'ผู้อนุมัติเป็นผู้เลือก'
  ];
  const button = (action, label, props = {}) => (
    <Button key={action} disabled={busy} variant="outlined" onClick={() => onAction(action)} {...props}>{label}</Button>
  );
  const paid = paidAmountOf(paidAmount);
  let paidHint = 'กรอกก่อนจึงจะกดเสร็จสิ้นได้';
  const differs = Boolean(paid) && Number(paid) !== total;
  if (paid) paidHint = differs ? `ไม่ตรงกับยอดในใบ ${money(total)} บาท ต้องใส่หมายเหตุ` : '';
  else if (paidAmount.trim()) paidHint = 'ต้องเป็นตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง';
  const main = { variant: 'contained', color: 'primary' };
  const saveButton = (label) => (
    <Button key="save" disabled={busy} variant="outlined" onClick={onSave}>{label}</Button>
  );
  const buttons = [
    can.submit && [
      saveButton('บันทึกร่าง'),
      button('submit', request.status === 'returned' ? 'ส่งคำขออีกครั้ง' : 'ส่งคำขอ', main)
    ],
    can.approve && [
      button('return', 'ส่งกลับ', { className: classes.returnButton }),
      button('approve', 'อนุมัติและส่งต่อ', main)
    ],
    can.complete && [
      saveButton('บันทึกการแก้ไข'),
      can.start && button('start', 'กำลังดำเนินการ'),
      button('complete', 'เสร็จสิ้น', { ...main, disabled: busy || !paid || (differs && !note.trim()) })
    ]
  ];
  const waits = ['รอผู้เบิกแก้ไขและส่งคำขอ', 'รอ Managing Director พิจารณา', 'รอแผนกบัญชีดำเนินการ'];

  return (
    <Box mt={3}>
      <Typography variant="h4" gutterBottom>สถานะคำขอ</Typography>
      <Grid container spacing={2}>
        {['ผู้เบิก', 'ผู้อนุมัติ', 'บัญชี'].map((title, step) => (
          <Grid item xs={12} md={4} key={title}>
            <Card className={`${classes.card} ${step === active ? classes.active : ''}`}>
              <div className={classes.head}>
                <div className={classes.person}>
                  <Typography variant="h5">{`${step + 1}. ${title}`}</Typography>
                  <Typography variant="body2" color="textSecondary">{people[step]}</Typography>
                </div>
                <Label color={labels[step].color}>{labels[step].label}</Label>
              </div>
              {request.log.filter(({ action }) => STEP_OF_ACTION[action] === step).map((entry) => (
                <div className={classes.entry} key={`${entry.createdAt}-${entry.action}-${request.log.indexOf(entry)}`}>
                  <div className={classes.entryHead}>
                    <Typography variant="h6">{ACTIONS[entry.action]}</Typography>
                    <Typography variant="body2" color="textSecondary">{dateTimeText(entry.createdAt)}</Typography>
                  </div>
                  <Typography variant="body2" color="textSecondary">{`โดย ${entry.actorName}`}</Typography>
                  {entry.note && <Typography variant="body2" className={classes.text}>{`หมายเหตุ: ${entry.note}`}</Typography>}
                  {entry.changes.length > 0 && (
                    <ul className={classes.changes}>
                      {entry.changes.map((change) => {
                        const text = changeText(change);
                        return <li className={classes.text} key={text}>{text}</li>;
                      })}
                    </ul>
                  )}
                </div>
              ))}
              {step === active && !buttons[step] && (
                <Box mt={2}><Typography variant="body2" color="textSecondary">{waits[step]}</Typography></Box>
              )}
              {step === active && buttons[step] && (
                <div className={classes.act}>
                  {can.approve && (
                    <TextField
                      select
                      fullWidth
                      variant="outlined"
                      size="small"
                      margin="dense"
                      id="payment-request-accountant"
                      label="ผู้รับผิดชอบแผนกบัญชี (เลือกเมื่ออนุมัติ)"
                      value={accountantId}
                      onChange={(event) => onAccountant(event.target.value)}
                    >
                      {accountants.map(({ userId, name, position }) => (
                        <MenuItem key={userId} value={userId}>{position ? `${name} (${position})` : name}</MenuItem>
                      ))}
                    </TextField>
                  )}
                  {can.complete && (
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
                    label={differs ? 'หมายเหตุ (ยอดไม่ตรงกับใบ)' : 'หมายเหตุ (ถ้ามี)'}
                    inputProps={{ maxLength: 1000 }}
                    value={note}
                    onChange={(event) => onNote(event.target.value)}
                  />
                  <div className={classes.buttons}>{buttons[step]}</div>
                </div>
              )}
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

StatusSteps.propTypes = {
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
  busy: PropTypes.bool.isRequired,
  onSave: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired
};

export default StatusSteps;
