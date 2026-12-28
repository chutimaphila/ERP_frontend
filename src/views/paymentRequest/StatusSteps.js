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

/** log actions that sent the request back to its owner */
export const RETURNS = ['return', 'head_return'];

const WAITING = { label: 'ยังไม่ถึงขั้นตอน' };
const STEPS = ['ยื่นเบิก', 'หัวหน้าแผนก', 'บัญชีตรวจสอบ', 'Managing Director', 'บัญชีทำจ่าย'];
const WAITS = [
  'รอผู้เบิกแก้ไขและส่งคำขอ', 'รอหัวหน้าแผนกอนุมัติ', 'รอแผนกบัญชีตรวจสอบข้อมูล', 'รอ Managing Director พิจารณา', 'รอแผนกบัญชีทำจ่าย'
];

const STEP_OF_ACTION = {
  submit: 0,
  resubmit: 0,
  head_approve: 1,
  head_return: 1,
  review: 2,
  approve: 3,
  assign: 4,
  start: 4,
  complete: 4
};
const HOLDER_AFTER = {
  // the head cannot edit, so an edit or a plain return after sending is always by Account
  submit: 2, resubmit: 2, review: 3, return: 0, head_return: 0, approve: 4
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

/** The state of the five steps: what each card's label says, and which one is being waited for. */
export function stepsOf({
  status, headName, reviewerName, log
}) {
  const sent = { label: 'ส่งคำขอแล้ว', color: 'success' };
  // requests approved before this step existed (2026-12-28) have no reviewer
  const reviewed = reviewerName ? { label: 'ตรวจสอบแล้ว', color: 'success' } : { label: 'ไม่ได้ตรวจสอบ' };
  const approved = { label: 'อนุมัติแล้ว', color: 'success' };
  const head = headName ? approved : { label: 'ไม่ต้องผ่านขั้นนี้' };
  if (status === 'returned') {
    const fix = { label: 'รอแก้ไข', color: 'error' };
    const sentBack = { label: 'ส่งกลับแล้ว', color: 'error' };
    const last = placeLog(log).filter(({ action }) => RETURNS.includes(action)).pop();
    const by = last ? last.step : 2;
    return {
      active: 0,
      labels: [fix, head, reviewed, approved, WAITING].map((label, step) => {
        if (step === 0 || step < by) return label;
        return step === by ? sentBack : WAITING;
      })
    };
  }
  return {
    draft: { active: 0, labels: [{ label: 'ยังไม่ส่ง' }, WAITING, WAITING, WAITING, WAITING] },
    waiting_head: { active: 1, labels: [sent, { label: 'รออนุมัติ', color: 'warning' }, WAITING, WAITING, WAITING] },
    submitted: { active: 2, labels: [sent, head, { label: 'รอตรวจสอบ', color: 'warning' }, WAITING, WAITING] },
    reviewed: { active: 3, labels: [sent, head, reviewed, { label: 'รออนุมัติ', color: 'warning' }, WAITING] },
    approved: { active: 4, labels: [sent, head, reviewed, approved, { label: 'รอทำจ่าย', color: 'primary' }] },
    processing: { active: 4, labels: [sent, head, reviewed, approved, { label: 'รอทำจ่าย', color: 'primary' }] },
    done: { active: -1, labels: [sent, head, reviewed, approved, { label: 'สำเร็จ', color: 'success' }] }
  }[status];
}

/** "สถานะคำขอ": the five steps; the buttons sit in the card whose turn it is. */
function StatusSteps({
  request, note, onNote, accountants, accountantId, onAccountant, payMethod, total,
  paidAmount, onPaidAmount, pvNo, onPvNo, busy, onSave, onAction
}) {
  const classes = useStyles();
  const { active, labels } = stepsOf(request);
  const { can, waitingFor = [] } = request;
  const log = placeLog(request.log);
  const people = [
    `${request.ownerName} · ${request.department}`,
    request.headName || (active === 1 && waitingFor.join(', ')) || `หัวหน้าแผนก ${request.department}`,
    (labels[2].label === 'ตรวจสอบแล้ว' && request.reviewerName) || 'แผนกบัญชี',
    request.approverName || (active === 3 && waitingFor.join(', ')) || 'Managing Director',
    request.accountantName || 'Managing Director เป็นผู้เลือก'
  ];
  const button = (action, label, props = {}) => (
    <Button key={action} disabled={busy} variant="outlined" onClick={() => onAction(action)} {...props}>{label}</Button>
  );
  const paid = paidAmountOf(paidAmount);
  let paidHint = 'กรอกก่อนจึงจะกดทำรายการสำเร็จได้';
  const differs = Boolean(paid) && Number(paid) !== total;
  if (paid) paidHint = differs ? `ไม่ตรงกับยอดในใบ ${money(total)} บาท ต้องใส่หมายเหตุ` : '';
  else if (paidAmount.trim()) paidHint = 'ต้องเป็นตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง';
  let noteLabel = can.return ? 'หมายเหตุ (ต้องใส่เมื่อส่งกลับ)' : 'หมายเหตุ (ถ้ามี)';
  if (differs) noteLabel = 'หมายเหตุ (ยอดไม่ตรงกับใบ)';
  const main = { variant: 'contained', color: 'primary' };
  const saveButton = (label) => (
    <Button key="save" disabled={busy} variant="outlined" onClick={onSave}>{label}</Button>
  );
  const buttons = [
    can.submit && [
      saveButton('บันทึกร่าง'),
      button('submit', request.status === 'returned' ? 'ส่งคำขออีกครั้ง' : 'ส่งคำขอ', main)
    ],
    can.headApprove && [
      button('return', 'ส่งกลับผู้เบิก', { className: classes.returnButton }),
      button('head_approve', 'อนุมัติ', main)
    ],
    can.review && [
      saveButton('บันทึกการแก้ไข'),
      button('return', 'ส่งกลับผู้เบิก', { className: classes.returnButton }),
      button('review', 'ตรวจสอบแล้ว ส่งอนุมัติ', main)
    ],
    can.approve && [
      button('return', 'ไม่อนุมัติ ส่งกลับผู้เบิก', { className: classes.returnButton }),
      button('approve', 'อนุมัติและส่งต่อ', main)
    ],
    (can.complete || can.assign) && [
      can.assign && button('assign', 'เปลี่ยนผู้รับผิดชอบ', { disabled: busy || !accountantId }),
      can.complete && saveButton('บันทึกการแก้ไข'),
      can.complete && button('complete', 'ทำรายการสำเร็จ', { ...main, disabled: busy || !paid || !pvNo.trim() || (differs && !note.trim()) })
    ]
  ];

  return (
    <Box mt={3}>
      <Typography variant="h4" gutterBottom>สถานะคำขอ</Typography>
      <Grid container spacing={2}>
        {STEPS.map((title, step) => (
          <Grid item xs={12} sm={6} lg={4} xl key={title}>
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
                      id="payment-request-pvNo"
                      label="เลข PV"
                      inputProps={{ maxLength: 50 }}
                      value={pvNo}
                      onChange={(event) => onPvNo(event.target.value)}
                    />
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
                    label={noteLabel}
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
  pvNo: PropTypes.string.isRequired,
  onPvNo: PropTypes.func.isRequired,
  busy: PropTypes.bool.isRequired,
  onSave: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired
};

export default StatusSteps;
