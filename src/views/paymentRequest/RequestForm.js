import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, Button, Grid, IconButton, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Autocomplete } from '@material-ui/lab';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import DeleteOutlinedIcon from '@material-ui/icons/DeleteOutlined';
import DateField from 'src/components/DateField';
import {
  BANKS, EXPENSE_TYPES, PAY_METHODS, SIGNERS, dateText, dateTimeText,
  lineAmount, money, newItem, totalOf
} from './paymentRequestUtils';
import { getBangkokDateString } from '../vehicleInspection/vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  label: { color: theme.palette.text.secondary, fontSize: 12 },
  value: { overflowWrap: 'anywhere' },
  // "ผู้เบิกเงิน ........ | ผู้ตรวจสอบ ........ | ผู้อนุมัติ ........", the date under each
  signatures: {
    display: 'flex',
    marginTop: theme.spacing(3),
    [theme.breakpoints.down('xs')]: { display: 'block' }
  },
  signer: {
    flex: '1 1 0',
    minWidth: 0,
    padding: theme.spacing(0, 2),
    '&:first-child': { paddingLeft: 0 },
    '&:last-child': { paddingRight: 0 },
    '& + &': { borderLeft: '1px solid #D9E4EB' },
    [theme.breakpoints.down('xs')]: {
      '&&': { padding: theme.spacing(2, 0), borderLeft: 0 },
      '& + &': { borderTop: '1px solid #D9E4EB' }
    }
  },
  signLine: { display: 'flex', alignItems: 'flex-end' },
  signLabel: { flex: '0 0 auto', maxWidth: 84, marginRight: theme.spacing(1) },
  signPicture: {
    flex: '1 1 0',
    minWidth: 0,
    height: 80,
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    borderBottom: `1px dotted ${theme.palette.text.secondary}`,
    '& img': { maxWidth: '100%', maxHeight: 76, objectFit: 'contain' }
  },
  signText: { minHeight: 20, textAlign: 'center', overflowWrap: 'anywhere' },
  table: {
    minWidth: 860,
    marginTop: theme.spacing(3),
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 },
    '& td': { padding: theme.spacing(1) }
  },
  // beside the action box there is less room
  compact: { [theme.breakpoints.up('md')]: { minWidth: 600 } },
  number: { '& input': { textAlign: 'right' } },
  total: { fontWeight: 700, fontSize: 16, borderBottom: 0 },
  last: { borderBottom: 0 },
  totalLabel: {},
  remove: {},
  first: {},
  wide: {},
  sum: {},
  // phones and small tablets: each line of the table becomes a card with its own labels
  [theme.breakpoints.down('sm')]: {
    table: {
      display: 'block',
      minWidth: 0,
      '& thead': { display: 'none' },
      '& tbody': { display: 'block' },
      '& tr': {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
        marginBottom: theme.spacing(2),
        padding: theme.spacing(1),
        border: '1px solid #D9E4EB',
        borderRadius: 10
      },
      '& td': { display: 'block', borderBottom: 0, overflowWrap: 'anywhere' },
      '& td[data-label]': { textAlign: 'left' },
      '& td[data-label]::before': {
        content: 'attr(data-label)',
        display: 'block',
        marginBottom: theme.spacing(0.5),
        color: theme.palette.text.secondary,
        fontSize: 12
      },
      '& tr:last-child': { marginBottom: 0, padding: 0, border: 0 }
    },
    totalLabel: { textAlign: 'left' },
    wide: { gridColumn: '1 / -1' },
    first: { gridRow: 1 },
    // on the first field's label line, at its right end
    remove: {
      gridColumn: 2, gridRow: 1, justifySelf: 'end', '&&': { padding: 0 }
    },
    sum: {
      gridColumn: '1 / -1',
      order: 1,
      fontWeight: 700,
      '&&[data-label]': {
        display: 'flex', flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between'
      }
    },
    last: { gridColumn: '1 / -1', '&:empty': { display: 'none !important' }, '& button': { width: '100%', minHeight: 44 } }
  }
}));

