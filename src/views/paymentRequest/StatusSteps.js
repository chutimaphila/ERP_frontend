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
const STEPS = ['ผู้เบิก', 'ผู้ตรวจทาน', 'ผู้อนุมัติ', 'บัญชี'];
const WAITS = [
  'รอผู้เบิกแก้ไขและส่งคำขอ', 'รอผู้ตรวจทานของแผนกบัญชี', 'รอ Managing Director พิจารณา', 'รอแผนกบัญชีดำเนินการ'
];

const STEP_OF_ACTION = {
  submit: 0, resubmit: 0, review: 1, approve: 2, assign: 3, start: 3, complete: 3
};
const HOLDER_AFTER = {
  submit: 1, resubmit: 1, review: 2, return: 0, approve: 3
};

/** Which card each log line belongs to: returns and edits go under whoever had the request then. */
export function placeLog(log) {
  let holder = 0;
  return log.map((entry) => {
    const step = entry.action in STEP_OF_ACTION ? STEP_OF_ACTION[entry.action] : holder;
    if (entry.action in HOLDER_AFTER) holder = HOLDER_AFTER[entry.action];
    return { ...entry, step };
  });
}

/** The state of the four steps: what each card's label says, and which one is being waited for. */
export function stepsOf({ status, reviewerName, log }) {
  const sent = { label: 'ส่งคำขอแล้ว', color: 'success' };
  // requests approved before this step existed (2026-12-28) have no reviewer
  const reviewed = reviewerName ? { label: 'ตรวจทานแล้ว', color: 'success' } : { label: 'ไม่ได้ตรวจทาน' };
  const approved = { label: 'อนุมัติแล้ว', color: 'success' };
  if (status === 'returned') {
    const fix = { label: 'รอแก้ไข', color: 'error' };
    const sentBack = { label: 'ส่งกลับแล้ว', color: 'error' };
    const last = placeLog(log).filter(({ action }) => action === 'return').pop();
    return {
      active: 0,
      labels: last && last.step === 2
        ? [fix, reviewed, sentBack, WAITING] : [fix, sentBack, WAITING, WAITING]
    };
  }
  return {
    draft: { active: 0, labels: [{ label: 'ยังไม่ส่ง' }, WAITING, WAITING, WAITING] },
    submitted: { active: 1, labels: [sent, { label: 'รอตรวจทาน', color: 'warning' }, WAITING, WAITING] },
    reviewed: { active: 2, labels: [sent, reviewed, { label: 'รออนุมัติ', color: 'warning' }, WAITING] },
    approved: { active: 3, labels: [sent, reviewed, approved, { label: 'รอดำเนินการ', color: 'warning' }] },
    processing: { active: 3, labels: [sent, reviewed, approved, { label: 'กำลังดำเนินการ', color: 'primary' }] },
    done: { active: -1, labels: [sent, reviewed, approved, { label: 'เสร็จสิ้น', color: 'success' }] }
  }[status];
}

/** "สถานะคำขอ": the four steps; the buttons sit in the card whose turn it is. */
function StatusSteps({
  request, note, onNote, accountants, accountantId, onAccountant, payMethod, total,
  paidAmount, onPaidAmount, busy, onSave, onAction
}) {
  const classes = useStyles();
  const { active, labels } = stepsOf(request);
  const { can } = request;
  const log = placeLog(request.log);
  const people = [
    `${request.ownerName} · ${request.department}`,
    (labels[1].label === 'ตรวจทานแล้ว' && request.reviewerName) || 'แผนกบัญชี',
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
    can.review && [
      saveButton('บันทึกการแก้ไข'),
      button('return', 'ส่งกลับ', { className: classes.returnButton }),
      button('review', 'ตรวจทานแล้ว ส่งอนุมัติ', main)
    ],
    can.approve && [
      button('return', 'ส่งกลับ', { className: classes.returnButton }),
      button('approve', 'อนุมัติและส่งต่อ', main)
    ],
    (can.complete || can.assign) && [
      can.assign && button('assign', 'เปลี่ยนผู้รับผิดชอบ', { disabled: busy || !accountantId }),
      can.complete && saveButton('บันทึกการแก้ไข'),
      can.start && button('start', 'กำลังดำเนินการ'),
      can.complete && button('complete', 'เสร็จสิ้น', { ...main, disabled: busy || !paid || (differs && !note.trim()) })
    ]
  ];

  return (
    <Box mt={3}>
      <Typography variant="h4" gutterBottom>สถานะคำขอ</Typography>
      <Grid container spacing={2}>
        {STEPS.map((title, step) => (
          <Grid item xs={12} sm={6} lg={3} key={title}>
            <Card className={`${classes.card} ${step === active ? classes.active : ''}`}>
              <div className={classes.head}>
                <div className={classes.person}>
                  <Typography variant="h5">{`${step + 1}. ${title}`}</Typography>
                  <Typography variant="body2" color="textSecondary">{people[step]}</Typography>
                </div>
                <Label color={labels[step].color}>{labels[step].label}</Label>
              </div>
              {log.filter((entry) => entry.step === step).map((entry) => (
                <div className={classes.entry} key={`${entry.createdAt}-${entry.action}-${log.indexOf(entry)}`}>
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
                <Box mt={2}><Typography variant="body2" color="textSecondary">{WAITS[step]}</Typography></Box>
              )}
              {step === active && buttons[step] && (
                <div className={classes.act}>
                  {(can.approve || can.assign) && (
                    <TextField
                      select
                      fullWidth
                      variant="outlined"
                      size="small"
                      margin="dense"
                      id="payment-request-accountant"
                      label={can.approve ? 'ผู้รับผิดชอบแผนกบัญชี (เลือกเมื่ออนุมัติ)' : 'ผู้รับผิดชอบคนใหม่'}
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
