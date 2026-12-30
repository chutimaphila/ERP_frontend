import React, {
  useEffect, useLayoutEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Paper, Typography, makeStyles
} from '@material-ui/core';
import { Alert, ToggleButton, ToggleButtonGroup } from '@material-ui/lab';
import AddPhotoAlternateOutlinedIcon from '@material-ui/icons/AddPhotoAlternateOutlined';
import CloseIcon from '@material-ui/icons/Close';
import GestureIcon from '@material-ui/icons/Gesture';
import DateField from 'src/components/DateField';
import DocumentScannerDialog from 'src/components/DocumentScanner/DocumentScannerDialog';
import HandwrittenSignatureDialog from 'src/components/HandwrittenSignatureDialog';
import SignatureGuideButton from 'src/components/SignatureGuideButton';
import useCsrfToken from 'src/hooks/useCsrfToken';
import { getPaymentReport, paymentRequestErrorMessage } from 'src/services/paymentRequestService';
import { saveUserSignature } from 'src/services/userSignatureService';
import signatureRequestErrorMessage from 'src/utils/signatureRequestErrorMessage';
import { printHtml } from 'src/utils/tripSheetExport';
import { downloadWorkbook } from 'src/utils/xlsxExport';
import { getBangkokDateString } from '../vehicleInspection/vehicleInspectionDateUtils';
import {
  PARTS, isMonthly, reportFileName, reportHtml, reportWorkbook
} from './paymentReport';

// A4 at 96 dpi
const SHORT_SIDE = 794;
const LONG_SIDE = 1123;

// same layout as the other document windows (SignDocumentDialog, DriverHistoryDocumentDialog)
const useStyles = makeStyles((theme) => ({
  paper: {
    width: '100%', maxWidth: '100%', height: '100%', maxHeight: '100%', margin: 0, borderRadius: 0
  },
  content: {
    backgroundColor: '#edf2f6',
    padding: theme.spacing(1.5),
    [theme.breakpoints.up('md')]: { display: 'flex', flexDirection: 'column', overflow: 'hidden' }
  },
  // flex gap does not render in this app; use child margins
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
    '& > *': { margin: theme.spacing(0.5) }
  },
  period: { width: 190, backgroundColor: '#fff' },
  zoom: { display: 'flex', alignItems: 'center', marginLeft: 'auto' },
  columns: {
    display: 'flex',
    [theme.breakpoints.up('md')]: { flex: '1 1 0', minHeight: 0 },
    [theme.breakpoints.down('sm')]: { flexDirection: 'column' }
  },
  surface: {
    flex: '1 1 0',
    minWidth: 0,
    overflow: 'auto',
    padding: theme.spacing(1.5),
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#e1e8ed',
    [theme.breakpoints.down('sm')]: { flex: '0 0 auto', maxHeight: '50vh' }
  },
  sheet: { margin: '0 auto', overflow: 'hidden', backgroundColor: '#fff' },
  frame: { display: 'block', border: 0, transformOrigin: '0 0' },
  column: {
    flex: '0 0 340px',
    marginLeft: theme.spacing(2),
    padding: theme.spacing(2),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff',
    [theme.breakpoints.up('md')]: { overflowY: 'auto' },
    [theme.breakpoints.down('sm')]: { flex: '0 0 auto', marginLeft: 0, marginTop: theme.spacing(1.5) }
  },
  panel: {
    padding: theme.spacing(2),
    marginTop: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16
  },
  preview: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
    margin: theme.spacing(1, 0),
    border: '1px dashed #38a9d1',
    backgroundColor: '#f1f8fa',
    '& img': { maxWidth: '100%', maxHeight: 92, objectFit: 'contain' }
  },
  buttons: {
    display: 'flex',
    flexWrap: 'wrap',
    margin: theme.spacing(0, -0.5),
    '& > *': { flex: '1 1 auto', margin: theme.spacing(0.5) }
  }
}));

/** The picture in the shape the server sends; refuses one that cannot be shown. */
const measured = (image) => new Promise((resolve, reject) => {
  const picture = new Image();
  picture.onload = () => resolve({
    image, width: picture.naturalWidth, height: picture.naturalHeight
  });
  picture.onerror = () => reject(new Error('The signature picture cannot be read.'));
  picture.src = image;
});

/**
 * "รายงานการจ่าย" of a day or a month: preview, signature, then PDF or Excel (the
 * table only). A person sees and signs only their own box; the other one stays blank.
 */