/** "แบบฟอร์ม" tab: fields while the user may edit, plain text otherwise. */
function RequestForm({
  form, person, signatures, editable, compact, onChange
}) {
  const classes = useStyles();
  const set = (field) => (event) => onChange({ ...form, [field]: event.target.value });
  const setItem = (key, field) => (event) => {
    const { value } = event.target;
    onChange({
      ...form,
      items: form.items.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    });
  };

  const text = (label, value, xs = 12, md = 4) => (
    <Grid item xs={xs} sm={md === 4 ? 6 : 12} md={md} key={label}>
      <Typography className={classes.label}>{label}</Typography>
      <Typography className={classes.value}>{value || '-'}</Typography>
    </Grid>
  );
  const field = (name, label, shown, {
    md = 4, as: Field = TextField, ...props
  } = {}, children) => (editable ? (
    <Grid item xs={12} sm={md === 4 ? 6 : 12} md={md} key={name}>
      <Field
        fullWidth
        required
        variant="outlined"
        size="small"
        id={`payment-request-${name}`}
        label={label}
        value={form[name]}
        onChange={set(name)}
        {...props}
      >
        {children}
      </Field>
    </Grid>
  ) : text(label, shown, 12, md));
  const options = (labels) => Object.keys(labels).map((value) => (
    <MenuItem key={value} value={value}>{labels[value]}</MenuItem>
  ));
  const cell = (item, name, label, {
    inputProps, className, placeholder, shown
  } = {}) => (editable ? (
    <TextField
      fullWidth
      variant="outlined"
      size="small"
      value={item[name]}
      onChange={setItem(item.key, name)}
      inputProps={{ 'aria-label': label, maxLength: 255, ...inputProps }}
      className={className}
      placeholder={placeholder}
    />
  ) : (shown || item[name] || '-'));

  return (
    <Box p={{ xs: 2, sm: 3 }}>
      <Grid container spacing={2}>
        {text('ผู้เบิก', person.name)}
        {text('ตำแหน่ง', person.position, 6)}
        {text('แผนก', person.department, 6)}
        {field('title', 'เรื่องที่ขอเบิก', form.title, { md: 8, inputProps: { maxLength: 255 } })}
        {editable
          ? field('dueDate', 'วันที่ต้องทำจ่าย', '', {
            as: DateField,
            InputLabelProps: { shrink: true },
            inputProps: { min: getBangkokDateString() }
          })
          : text('วันที่ต้องทำจ่าย', dateText(form.dueDate))}
        {field('expenseType', 'ประเภทค่าใช้จ่าย', EXPENSE_TYPES[form.expenseType], { select: true }, options(EXPENSE_TYPES))}
        {form.expenseType === 'other'
          && field('expenseTypeOther', 'ระบุค่าใช้จ่ายอื่นๆ', form.expenseTypeOther, { inputProps: { maxLength: 255 } })}
        {field('payMethod', 'รูปแบบการรับเงิน', PAY_METHODS[form.payMethod], { select: true }, options(PAY_METHODS))}
        {form.payMethod === 'transfer' && (
          <>
            {editable ? (
              <Grid item xs={12} sm={6} md={4}>
                <Autocomplete
                  freeSolo
                  forcePopupIcon
                  openOnFocus
                  openText="แสดงตัวเลือก"
                  closeText="ปิดตัวเลือก"
                  options={BANKS}
                  inputValue={form.bankName}
                  value={form.bankName || null}
                  onInputChange={(event, value) => {
                    // fires once on mount with the same value; that is not an edit
                    if (value !== form.bankName) onChange({ ...form, bankName: value });
                  }}
                  renderInput={(params) => (
                    <TextField {...params} required variant="outlined" size="small" label="ธนาคาร" />
                  )}
                  id="payment-request-bankName"
                />
              </Grid>
            ) : text('ธนาคาร', form.bankName)}
            {field('accountName', 'ชื่อเจ้าของบัญชี', form.accountName, { inputProps: { maxLength: 255 } })}
            {field('accountNumber', 'เลขบัญชี', form.accountNumber, { inputProps: { inputMode: 'numeric', maxLength: 30 } })}
            {field('branchCode', 'รหัสสาขา (ถ้าทราบ)', form.branchCode, { required: false, inputProps: { inputMode: 'numeric', maxLength: 10 } })}
          </>
        )}
      </Grid>

      <TableContainer>
        <Table className={clsx(classes.table, compact && classes.compact)}>
          <TableHead>
            <TableRow>
              <TableCell width="34%">รายการ</TableCell>
              <TableCell width="11%" align="right">จำนวน</TableCell>
              <TableCell width="15%" align="right">ราคาต่อหน่วย</TableCell>
              <TableCell width="14%" align="right">รวม (บาท)</TableCell>
              <TableCell>หมายเหตุ</TableCell>
              {editable && <TableCell width={56} />}
            </TableRow>
          </TableHead>
          <TableBody>
            {form.items.map((item, index) => (
              <TableRow key={item.key}>
                <TableCell className={clsx(classes.wide, classes.first)} data-label={`รายการที่ ${index + 1}`}>
                  {cell(item, 'description', `รายการที่ ${index + 1}`, { placeholder: 'รายละเอียดค่าใช้จ่าย' })}
                </TableCell>
                <TableCell align="right" data-label="จำนวน">
                  {cell(item, 'quantity', `จำนวนของรายการที่ ${index + 1}`, { className: classes.number, inputProps: { inputMode: 'decimal' } })}
                </TableCell>
                <TableCell align="right" data-label="ราคาต่อหน่วย">
                  {cell(item, 'unitPrice', `ราคาต่อหน่วยของรายการที่ ${index + 1}`, {
                    className: classes.number, inputProps: { inputMode: 'decimal' }, shown: money(item.unitPrice)
                  })}
                </TableCell>
                <TableCell align="right" className={classes.sum} data-label="รวม (บาท)">
                  {money(lineAmount(item))}
                </TableCell>
                <TableCell className={classes.wide} data-label="หมายเหตุ">
                  {cell(item, 'remark', `หมายเหตุของรายการที่ ${index + 1}`, { placeholder: 'ถ้ามี' })}
                </TableCell>
                {editable && (
                  <TableCell className={classes.remove}>
                    <IconButton
                      size="small"
                      aria-label={`ลบรายการที่ ${index + 1}`}
                      disabled={form.items.length === 1}
                      onClick={() => onChange({
                        ...form, items: form.items.filter(({ key }) => key !== item.key)
                      })}
                    >
                      <DeleteOutlinedIcon />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
            <TableRow>
              <TableCell className={classes.last}>
                {editable && (
                  <Button
                    color="primary"
                    variant="outlined"
                    size="small"
                    startIcon={<AddOutlinedIcon />}
                    onClick={() => onChange({ ...form, items: form.items.concat(newItem()) })}
                  >
                    เพิ่มรายการ
                  </Button>
                )}
              </TableCell>
              <TableCell className={clsx(classes.total, classes.totalLabel)} colSpan={2} align="right">
                รวมทั้งสิ้น
              </TableCell>
              <TableCell className={classes.total} align="right">{money(totalOf(form.items))}</TableCell>
              <TableCell className={classes.last} colSpan={2} />
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      {signatures && (
        <div className={classes.signatures}>
          {Object.keys(SIGNERS).map((part) => {
            const signed = signatures[part];
            return (
              <div className={classes.signer} key={part}>
                <div className={classes.signLine}>
                  <Typography variant="body2" className={classes.signLabel}>{SIGNERS[part]}</Typography>
                  <div className={classes.signPicture}>
                    {signed && <img src={signed.image} alt={`ลายเซ็น${SIGNERS[part]}`} />}
                  </div>
                </div>
                <Typography variant="body2" className={classes.signText}>{signed ? signed.name : ''}</Typography>
                <Typography variant="body2" color="textSecondary" className={classes.signText}>
                  {signed ? `วันที่ ${dateTimeText(signed.signedAt)} น.` : 'วันที่ ....................'}
                </Typography>
              </div>
            );
          })}
        </div>
      )}
    </Box>
  );
}

RequestForm.propTypes = {
  form: PropTypes.object.isRequired,
  person: PropTypes.shape({
    name: PropTypes.string, position: PropTypes.string, department: PropTypes.string
  }).isRequired,
  /** owner, reviewer, approver: each null until signed; all of it null while the owner edits */
  signatures: PropTypes.objectOf(PropTypes.shape({
    image: PropTypes.string, name: PropTypes.string, signedAt: PropTypes.string
  })),
  editable: PropTypes.bool.isRequired,
  /** only the owner sets it; Account edits the rest */
  compact: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired
};

RequestForm.defaultProps = { signatures: null };

export default RequestForm;
