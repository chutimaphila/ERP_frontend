import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  SLIP_FILE_MAX_BYTES, SLIP_FILE_TYPES, SLIP_MAX_FILES, deleteSlipFile, extraLinkErrorCode,
  matchExtraDriver, openBankBook, openSlipFile, saveExtraSlip, showExtraDriver, showExtraSlip,
  uploadSlipFile
} from 'src/services/extraLinkService';
import { printHtml } from 'src/utils/tripSheetExport';
import { vehicleName } from 'src/utils/extraVehicle';
import { thaiDate, thaiDateTime } from '../TripManagementView/tripRows';
import { errorText } from './extraRows';
import {
  BANKS, confirmedRounds, roundText, sizeText, slipContent, slipErrors, slipHtml
} from './slip';
import DriverPicker from './DriverPicker';

const EMPTY = {
  bank: '', branchCode: '', accountNumber: '', accountName: '', phone: ''
};

const formOf = (source) => ({
  bank: source.bank || '',
  branchCode: source.branchCode || '',
  accountNumber: source.accountNumber || '',
  accountName: source.accountName || '',
  phone: source.phone || ''
});

/**
 * Open a file link KPN DRIVER gives for 5 minutes. The tab is opened at the click, before the
 * answer, so the browser doesn't block it as a pop-up.
 */
