import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
  makeStyles
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import DeleteForeverOutlinedIcon from '@material-ui/icons/DeleteForeverOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { deleteInspection } from 'src/services/vehicleInspectionRecordService';
import ImageAttachments from '../ImageAttachments';
import { additionFixAttempts, itemFixAttempts } from '../correctionUtils';
import { loadF003Entry, loadLaterCorrections } from '../f003Entry';
import SignDocumentDialog from '../SignDocumentDialog';
import NoticeDelivery from './NoticeDelivery';
import { INSPECTION_CHECKLIST_ITEMS } from '../inspectionChecklist';
import RegistrationPlate from '../InspectionHistoryView/RegistrationPlate';
import { loadInspectionDetail, toHistoryRecord } from '../inspectionHistoryService';
import { formatThaiInspectionDate, formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  header: { marginBottom: theme.spacing(2) },
  // child margins: flex gap does not render in this app
  toolbar: {
    display: 'flex',
    alignItems: 'flex-start',
    marginBottom: theme.spacing(2),
    '& > * + *': { marginLeft: theme.spacing(1) },
    '& .MuiButton-root': { minHeight: 40 },
    [theme.breakpoints.down('xs')]: {
      flexWrap: 'wrap',
      margin: theme.spacing(-0.5, -0.5, 1.5),
      '& > *, & > * + *': { flex: '1 1 40%', margin: theme.spacing(0.5) }
    }
  },
  // on phones the back link and the two main actions take a full row each
  back: { marginRight: 'auto', [theme.breakpoints.down('xs')]: { flexBasis: '100%', justifyContent: 'flex-start' } },
  main: { [theme.breakpoints.down('xs')]: { flexBasis: '100%' } },
  delete: { color: '#b71c1c', borderColor: '#ef9a9a' },
  document: { textAlign: 'center' },
  card: { marginBottom: theme.spacing(2) },
  cardContent: {
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5), '&:last-child': { paddingBottom: theme.spacing(1.5) } }
  },
  summary: {
    display: 'flex',
    alignItems: 'center',
    paddingBottom: theme.spacing(1.5),
    borderBottom: `1px solid ${theme.palette.divider}`
  },
  summaryText: { flex: '1 1 0', minWidth: 0, margin: theme.spacing(0, 1.5) },
  company: { fontWeight: 600, overflowWrap: 'anywhere' },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    columnGap: theme.spacing(2),
    margin: 0,
    '& > *': { marginTop: theme.spacing(1.5) },
    [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }
  },
  label: { color: theme.palette.text.secondary, fontSize: 12 },
  value: { margin: 0, fontSize: 14, overflowWrap: 'anywhere' },
  pass: { color: '#1b5e20', backgroundColor: '#e8f5e9', fontWeight: 600 },
  fail: { color: '#b71c1c', backgroundColor: '#ffebee', fontWeight: 600 },
  listHeader: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', marginBottom: theme.spacing(1), '& > *': { marginRight: theme.spacing(1) }
  },
  // two columns read top to bottom on wide screens, one on phones
  checklist: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    columnCount: 2,
    columnGap: theme.spacing(4),
    [theme.breakpoints.down('sm')]: { columnCount: 1 }
  },
  item: {
    breakInside: 'avoid',
    padding: theme.spacing(0.75, 1),
    borderBottom: `1px solid ${theme.palette.divider}`
  },
  itemFail: { backgroundColor: '#fff8f8' },
  itemRow: { display: 'flex', alignItems: 'center' },
  itemNo: { flex: '0 0 28px', color: theme.palette.text.secondary, fontSize: 13 },
  itemLabel: {
    flex: '1 1 0', minWidth: 0, fontSize: 14, marginRight: theme.spacing(1)
  },
  itemNote: {
    marginLeft: 28, fontSize: 13, overflowWrap: 'anywhere', color: theme.palette.text.secondary
  },
  fix: {
    margin: theme.spacing(0.75, 0, 0.5),
    padding: theme.spacing(0.75, 1),
    borderRadius: 8,
    borderLeft: '3px solid #f9a825',
    backgroundColor: '#fffde7',
    fontSize: 13,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap'
  },
  fixPassed: { borderLeftColor: '#2e7d32', backgroundColor: '#f1f8e9' },
  fixTitle: { fontWeight: 600 },
  section: { marginTop: theme.spacing(2) },
  addition: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }
}));

function DataItem({ label, value }) {
  const classes = useStyles();
  return (
    <div>
      <dt className={classes.label}>{label}</dt>
      <dd className={classes.value}>{value || '—'}</dd>
    </div>
  );
}
DataItem.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.string };
DataItem.defaultProps = { value: '' };

