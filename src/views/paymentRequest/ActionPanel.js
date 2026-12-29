import React from 'react';
import PropTypes from 'prop-types';
import {
  Button, Card, FormControl, FormControlLabel, FormLabel, InputAdornment, MenuItem, Radio,
  RadioGroup, TextField, Typography, makeStyles
} from '@material-ui/core';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import RequestSignature, { signatureShape } from './RequestSignature';
import {
  SIGNED_AS, SIGNERS, STATUSES, WHT_RATES, money, netOf, paidAmountOf,
  whtRateOf
} from './paymentRequestUtils';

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
  // small enough for all five in one row of the narrow box
  rates: {
    marginTop: theme.spacing(1),
    '& legend': { fontSize: 12 },
    '& label': { margin: theme.spacing(0, 1, 0, 0) },
    '& .MuiRadio-root': { padding: theme.spacing(0.75, 0.5, 0.75, 0) },
    '& .MuiFormControlLabel-label': { fontSize: 14 }
  },
  // like the foot of a bill: every amount at the right edge, the net one large and editable
  sums: {
    margin: theme.spacing(1, 0),
    padding: theme.spacing(2),
    borderRadius: 10,
    backgroundColor: '#F4F7F9'
  },
  sumRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: theme.spacing(0.5),
    fontSize: 14,
    color: theme.palette.text.secondary,
    '& > :last-child': { minWidth: 120, textAlign: 'right', color: theme.palette.text.primary }
  },
  net: {
    marginTop: theme.spacing(1),
    paddingTop: theme.spacing(1.5),
    borderTop: '1px solid #D9E4EB',
    textAlign: 'right',
    '& > label': { fontSize: 14, fontWeight: 700 },
    '& input': {
      padding: theme.spacing(0.5, 0),
      textAlign: 'right',
      fontSize: 26,
      fontWeight: 700,
      color: theme.palette.primary.main
    },
    '& p[id$="helper-text"]': { textAlign: 'right' }
  },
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
  paidAmount, onPaidAmount, wht, onWht, pvNo, onPvNo, signature, onSignature, signerName,
  busy, onSave, onAction, children
}) {
  const classes = useStyles();
  const { can, status, waitingFor = [] } = request;
  // whoever pays does not hand the work on: that is for the General Manager
  const reassigns = can.assign && !can.complete;
  const title = titleOf(request);
  const signs = Object.keys(SIGNED_AS).find((action) => can[action]);
  let people = '';
  if (waitingFor.length) people = `ผู้อนุมัติ: ${waitingFor.join(', ')}`;
  else if (request.accountantName) people = `ผู้รับผิดชอบ: ${request.accountantName}`;

  const paid = paidAmountOf(paidAmount);
  let paidHint = 'กรอกก่อนจึงจะกดทำรายการสำเร็จได้';
  const whtRate = whtRateOf(wht);
  const badRate = Number.isNaN(whtRate);
  const net = netOf(total, whtRate || 0);
  const differs = Boolean(paid) && Number(paid) !== net;
  // with tax withheld, what is not paid is the tax, so it cannot be below zero
  const tooMuch = whtRate > 0 && Number(paid) > total;
  if (tooMuch) paidHint = `ต้องไม่เกินยอดในใบ ${money(total)} บาท`;
  else if (paid) paidHint = differs ? `ไม่ตรงกับ${whtRate ? 'ยอดที่คำนวณ' : 'ยอดในใบ'} ${money(net)} บาท ต้องใส่หมายเหตุ` : 'ถ้าแก้ไขยอด ต้องใส่หมายเหตุทุกครั้ง';
  else if (paidAmount.trim()) paidHint = 'ต้องเป็นตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง';
  let noteLabel = can.return ? 'หมายเหตุ (ต้องใส่เมื่อส่งกลับ)' : 'หมายเหตุ (ถ้ามี)';
  if (differs) noteLabel = 'หมายเหตุ (ยอดไม่ตรง หรือส่งกลับ)';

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
      button('complete', 'ทำรายการสำเร็จ', { ...main, disabled: busy || badRate || !paid || tooMuch || !pvNo.trim() || (differs && !note.trim()) }),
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
              <FormControl component="fieldset" fullWidth className={classes.rates}>
                <FormLabel component="legend">หัก ณ ที่จ่าย</FormLabel>
                <RadioGroup
                  row
                  name="payment-request-whtRate"
                  value={wht.other ? 'other' : wht.text}
                  onChange={(event) => {
                    const other = event.target.value === 'other';
                    onWht({ other, text: other ? '' : event.target.value });
                  }}
                >
                  {WHT_RATES.map((rate) => (
                    <FormControlLabel
                      key={rate}
                      value={rate}
                      control={<Radio color="primary" size="small" />}
                      label={rate === '0' ? 'ไม่หัก' : `${rate}%`}
                    />
                  ))}
                  <FormControlLabel value="other" control={<Radio color="primary" size="small" />} label="อื่นๆ" />
                </RadioGroup>
              </FormControl>
              {wht.other && (
                <TextField
                  fullWidth
                  required
                  autoFocus
                  variant="outlined"
                  size="small"
                  margin="dense"
                  id="payment-request-whtRate"
                  label="เปอร์เซ็นต์ที่หัก"
                  InputProps={{
                    inputProps: { inputMode: 'decimal', maxLength: 5 },
                    endAdornment: <InputAdornment position="end">%</InputAdornment>
                  }}
                  value={wht.text}
                  onChange={(event) => onWht({ other: true, text: event.target.value })}
                  error={Boolean(wht.text.trim()) && badRate}
                  helperText={badRate ? 'มากกว่า 0 แต่ไม่ถึง 100 ทศนิยมไม่เกิน 2 ตำแหน่ง เช่น 1.5' : ''}
                />
              )}
              <div className={classes.sums}>
                <div className={classes.sumRow}>
                  <span>ยอดในใบ</span>
                  <span>{`${money(total)} บาท`}</span>
                </div>
                {whtRate > 0 && (
                  <div className={classes.sumRow}>
                    <span>{`หัก ณ ที่จ่าย ${whtRate}%`}</span>
                    <span>{`-${money(total - (paid && !tooMuch ? Number(paid) : net))} บาท`}</span>
                  </div>
                )}
                <div className={classes.net}>
                  <label htmlFor="payment-request-paidAmount">
                    {payMethod === 'cash' ? 'ยอดสุทธิที่ต้องจ่าย' : 'ยอดสุทธิที่ต้องโอน'}
                  </label>
                  <TextField
                    fullWidth
                    id="payment-request-paidAmount"
                    InputProps={{
                      inputProps: { inputMode: 'decimal', maxLength: 20 },
                      startAdornment: <InputAdornment position="start"><EditOutlinedIcon fontSize="small" /></InputAdornment>,
                      endAdornment: <InputAdornment position="end">บาท</InputAdornment>
                    }}
                    value={paidAmount}
                    onChange={(event) => onPaidAmount(event.target.value)}
                    onBlur={() => paid && onPaidAmount(money(paid))}
                    error={tooMuch || !paid}
                    helperText={paidHint}
                  />
                  {differs && <Button size="small" color="primary" onClick={() => onPaidAmount(money(net))}>ใช้ยอดที่คำนวณ</Button>}
                </div>
              </div>
            </>
          )}
          {signs && (
            <RequestSignature
              value={signature}
              label={`ลายเซ็น${SIGNERS[SIGNED_AS[signs]]}`}
              ownerName={signerName}
              stacked={!can.submit}
              disabled={busy}
              onChange={onSignature}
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
            error={differs && !note.trim()}
            helperText={differs && !note.trim() ? 'แก้ไขยอดสุทธิแล้ว ต้องใส่หมายเหตุก่อนทำรายการสำเร็จ' : ''}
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
  /** withholding tax percent, "0" = none; other = typed, not ticked */
  wht: PropTypes.shape({ other: PropTypes.bool, text: PropTypes.string }).isRequired,
  onWht: PropTypes.func.isRequired,
  pvNo: PropTypes.string.isRequired,
  onPvNo: PropTypes.func.isRequired,
  /** of this user, null = not signed yet */
  signature: signatureShape,
  onSignature: PropTypes.func.isRequired,
  signerName: PropTypes.string,
  busy: PropTypes.bool.isRequired,
  onSave: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired,
  /** messages about the last press */
  children: PropTypes.node
};

ActionPanel.defaultProps = { children: null, signature: null, signerName: '' };

export default ActionPanel;