async function openInTab(getLink) {
  const tab = window.open('', '_blank');
  try {
    const { url } = await getLink();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (err) {
    if (tab) tab.close();
    throw err;
  }
}

const useStyles = makeStyles((theme) => ({
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  rounds: {
    border: '1px solid #D9E4EB', borderRadius: 8, overflow: 'hidden', margin: theme.spacing(1, 0, 2)
  },
  round: {
    display: 'flex', justifyContent: 'space-between', padding: theme.spacing(1, 1.5), borderBottom: '1px solid #D9E4EB', fontSize: 14
  },
  total: {
    display: 'flex', justifyContent: 'space-between', padding: theme.spacing(1, 1.5), background: '#F4F7F9', fontWeight: 700
  },
  field: { marginTop: theme.spacing(2) },
  green: { background: '#15803D', color: '#FFFFFF', '&:hover': { background: '#166534' } },
  paperHead: {
    display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #111827', paddingBottom: theme.spacing(1)
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridGap: theme.spacing(0.5, 2),
    margin: theme.spacing(1.5, 0),
    [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  },
  account: {
    border: '2px solid #111827', borderRadius: 8, padding: theme.spacing(1.5, 2), margin: theme.spacing(2, 0, 1)
  },
  number: { fontSize: 22, fontWeight: 800 },
  center: { textAlign: 'center' },
  two: {
    display: 'grid', gridTemplateColumns: '2fr 1fr', gridGap: theme.spacing(0, 2), [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  },
  filled: {
    background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: theme.spacing(1, 1.5), margin: theme.spacing(2, 0, 0), fontSize: 14
  },
  drop: {
    border: '2px dashed #A78BFA', borderRadius: 10, background: '#FAF5FF', padding: theme.spacing(1.5), marginTop: theme.spacing(2)
  },
  file: {
    display: 'flex', alignItems: 'center', background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: theme.spacing(0.75, 1), marginTop: theme.spacing(1), fontSize: 14
  },
  fileName: {
    flex: 1, minWidth: 0, wordBreak: 'break-all', margin: theme.spacing(0, 1)
  },
  kind: {
    flex: 'none', borderRadius: 6, color: '#FFFFFF', fontSize: 11, fontWeight: 700, padding: '3px 6px'
  },
  attached: { marginTop: theme.spacing(1.5), fontSize: 14 }
}));

const kindOf = (mime) => (mime === 'application/pdf' ? ['PDF', '#DC2626'] : ['รูป', '#2563EB']);

/**
 * "ใบส่งบัญชี" of one extra vehicle's day (2026-12-28): OP checks the confirmed rounds, types the
 * bank account, then prints the slip. A slip made before opens as the slip, with "แก้ไข".
 */
function SlipDialog({
  vehicle, company, date, csrfToken, onClose, onSaved
}) {
  const classes = useStyles();
  const mounted = useRef(true);
  const [slip, setSlip] = useState(null);
  const [form, setForm] = useState({
    ...EMPTY, accountName: (vehicle.link && vehicle.link.driverName) || ''
  });
  // 2026-12-30: the saved driver the form came from, their bank book page, and files to attach
  const [driver, setDriver] = useState(null);
  const [filledFrom, setFilledFrom] = useState('');
  const [useBankBook, setUseBankBook] = useState(false);
  const [pending, setPending] = useState([]); // [{ id, file, bankBook }]
  const pendingSeq = useRef(0);
  const [fileNote, setFileNote] = useState('');
  const [editing, setEditing] = useState(!vehicle.slip);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { busNo } = vehicle;
  const wasMade = useRef(Boolean(vehicle.slip));
  const rounds = confirmedRounds(vehicle);
  const errors = checked ? slipErrors(form) : {};

  useEffect(() => () => {
    mounted.current = false;
  }, []);

  const fill = (saved, how) => {
    setDriver(saved);
    setForm(formOf(saved));
    setUseBankBook(saved.hasBankBook);
    setFilledFrom(how);
  };

  // a new slip fills itself from the saved driver of the link's name / plate (2026-12-30)
  useEffect(() => {
    if (wasMade.current) return;
    matchExtraDriver({ company, date, busNo }, csrfToken)
      .then((saved) => {
        if (mounted.current && saved && saved.accountNumber) fill(saved, 'match');
      })
      .catch(() => {});
  }, [company, date, busNo, csrfToken]);

  const pickDriver = async (picked) => {
    setError('');
    try {
      const saved = await showExtraDriver(picked.id, csrfToken);
      if (mounted.current) fill(saved, 'pick');
    } catch (err) {
      if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
    }
  };

  useEffect(() => {
    if (!wasMade.current) return;
    showExtraSlip({ company, date, busNo }, csrfToken)
      .then((answer) => {
        if (mounted.current) setSlip(answer);
      })
      .catch((err) => {
        if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
      });
  }, [company, date, busNo, csrfToken]);

  const change = (name) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const edit = () => {
    setForm(formOf(slip));
    setPending([]);
    setFileNote('');
    setChecked(false);
    setError('');
    setEditing(true);
  };

  const existing = slip ? slip.files : [];
  const bankBookExtra = useBankBook && driver && driver.hasBankBook ? 1 : 0;
  const room = SLIP_MAX_FILES - existing.length - pending.length - bankBookExtra;

  const addFiles = (event) => {
    const input = event.target;
    const chosen = Array.from(input.files || []);
    input.value = '';
    const refused = [];
    const fit = [];
    chosen.forEach((file) => {
      if (!SLIP_FILE_TYPES.includes(file.type)) refused.push(`${file.name}: แนบได้เฉพาะรูปหรือ PDF`);
      else if (file.size > SLIP_FILE_MAX_BYTES) refused.push(`${file.name}: ใหญ่เกิน 5 MB`);
      else if (fit.length >= room) refused.push(`${file.name}: แนบได้ไม่เกิน ${SLIP_MAX_FILES} ไฟล์`);
      else {
        pendingSeq.current += 1;
        fit.push({ id: pendingSeq.current, file, bankBook: false });
      }
    });
    setPending((current) => current.concat(fit));
    setFileNote(refused.join(' · '));
  };

  const markBankBook = (index) => (event) => {
    const { checked: on } = event.target;
    // only one pending file can be the bank book
    const next = (item, i) => {
      if (i === index) return on;
      return on ? false : item.bankBook;
    };
    setPending((current) => current.map((item, i) => ({ ...item, bankBook: next(item, i) })));
  };

  const removeExisting = async (file) => {
    setError('');
    try {
      await deleteSlipFile({
        company, date, busNo, id: file.id
      }, csrfToken);
      if (mounted.current) {
        setSlip((current) => ({
          ...current, files: current.files.filter((f) => f.id !== file.id)
        }));
      }
    } catch (err) {
      if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
    }
  };

  const open = (file) => openInTab(() => openSlipFile({
    company, date, busNo, id: file.id
  }, csrfToken)).catch((err) => setError(errorText(extraLinkErrorCode(err))));

  const save = async () => {
    setChecked(true);
    if (Object.keys(slipErrors(form)).length) return;
    setBusy(true);
    setError('');
    try {
      const answer = await saveExtraSlip({
        company,
        date,
        busNo,
        ...form,
        driverId: driver ? driver.id : null,
        useBankBook: bankBookExtra === 1
      }, csrfToken);
      // the slip is made; now the files, one by one (a failed one doesn't undo the slip)
      const failed = [];
      for (let i = 0; i < pending.length; i += 1) {
        const item = pending[i];
        try {
          // eslint-disable-next-line no-await-in-loop
          await uploadSlipFile({
            company,
            date,
            busNo,
            file: item.file,
            bankBookFor: item.bankBook && answer.driver ? answer.driver.id : null
          }, csrfToken);
        } catch (err) {
          failed.push(`${item.file.name}: ${errorText(extraLinkErrorCode(err))}`);
        }
      }
      const fresh = pending.length
        ? await showExtraSlip({ company, date, busNo }, csrfToken)
        : answer.slip;
      if (!mounted.current) return;
      setSlip(fresh);
      setPending([]);
      if (answer.driver) setDriver(answer.driver);
      setEditing(false);
      if (failed.length) setError(`ทำใบแล้ว แต่แนบไฟล์ไม่สำเร็จ: ${failed.join(' · ')}`);
      onSaved();
    } catch (err) {
      if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const close = () => {
    if (!busy) onClose();
  };
  const changed = slip !== null && slip.tripCount !== rounds.length;
  const content = slip && !editing ? slipContent({ slip, vehicle }) : null;

  return (
    <Dialog open onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>
        {`ใบส่งบัญชี · ${vehicleName({ ...vehicle, extraVehicle: true })}`}
        <Typography className={classes.muted}>{`${company} · ${thaiDate(date)}`}</Typography>
      </DialogTitle>
      <DialogContent>
        {editing && (
          <>
            <div className={classes.rounds}>
              {rounds.map((round) => (
                <div key={`${round.roundTime}|${round.direction}`} className={classes.round}>
                  <span>{`✓ ${roundText(round)} · ${round.route || '-'}`}</span>
                  <span className={classes.muted}>
                    {round.confirmedAt ? `ยืนยัน ${thaiDateTime(round.confirmedAt)} น.` : 'ยืนยันแล้ว'}
                  </span>
                </div>
              ))}
              <div className={classes.total}>
                <span>รวม</span>
                <span>{`${rounds.length} เที่ยว`}</span>
              </div>
            </div>
            <Typography variant="h6">บัญชีรับเงิน</Typography>
            <Box mt={1.5}><DriverPicker onPick={pickDriver} disabled={busy} /></Box>
            {filledFrom && driver && (
              <div className={classes.filled}>
                {`✓ กรอกบัญชีให้แล้วจากครั้งก่อนของ ${driver.name} · ตรวจแล้วแก้ได้`}
                <br />
                <span className={classes.muted}>
                  เลขบัญชีเปลี่ยน แก้ในช่องข้างล่างได้เลย
                  กด &quot;ทำใบสรุป&quot; แล้วระบบจำค่าใหม่ไว้ใช้ครั้งหน้า
                </span>
              </div>
            )}
            <div className={classes.two}>
              <TextField
                select
                required
                fullWidth
                id="slip-bank"
                label="ธนาคาร"
                variant="outlined"
                size="small"
                className={classes.field}
                value={form.bank}
                onChange={change('bank')}
                error={Boolean(errors.bank)}
                helperText={errors.bank}
              >
                {BANKS.map((bank) => <MenuItem key={bank} value={bank}>{bank}</MenuItem>)}
              </TextField>
              <TextField
                fullWidth
                label="รหัสสาขา"
                variant="outlined"
                size="small"
                className={classes.field}
                value={form.branchCode}
                onChange={change('branchCode')}
                error={Boolean(errors.branchCode)}
                helperText={errors.branchCode || 'ไม่บังคับ'}
                inputProps={{
                  inputMode: 'numeric', maxLength: 12, autoComplete: 'off', 'aria-label': 'รหัสสาขา'
                }}
              />
            </div>
            <TextField
              required
              fullWidth
              label="เลขที่บัญชี"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.accountNumber}
              onChange={change('accountNumber')}
              error={Boolean(errors.accountNumber)}
              helperText={errors.accountNumber}
              inputProps={{
                inputMode: 'numeric', maxLength: 20, autoComplete: 'off', 'aria-label': 'เลขที่บัญชี'
              }}
            />
            <TextField
              required
              fullWidth
              label="ชื่อบัญชี"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.accountName}
              onChange={change('accountName')}
              error={Boolean(errors.accountName)}
              helperText={errors.accountName || 'ให้ตรงกับหน้าสมุดบัญชี'}
              inputProps={{ maxLength: 200, autoComplete: 'off', 'aria-label': 'ชื่อบัญชี' }}
            />
            <TextField
              fullWidth
              label="เบอร์โทร"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.phone}
              onChange={change('phone')}
              error={Boolean(errors.phone)}
              helperText={errors.phone}
              inputProps={{
                inputMode: 'tel', maxLength: 15, autoComplete: 'off', 'aria-label': 'เบอร์โทร'
              }}
            />
            <div className={classes.drop}>
              <strong>
                <span role="img" aria-label="แนบ">📎</span>
                {' เอกสารแนบ'}
              </strong>
              <span className={classes.muted}>{` · รูปหรือ PDF · ไม่เกิน ${SLIP_MAX_FILES} ไฟล์ · ไฟล์ละไม่เกิน 5 MB · ไม่บังคับ`}</span>
              {driver && driver.hasBankBook && (
                <div className={classes.file}>
                  <span className={classes.kind} style={{ background: '#7C3AED' }}>สมุด</span>
                  <span className={classes.fileName}>{`สำเนาสมุดบัญชีของ ${driver.name} (จำไว้จากครั้งก่อน)`}</span>
                  <Button size="small" onClick={() => openInTab(() => openBankBook(driver.id, csrfToken)).catch(() => setError(errorText(null)))}>ดู</Button>
                  <FormControlLabel
                    control={<Checkbox size="small" checked={useBankBook} onChange={(event) => setUseBankBook(event.target.checked)} />}
                    label="แนบใบนี้"
                  />
                </div>
              )}
              {existing.map((file) => {
                const [label, color] = kindOf(file.mime);
                return (
                  <div key={file.id} className={classes.file}>
                    <span className={classes.kind} style={{ background: color }}>{label}</span>
                    <span className={classes.fileName}>{`${file.name} · ${sizeText(file.size)}`}</span>
                    <Button size="small" onClick={() => open(file)}>ดู</Button>
                    <Button size="small" style={{ color: '#B91C1C' }} onClick={() => removeExisting(file)} disabled={busy}>ลบ</Button>
                  </div>
                );
              })}
              {pending.map((item, index) => {
                const [label, color] = kindOf(item.file.type);
                return (
                  <div key={item.id} className={classes.file}>
                    <span className={classes.kind} style={{ background: color }}>{label}</span>
                    <span className={classes.fileName}>{`${item.file.name} · ${sizeText(item.file.size)} · แนบตอนกดทำใบ`}</span>
                    <FormControlLabel
                      control={<Checkbox size="small" checked={item.bankBook} onChange={markBankBook(index)} />}
                      label="เป็นสำเนาสมุดบัญชี"
                    />
                    <Button size="small" style={{ color: '#B91C1C' }} onClick={() => setPending((current) => current.filter((_, i) => i !== index))} disabled={busy}>เอาออก</Button>
                  </div>
                );
              })}
              {room > 0 && (
                <Box mt={1}>
                  <Button variant="outlined" size="small" component="label" disabled={busy}>
                    + เพิ่มไฟล์
                    <input hidden type="file" multiple accept={SLIP_FILE_TYPES.join(',')} onChange={addFiles} aria-label="เพิ่มไฟล์แนบ" />
                  </Button>
                </Box>
              )}
              {fileNote && (
                <Typography className={classes.muted} style={{ color: '#B91C1C', marginTop: 6 }}>
                  {fileNote}
                </Typography>
              )}
              <Typography className={classes.muted} style={{ marginTop: 6 }}>
                ติ๊ก &quot;เป็นสำเนาสมุดบัญชี&quot; แล้วระบบจำไว้ใช้กับคนขับคนนี้ครั้งหน้า
              </Typography>
            </div>
          </>
        )}

        {!editing && !slip && !error && (
          <Box p={4} className={classes.center}><CircularProgress size={28} /></Box>
        )}

        {content && (
          <>
            {changed && (
              <Box mb={2}>
                <Alert severity="warning">
                  {`เที่ยวที่ยืนยันเปลี่ยนจาก ${slip.tripCount} เป็น ${rounds.length} เที่ยว · กดแก้ไข แล้วทำใบใหม่ก่อนพิมพ์`}
                </Alert>
              </Box>
            )}
            <div className={classes.paperHead}>
              <strong>กุ้งพัฒนา</strong>
              <div style={{ textAlign: 'right' }}>
                <strong>ใบสรุปเที่ยวรถเสริม</strong>
                <Typography className={classes.muted}>{`วันที่ทำ ${content.madeAt}`}</Typography>
              </div>
            </div>
            <div className={classes.facts}>
              {content.facts.map(([label, value]) => (
                <div key={label}>
                  <span className={classes.muted}>{`${label} `}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>รอบ</TableCell>
                  <TableCell>สายวิ่ง</TableCell>
                  <TableCell>ยืนยันเมื่อ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {content.rows.map(([round, route, at]) => (
                  <TableRow key={round}>
                    <TableCell>{round}</TableCell>
                    <TableCell>{route}</TableCell>
                    <TableCell>{at}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={2}><strong>รวม</strong></TableCell>
                  <TableCell><strong>{content.total}</strong></TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <div className={classes.account}>
              <Typography className={classes.muted}>บัญชีรับเงิน</Typography>
              <div>{content.bank}</div>
              <div className={classes.number}>{content.account}</div>
              <div>{content.holder}</div>
            </div>
            {existing.length > 0 && (
              <div className={classes.attached}>
                {`📎 เอกสารแนบ ${existing.length} ไฟล์: `}
                {existing.map((file, index) => (
                  <React.Fragment key={file.id}>
                    {index > 0 && ', '}
                    <Button size="small" color="primary" onClick={() => open(file)}>{file.name}</Button>
                  </React.Fragment>
                ))}
              </div>
            )}
            <Box mt={2} mb={1}>
              {content.signature ? (
                <>
                  <img src={content.signature.url} alt="ลายเซ็นคนขับ" style={{ maxWidth: 240, maxHeight: 72, display: 'block' }} />
                  <Typography className={classes.muted}>
                    {`ลายเซ็นคนขับ${content.signature.name ? ` (${content.signature.name})` : ''} · เซ็นจบงานในลิงก์`}
                  </Typography>
                </>
              ) : <Typography className={classes.muted}>คนขับยังไม่ได้เซ็นจบงานในลิงก์</Typography>}
            </Box>
            <Typography className={classes.muted}>{`ผู้ทำ: ${content.by}`}</Typography>
          </>
        )}
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
      </DialogContent>
      <DialogActions>
        {editing ? (
          <>
            <Button onClick={slip ? () => setEditing(false) : close} disabled={busy}>ยกเลิก</Button>
            <Button variant="contained" className={classes.green} onClick={save} disabled={busy || rounds.length === 0}>
              {busy ? 'กำลังบันทึก…' : 'ทำใบสรุป'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={close}>ปิด</Button>
            {slip && <Button color="primary" onClick={edit}>แก้ไข</Button>}
            {slip && (
              <Button
                variant="contained"
                className={classes.green}
                disabled={changed}
                onClick={() => printHtml(slipHtml({ slip, vehicle }))}
              >
                พิมพ์ / บันทึก PDF
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

SlipDialog.propTypes = {
  vehicle: PropTypes.shape({
    busNo: PropTypes.string.isRequired,
    extraNo: PropTypes.number,
    rounds: PropTypes.arrayOf(PropTypes.object).isRequired,
    link: PropTypes.shape({ driverName: PropTypes.string, plate: PropTypes.string }),
    slip: PropTypes.shape({ tripCount: PropTypes.number })
  }).isRequired,
  company: PropTypes.string.isRequired,
  date: PropTypes.string.isRequired,
  csrfToken: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default SlipDialog;