function getChecklistResult(record, id) {
  const results = record.checklistResults || record.results || {};
  return Array.isArray(results)
    ? results.find((item) => item.itemId === id || item.id === id)
    : results[id];
}

function getResultLabel(result) {
  const value = result && typeof result === 'object' ? result.result : result;
  if (value === 'PASS' || value === 'PASSED') return 'ผ่าน';
  if (value === 'FAIL' || value === 'FAILED') return 'ไม่ผ่าน';
  return value || '—';
}

function ResultChip({ result }) {
  const classes = useStyles();
  const label = getResultLabel(result);
  const className = { ผ่าน: classes.pass, ไม่ผ่าน: classes.fail }[label];
  return <Chip size="small" label={label} className={className} />;
}
ResultChip.propTypes = {
  result: PropTypes.oneOfType([PropTypes.string, PropTypes.shape({ result: PropTypes.string })])
};
ResultChip.defaultProps = { result: '' };

function FixAttempts({ attempts }) {
  const classes = useStyles();
  return attempts.map((attempt) => {
    const passed = attempt.result === 'PASS';
    return (
      <Box key={attempt.id} className={`${classes.fix} ${passed ? classes.fixPassed : ''}`}>
        <div className={classes.fixTitle}>
          {`ผลการแก้ไขครั้งที่ ${attempt.attempt}: ${passed ? 'แก้ไขแล้ว' : 'ยังไม่ผ่าน'}`}
        </div>
        <div>{`${formatThaiInspectionDate(attempt.date)} · ผู้ตรวจซ้ำ ${attempt.inspector || '—'}`}</div>
        {attempt.note && <div>{`หมายเหตุ: ${attempt.note}`}</div>}
        {attempt.attachments.length > 0 && (
          <ImageAttachments attachments={attempt.attachments} readOnly />
        )}
      </Box>
    );
  });
}
FixAttempts.propTypes = {
  attempts: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.number.isRequired,
    attempt: PropTypes.number.isRequired,
    result: PropTypes.string,
    date: PropTypes.string,
    inspector: PropTypes.string,
    note: PropTypes.string,
    attachments: PropTypes.array
  })).isRequired
};

function InspectionDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const { inspectionId } = useParams();
  const { csrfToken, canWrite } = useInspectionSession();
  const [loadState, setLoadState] = useState('loading');
  // entry: the API answer, as the F-MA-003 document needs it; record: the same for this page
  const [{ record, entry }, setDetail] = useState({ record: null, entry: null });
  // the re-checks made after this entry, in the shape of record; null until they are loaded
  const [corrections, setCorrections] = useState(null);
  const [correctionsFailed, setCorrectionsFailed] = useState(false);
  // the entry with its fix dates, while its document is open
  const [signing, setSigning] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [documentError, setDocumentError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    setCorrections(null);
    setCorrectionsFailed(false);
    loadInspectionDetail(Number(inspectionId))
      .then((detail) => {
        if (!active) return;
        setDetail(detail);
        setLoadState('ready');
        loadLaterCorrections(detail.entry)
          .then((later) => {
            if (active) setCorrections(later.map((item) => toHistoryRecord(detail.round, item)));
          })
          .catch(() => {
            if (!active) return;
            setCorrections([]);
            setCorrectionsFailed(true);
          });
      })
      .catch((error) => { if (active) setLoadState(error.code === 'NOT_FOUND' ? 'missing' : 'error'); });
    return () => { active = false; };
  }, [inspectionId]);

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteInspection(record.inspectionId, csrfToken);
      history.push('/app/vehicle-inspection/history');
    } catch (error) {
      setDeleteError('ลบผลตรวจไม่สำเร็จ กรุณาลองใหม่');
      setDeleting(false);
    }
  };
  const openDocument = async () => {
    setPreparing(true);
    setDocumentError('');
    try {
      setSigning(await loadF003Entry(entry));
    } catch (error) {
      setDocumentError('เตรียมเอกสารไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setPreparing(false);
    }
  };
  const failedCount = record
    ? INSPECTION_CHECKLIST_ITEMS.filter((item) => (
      getResultLabel(getChecklistResult(record, item.id)) === 'ไม่ผ่าน'
    )).length : 0;
  // nothing left to record once the latest re-check passed
  const needsCorrection = Boolean(record && corrections)
    && (corrections[corrections.length - 1] || record).result !== 'PASSED';
  const correctionCount = record && !record.isCorrection ? record.correctionIds.length : 0;

  return (
    <Page className={classes.root} title="รายละเอียดผลตรวจ">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / INSPECTION DETAIL"
          title="รายละเอียดผลตรวจ"
          description={record
            ? `${record.isCorrection ? 'รายการแก้ไข · ' : ''}${record.factoryName || 'บริษัท'} · ปี ${record.year || '—'} รอบที่ ${record.roundNumber || '—'}`
            : `Inspection ID: ${inspectionId}`}
          icon={<EventOutlinedIcon />}
        />
        <Box className={classes.toolbar}>
          <Button
            className={classes.back}
            startIcon={<ArrowBackIcon />}
            onClick={() => history.goBack()}
          >
            กลับรายการ
          </Button>
          {record && canWrite && (
            <Button
              className={classes.delete}
              variant="outlined"
              startIcon={<DeleteForeverOutlinedIcon />}
              onClick={() => setConfirmDelete(true)}
            >
              ลบ
            </Button>
          )}
          {record && canWrite && (
            <Button
              variant="outlined"
              startIcon={<EditOutlinedIcon />}
              onClick={() => history.push(`/app/vehicle-inspection/history/${record.inspectionId}/edit`)}
            >
              แก้ไข
            </Button>
          )}
          {record && (
            <Box className={`${classes.document} ${classes.main}`}>
              <Button
                fullWidth
                color="primary"
                variant="outlined"
                startIcon={<DescriptionOutlinedIcon />}
                disabled={preparing}
                onClick={openDocument}
              >
                ส่งออกเอกสาร
              </Button>
              <Typography variant="caption" color="textSecondary" component="p">F-MA-003 Rev.05</Typography>
            </Box>
          )}
          {canWrite && needsCorrection && (
            <Button
              className={classes.main}
              color="primary"
              variant="contained"
              startIcon={<BuildOutlinedIcon />}
              onClick={() => history.push(`/app/vehicle-inspection/corrections/${record.inspectionId}`)}
            >
              บันทึกรายการแก้ไข
            </Button>
          )}
        </Box>

        {loadState === 'loading' && <Typography color="textSecondary">กำลังโหลดผลตรวจ...</Typography>}
        {loadState === 'missing' && <Alert severity="info">ไม่พบผลตรวจนี้ อาจถูกลบไปแล้ว</Alert>}
        {loadState === 'error' && <Alert severity="error">โหลดผลตรวจไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง</Alert>}
        {documentError && <Alert severity="error" className={classes.header}>{documentError}</Alert>}
        {correctionsFailed && (
          <Alert severity="warning" className={classes.header}>โหลดผลการแก้ไขไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง</Alert>
        )}
        {deleteError && <Alert severity="error" className={classes.header}>{deleteError}</Alert>}

        {record && (
          <>
            <Card className={classes.card}>
              <CardContent className={classes.cardContent}>
                <Box className={classes.summary}>
                  <RegistrationPlate
                    registrationPlate={record.registrationPlate}
                    province={record.province}
                  />
                  <Box className={classes.summaryText}>
                    <Typography className={classes.company}>{record.factoryName}</Typography>
                    {record.customerFactory && record.customerFactory !== record.factoryName && (
                      <Typography variant="caption" color="textSecondary">{record.customerFactory}</Typography>
                    )}
                  </Box>
                  <ResultChip result={record.result} />
                </Box>
                <dl className={classes.facts}>
                  <DataItem
                    label="รอบการตรวจ"
                    value={record.cycleTitle || `ปี ${record.year || '—'} รอบที่ ${record.roundNumber || '—'}`}
                  />
                  <DataItem label="วันที่ตรวจ" value={formatThaiInspectionDate(record.inspectionDate)} />
                  <DataItem label="ผู้ตรวจ" value={record.inspectorName} />
                  <DataItem label="เลขไมล์" value={typeof record.mileage === 'number' ? `${record.mileage.toLocaleString('en-US')} กม.` : ''} />
                  <DataItem label="ประเภทรถ" value={record.vehicleType} />
                  <DataItem label="เบอร์รถ" value={record.vehicleCode} />
                  <DataItem label="พขร. ประจำรถ (ปัจจุบัน)" value={record.driverName} />
                  <DataItem label="ประเภทใบขับขี่" value={record.drivingLicenseType} />
                  {record.reinspectionDate && (
                    <DataItem label="กำหนดตรวจใหม่" value={formatThaiInspectionDate(record.reinspectionDate)} />
                  )}
                  {record.updatedAt && (
                    <DataItem label="แก้ไขล่าสุด" value={`${formatThaiInspectionDateTime(`${record.updatedAt.replace(' ', 'T')}+07:00`)} โดย ${record.updatedBy || '—'}`} />
                  )}
                </dl>
              </CardContent>
            </Card>

            <NoticeDelivery
              key={record.inspectionId}
              className={classes.card}
              notices={entry.notices || []}
              canWrite={canWrite}
              csrfToken={csrfToken}
            />

            <Card className={classes.card}>
              <CardContent className={classes.cardContent}>
                <Box className={classes.listHeader}>
                  <Typography variant="h5">รายการตรวจ 32 ข้อ</Typography>
                  {failedCount > 0 && <Chip size="small" className={classes.fail} label={`ไม่ผ่าน ${failedCount} ข้อ`} />}
                </Box>
                <ol className={classes.checklist} aria-label="ผลตรวจรายการตรวจ 32 ข้อ">
                  {INSPECTION_CHECKLIST_ITEMS.map((item) => {
                    const result = getChecklistResult(record, item.id);
                    const note = result && typeof result === 'object'
                      ? result.description || result.remark : '';
                    const failed = getResultLabel(result) === 'ไม่ผ่าน';
                    return (
                      <li key={item.id} className={`${classes.item} ${failed ? classes.itemFail : ''}`}>
                        <Box className={classes.itemRow}>
                          <span className={classes.itemNo}>{item.id}</span>
                          <span className={classes.itemLabel}>{item.label}</span>
                          <ResultChip result={result} />
                        </Box>
                        {note && <Box className={classes.itemNote}>{`หมายเหตุ: ${note}`}</Box>}
                        {result && result.attachments && result.attachments.length > 0 && (
                          <Box ml={3.5}>
                            <ImageAttachments attachments={result.attachments} readOnly />
                          </Box>
                        )}
                        {failed && (
                          <Box ml={3.5}>
                            <FixAttempts attempts={itemFixAttempts(corrections || [], item.id)} />
                          </Box>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {record.remarks && (
                  <Box className={classes.section}>
                    <Typography variant="subtitle1">หมายเหตุรวม</Typography>
                    <Typography className={classes.addition}>{record.remarks}</Typography>
                  </Box>
                )}
                {record.fixedAdditionImages.length > 0 && (
                  <Box className={classes.section}>
                    <Typography variant="subtitle1">รูปหลักฐานรายการเพิ่มเติมที่แก้ไขแล้ว</Typography>
                    <ImageAttachments attachments={record.fixedAdditionImages} readOnly />
                  </Box>
                )}
                {Array.isArray(record.additions) && record.additions.length > 0 && (
                  <Box className={classes.section}>
                    <Typography variant="subtitle1">รายการเพิ่มเติม</Typography>
                    {record.additions.map((item, index) => (
                      <Box key={item.id || index}>
                        <Typography className={classes.addition}>
                          {[item.name, item.description].filter(Boolean).join(' — ') || '—'}
                        </Typography>
                        {item.attachments && item.attachments.length > 0 && (
                          <ImageAttachments attachments={item.attachments} readOnly />
                        )}
                        <FixAttempts attempts={additionFixAttempts(corrections || [], item.name)} />
                      </Box>
                    ))}
                  </Box>
                )}
              </CardContent>
            </Card>

          </>
        )}
      </Box>
      <Dialog open={confirmDelete} onClose={() => !deleting && setConfirmDelete(false)} fullWidth maxWidth="xs">
        <DialogTitle>ลบผลตรวจ</DialogTitle>
        <DialogContent>
          <Typography>
            {record ? `ลบผลตรวจรถทะเบียน ${record.registrationPlate}` : ''}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {correctionCount > 0
              ? `การลบจะลบรายการแก้ไขที่ผูกอยู่ ${correctionCount} รายการและรูปทั้งหมดด้วย ลบแล้วกู้คืนไม่ได้`
              : 'ลบแล้วกู้คืนไม่ได้'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} disabled={deleting}>ยกเลิก</Button>
          <Button color="secondary" variant="contained" onClick={handleDelete} disabled={deleting}>ยืนยัน</Button>
        </DialogActions>
      </Dialog>
      {signing && (
        <SignDocumentDialog
          type="f003"
          data={signing}
          fileName={`F-MA-003_${entry.registrationPlate}_${entry.inspectionDate}.pdf`}
          onClose={() => setSigning(null)}
        />
      )}
    </Page>
  );
}

export default InspectionDetailView;