function ReportDialog({ onClose }) {
  const classes = useStyles();
  const csrfToken = useCsrfToken();
  const today = getBangkokDateString();
  const [mode, setMode] = useState('day');
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState(null);
  // signer's index -> a signature added here, null = removed
  const [signed, setSigned] = useState({});
  const [adding, setAdding] = useState(null); // { index, by: 'draw' | 'photo' }
  const [message, setMessage] = useState(null); // { severity, text }
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [height, setHeight] = useState(LONG_SIDE);
  const [bounds, setBounds] = useState(null);
  const surfaceRef = useRef(null);
  const period = mode === 'day' ? day : month;

  // keep the window beside the sidebar, like the other document windows
  useLayoutEffect(() => {
    const main = document.querySelector('[data-dashboard-main-content]');
    if (!main) return undefined;
    const update = () => {
      const rect = main.getBoundingClientRect();
      setBounds({
        left: Math.max(0, rect.left), right: Math.max(0, window.innerWidth - rect.right)
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    let active = true;
    setReport(null);
    setSigned({});
    setMessage(null);
    setLoadError('');
    if (period) {
      getPaymentReport(period)
        .then((next) => { if (active) setReport(next); })
        .catch((error) => { if (active) setLoadError(paymentRequestErrorMessage(error)); });
    }
    return () => { active = false; };
  }, [period, attempt]);

  const shown = useMemo(() => report && {
    ...report,
    signers: report.signers.map((person, index) => (
      index in signed ? { ...person, signature: signed[index] } : person
    ))
  }, [report, signed]);
  const html = useMemo(() => (shown && shown.rows.length ? reportHtml(shown) : ''), [shown]);
  const width = shown && isMonthly(shown) ? LONG_SIDE : SHORT_SIDE;
  const hasPage = Boolean(html);

  // opens with the whole width of the page in view
  useLayoutEffect(() => {
    const room = surfaceRef.current ? surfaceRef.current.clientWidth - 40 : 0;
    if (hasPage && room > 0) setZoom(Math.min(1, Math.floor((room / width) * 100) / 100));
  }, [bounds, hasPage, width]);

  const setSignature = (index, signature) => {
    setMessage(null);
    setSigned((current) => ({ ...current, [index]: signature }));
  };
  const add = async (index, image) => {
    try {
      setSignature(index, await measured(image));
    } catch (error) {
      setMessage({ severity: 'error', text: 'อ่านรูปลายเซ็นไม่ได้ กรุณาลองใหม่' });
    }
  };
  const undo = (index) => setSigned((current) => {
    const next = { ...current };
    delete next[index];
    return next;
  });
  // one stored signature per account: this replaces the old one
  const store = async ({ name, signature }) => {
    setBusy(true);
    try {
      await saveUserSignature(
        { signature_name: name, signature_image: signature.image }, csrfToken
      );
      setMessage({ severity: 'success', text: 'บันทึกลายเซ็นแล้ว รายงานครั้งต่อไปจะใส่ให้เอง' });
    } catch (error) {
      setMessage({ severity: 'error', text: signatureRequestErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };
  const excel = async () => {
    setBusy(true);
    try {
      downloadWorkbook(await reportWorkbook(shown), `${reportFileName(shown)}.xlsx`);
    } catch (error) {
      setMessage({ severity: 'error', text: 'สร้างไฟล์ Excel ไม่สำเร็จ กรุณาลองใหม่' });
    } finally {
      setBusy(false);
    }
  };
  const stepZoom = (step) => setZoom((value) => (
    Math.min(2, Math.max(0.2, Number((value + step).toFixed(1))))
  ));

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth={false}
      style={bounds}
      classes={{ paper: classes.paper }}
      aria-labelledby="payment-report-title"
    >
      <DialogTitle id="payment-report-title" disableTypography>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Typography variant="h5">ออกเอกสารรายงานการจ่าย</Typography>
          <IconButton aria-label="ปิดหน้าต่างเอกสาร" onClick={onClose} size="small"><CloseIcon /></IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers className={classes.content}>
        <Box className={classes.bar}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={mode}
            onChange={(event, value) => value && setMode(value)}
            aria-label="ช่วงของรายงาน"
          >
            <ToggleButton value="day">รายวัน</ToggleButton>
            <ToggleButton value="month">รายเดือน</ToggleButton>
          </ToggleButtonGroup>
          <DateField
            key={mode}
            className={classes.period}
            size="small"
            variant="outlined"
            id="payment-report-period"
            type={mode === 'day' ? 'date' : 'month'}
            label={mode === 'day' ? 'วันที่จ่าย' : 'เดือนที่จ่าย'}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: mode === 'day' ? today : today.slice(0, 7) }}
            value={period}
            onChange={(event) => (mode === 'day' ? setDay : setMonth)(event.target.value)}
          />
          <Box className={classes.zoom}>
            <Button size="small" aria-label="ย่อเอกสาร" disabled={zoom <= 0.2} onClick={() => stepZoom(-0.2)}>−</Button>
            <Typography variant="body2">{`${Math.round(zoom * 100)}%`}</Typography>
            <Button size="small" aria-label="ขยายเอกสาร" disabled={zoom >= 2} onClick={() => stepZoom(0.2)}>+</Button>
          </Box>
        </Box>
        <Box className={classes.columns}>
          <div className={classes.surface} ref={surfaceRef}>
            {loadError && (
              <Alert
                severity="error"
                action={<Button color="inherit" size="small" onClick={() => setAttempt(attempt + 1)}>ลองใหม่</Button>}
              >
                {loadError}
              </Alert>
            )}
            {!period && <Alert severity="info">เลือกวันที่หรือเดือนก่อน</Alert>}
            {period && !report && !loadError && (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress aria-label="กำลังสร้างตัวอย่างเอกสาร" />
              </Box>
            )}
            {report && !html && (
              <Alert severity="info">{`ไม่มีรายการที่จ่ายใน${mode === 'day' ? 'วัน' : 'เดือน'}นี้`}</Alert>
            )}
            {html && (
              <div className={classes.sheet} style={{ width: width * zoom, height: height * zoom }}>
                <iframe
                  className={classes.frame}
                  style={{ width, height, transform: `scale(${zoom})` }}
                  title="ตัวอย่างรายงานการจ่าย"
                  srcDoc={html}
                  onLoad={({ target }) => {
                    const page = target.contentDocument && target.contentDocument.body;
                    const oneSheet = LONG_SIDE + SHORT_SIDE - width;
                    if (page) setHeight(Math.max(page.offsetHeight, oneSheet));
                  }}
                />
              </div>
            )}
          </div>
          <Box className={classes.column}>
            <Box display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" mb={0.5}>
              <Typography variant="h6">ลายเซ็นเอกสาร</Typography>
              <SignatureGuideButton />
            </Box>
            <Typography variant="body2" color="textSecondary">
              แสดงและเซ็นได้เฉพาะช่องของตัวเอง ถ้าเคยบันทึกลายเซ็นไว้ ระบบใส่ให้แล้ว
            </Typography>
            {message && (
              <Box mt={1}>
                <Alert severity={message.severity} role="status">{message.text}</Alert>
              </Box>
            )}
            {html && !shown.signers.some(({ isSelf }) => isSelf) && (
              <Box mt={1}>
                <Alert severity="info">คุณไม่ได้เป็นผู้เตรียมจ่ายหรือผู้อนุมัติของรายการในช่วงนี้ จึงไม่มีช่องให้เซ็น</Alert>
              </Box>
            )}
            {html && shown.signers.map((person, index) => {
              if (!person.isSelf) return null;
              const { signature } = person;
              const isNew = Boolean(signed[index]);
              return (
                // eslint-disable-next-line react/no-array-index-key
                <Paper className={classes.panel} elevation={0} key={index}>
                  <Typography variant="subtitle1">{PARTS[person.part].label}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {person.position ? `${person.name} (${person.position})` : person.name}
                  </Typography>
                  <Box className={classes.preview}>
                    {signature
                      ? <img src={signature.image} alt={`ลายเซ็น ${person.name}`} />
                      : <Typography variant="body2" color="textSecondary">ยังไม่มีลายเซ็น เว้นช่องไว้</Typography>}
                  </Box>
                  <Box className={classes.buttons}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<GestureIcon />}
                      onClick={() => setAdding({ index, by: 'draw' })}
                    >
                      เซ็นด้วยมือ
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddPhotoAlternateOutlinedIcon />}
                      onClick={() => setAdding({ index, by: 'photo' })}
                    >
                      อัปโหลดรูปลายเซ็น
                    </Button>
                    {isNew && (
                      <Button size="small" variant="outlined" color="primary" disabled={busy || !csrfToken} onClick={() => store(person)}>
                        บันทึกไว้ใช้ครั้งต่อไป (แทนลายเซ็นเดิม)
                      </Button>
                    )}
                    {signature && (
                      <Button size="small" onClick={() => setSignature(index, null)}>นำลายเซ็นออก</Button>
                    )}
                    {index in signed && report.signers[index].signature && (
                      <Button size="small" onClick={() => undo(index)}>ใช้ลายเซ็นที่บันทึกไว้</Button>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
        <Button color="primary" variant="outlined" disabled={busy || !html} onClick={excel}>ดาวน์โหลด Excel</Button>
        <Button color="primary" variant="contained" disabled={busy || !html} onClick={() => printHtml(html)}>พิมพ์ / บันทึก PDF</Button>
      </DialogActions>
      <DocumentScannerDialog
        open={Boolean(adding) && adding.by === 'photo'}
        onClose={() => setAdding(null)}
        onConfirm={({ dataUri }) => add(adding.index, dataUri)}
      />
      <HandwrittenSignatureDialog
        open={Boolean(adding) && adding.by === 'draw'}
        sessionKey={adding ? String(adding.index) : ''}
        onClose={() => setAdding(null)}
        onConfirm={(image) => add(adding.index, image)}
      />
    </Dialog>
  );
}

ReportDialog.propTypes = { onClose: PropTypes.func.isRequired };

export default ReportDialog;
