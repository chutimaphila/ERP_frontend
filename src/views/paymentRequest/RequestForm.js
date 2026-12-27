import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Grid, IconButton, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Autocomplete } from '@material-ui/lab';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import DeleteOutlinedIcon from '@material-ui/icons/DeleteOutlined';
import {
  BANKS, EXPENSE_TYPES, PAY_METHODS, dateText, lineAmount, money, newItem, totalOf
} from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  label: { color: theme.palette.text.secondary, fontSize: 12 },
  value: { overflowWrap: 'anywhere' },
  table: {
    minWidth: 860,
    marginTop: theme.spacing(3),
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 },
    '& td': { padding: theme.spacing(1) }
  },
  number: { '& input': { textAlign: 'right' } },
  total: { fontWeight: 700, fontSize: 16, borderBottom: 0 },
  last: { borderBottom: 0 }
}));

/** "แบบฟอร์ม" tab: fields while the user may edit, plain text otherwise. */
function RequestForm({
  form, person, editable, onChange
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

  const text = (label, value) => (
    <Grid item xs={12} sm={6} md={4} key={label}>
      <Typography className={classes.label}>{label}</Typography>
      <Typography className={classes.value}>{value || '-'}</Typography>
    </Grid>
  );
  const field = (name, label, shown, props = {}, children = undefined) => (editable ? (
    <Grid item xs={12} sm={6} md={4} key={name}>
      <TextField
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
      </TextField>
    </Grid>
  ) : text(label, shown));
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
        {text('ตำแหน่ง', person.position)}
        {text('แผนก', person.department)}
        {field('title', 'เรื่องที่ขอเบิก', form.title, { inputProps: { maxLength: 255 } })}
        {field('expenseType', 'ประเภทค่าใช้จ่าย', EXPENSE_TYPES[form.expenseType], { select: true }, options(EXPENSE_TYPES))}
        {form.expenseType === 'other'
          && field('expenseTypeOther', 'ระบุค่าใช้จ่ายอื่นๆ', form.expenseTypeOther, { inputProps: { maxLength: 255 } })}
        {field('neededDate', 'วันที่ต้องการใช้เงิน', dateText(form.neededDate), {
          type: 'date', InputLabelProps: { shrink: true }
        })}
        {field('payMethod', 'รูปแบบการรับเงิน', PAY_METHODS[form.payMethod], { select: true }, options(PAY_METHODS))}
        {form.payMethod === 'transfer' && (
          <>
            {editable ? (
              <Grid item xs={12} sm={6} md={4}>
                <Autocomplete
                  freeSolo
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
          </>
        )}
      </Grid>

      <TableContainer>
        <Table className={classes.table}>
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
                <TableCell>{cell(item, 'description', `รายการที่ ${index + 1}`, { placeholder: 'รายละเอียดค่าใช้จ่าย' })}</TableCell>
                <TableCell align="right">
                  {cell(item, 'quantity', `จำนวนของรายการที่ ${index + 1}`, { className: classes.number, inputProps: { inputMode: 'decimal' } })}
                </TableCell>
                <TableCell align="right">
                  {cell(item, 'unitPrice', `ราคาต่อหน่วยของรายการที่ ${index + 1}`, {
                    className: classes.number, inputProps: { inputMode: 'decimal' }, shown: money(item.unitPrice)
                  })}
                </TableCell>
                <TableCell align="right">{money(lineAmount(item))}</TableCell>
                <TableCell>{cell(item, 'remark', `หมายเหตุของรายการที่ ${index + 1}`, { placeholder: 'ถ้ามี' })}</TableCell>
                {editable && (
                  <TableCell>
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
              <TableCell className={classes.total} colSpan={2} align="right">รวมทั้งสิ้น</TableCell>
              <TableCell className={classes.total} align="right">{money(totalOf(form.items))}</TableCell>
              <TableCell className={classes.last} colSpan={2} />
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

RequestForm.propTypes = {
  form: PropTypes.object.isRequired,
  person: PropTypes.shape({
    name: PropTypes.string, position: PropTypes.string, department: PropTypes.string
  }).isRequired,
  editable: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired
};

export default RequestForm;
