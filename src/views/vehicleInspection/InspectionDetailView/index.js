import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  makeStyles
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { deleteInspection } from 'src/services/vehicleInspectionRecordService';
import ImageAttachments from '../ImageAttachments';
import NoticeDelivery from './NoticeDelivery';
import { INSPECTION_CHECKLIST_ITEMS } from '../inspectionChecklist';
import RegistrationPlate from '../InspectionHistoryView/RegistrationPlate';
import { loadInspectionDetail } from '../inspectionHistoryService';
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
  action: { minHeight: 40, [theme.breakpoints.down('xs')]: { width: '100%' } },
  card: { marginBottom: theme.spacing(2) },
  title: { marginBottom: theme.spacing(1.5) },
  dataItem: { minWidth: 0 },
  label: { color: theme.palette.text.secondary, fontSize: 12, marginBottom: theme.spacing(0.25) },
  value: { overflowWrap: 'anywhere' },
  statusPass: { color: theme.palette.success.dark, fontWeight: 600 },
  statusFail: { color: theme.palette.error.main, fontWeight: 600 },
  addition: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }
}));

function DataItem({ label, value, className }) {
  const classes = useStyles();
  return (
    <Box className={`${classes.dataItem} ${className || ''}`}>
      <Typography className={classes.label}>{label}</Typography>
      <Typography className={classes.value}>{value || '—'}</Typography>
    </Box>
  );
}
DataItem.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  className: PropTypes.string
};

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

function getOverallStatusClass(result, classes) {
  if (result === 'PASSED' || result === 'PASS') return classes.statusPass;
  if (result === 'FAILED' || result === 'FAIL') return classes.statusFail;
  return undefined;
}

function InspectionDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const { inspectionId } = useParams();
  const { csrfToken, canWrite } = useInspectionSession();
  const [loadState, setLoadState] = useState('loading');
  const [record, setRecord] = useState(null);
  const [notices, setNotices] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    loadInspectionDetail(Number(inspectionId))
      .then((detail) => {
        if (!active) return;
        setRecord(detail.record);
        setNotices(detail.entry.notices || []);
        setLoadState('ready');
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
  const correctionCount = record && !record.isCorrection ? record.correctionIds.length : 0;

  const openDocuments = () => history.push('/app/vehicle-inspection/documents', {
    documentContext: { scope: 'individual', inspectionId, record }
  });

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
          actions={(
            <Box display="flex" gridGap={8} flexWrap="wrap">
              <Button
                className={classes.action}
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => history.goBack()}
              >
                กลับรายการ
              </Button>
              {record && canWrite && record.result !== 'PASSED' && (
                <Button
                  className={classes.action}
                  color="primary"
                  variant="contained"
                  onClick={() => history.push(`/app/vehicle-inspection/corrections/${record.inspectionId}`)}
                >
                  บันทึกรายการแก้ไข
                </Button>
              )}
              {record && canWrite && (
                <Button
                  className={classes.action}
                  variant="outlined"
                  onClick={() => history.push(`/app/vehicle-inspection/history/${record.inspectionId}/edit`)}
                >
                  แก้ไข
                </Button>
              )}
              {record && canWrite && (
                <Button className={classes.action} variant="outlined" onClick={() => setConfirmDelete(true)}>
                  ลบ
                </Button>
              )}
              {record && (
                <Button className={classes.action} color="primary" variant="contained" onClick={openDocuments}>
                  ส่งออกเอกสาร
                </Button>
              )}
            </Box>
          )}
        />

        {loadState === 'loading' && <Typography color="textSecondary">กำลังโหลดผลตรวจ...</Typography>}
        {loadState === 'missing' && <Alert severity="info">ไม่พบผลตรวจนี้ อาจถูกลบไปแล้ว</Alert>}
        {loadState === 'error' && <Alert severity="error">โหลดผลตรวจไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง</Alert>}
        {deleteError && <Alert severity="error" className={classes.header}>{deleteError}</Alert>}

        {record && (
          <>
            <Card className={classes.card}>
              <CardContent>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6} md={4}>
                    <DataItem
                      label="รอบการตรวจ"
                      value={record.cycleTitle || `ปี ${record.year || '—'} รอบที่ ${record.roundNumber || '—'}`}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="วันที่ตรวจ" value={formatThaiInspectionDate(record.inspectionDate)} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="พนักงานขับรถ" value={record.driverName} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="บริษัท" value={record.factoryName} /></Grid>
                  <Grid item xs={12} sm={6} md={4}>
                    <Typography className={classes.label}>ทะเบียน</Typography>
                    <RegistrationPlate
                      registrationPlate={record.registrationPlate}
                      province={record.province}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="เบอร์รถ (VH_CODE)" value={record.vehicleCode} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="ประเภทใบขับขี่" value={record.drivingLicenseType} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="ประเภทรถ" value={record.vehicleType} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="เลขไมล์" value={record.mileage} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="ผู้ตรวจ" value={record.inspectorName} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="กำหนดตรวจใหม่" value={record.reinspectionDate ? formatThaiInspectionDate(record.reinspectionDate) : ''} /></Grid>
                  {record.updatedAt && (
                    <Grid item xs={12} sm={6} md={4}>
                      <DataItem label="แก้ไขล่าสุด" value={`${formatThaiInspectionDateTime(`${record.updatedAt.replace(' ', 'T')}+07:00`)} โดย ${record.updatedBy || '—'}`} />
                    </Grid>
                  )}
                  <Grid item xs={12} sm={6} md={4}>
                    <Typography className={classes.label}>ผลตรวจรวม</Typography>
                    <Typography className={getOverallStatusClass(record.result, classes)}>
                      {getResultLabel(record.result)}
                    </Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <NoticeDelivery
              key={record.inspectionId}
              className={classes.card}
              notices={notices}
              canWrite={canWrite}
              csrfToken={csrfToken}
            />

            <Card className={classes.card}>
              <CardContent>
                <Typography className={classes.title} variant="h5">รายการตรวจ 32 ข้อ</Typography>
                <Box overflow="auto">
                  <Table size="small" aria-label="ผลตรวจรายการตรวจ 32 ข้อ">
                    <TableHead>
                      <TableRow>
                        <TableCell>ข้อ</TableCell>
                        <TableCell>รายการ</TableCell>
                        <TableCell>ผล</TableCell>
                        <TableCell>หมายเหตุ</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {INSPECTION_CHECKLIST_ITEMS.map((item) => {
                        const result = getChecklistResult(record, item.id);
                        return (
                          <TableRow key={item.id}>
                            <TableCell>{item.id}</TableCell>
                            <TableCell>{item.label}</TableCell>
                            <TableCell>{getResultLabel(result)}</TableCell>
                            <TableCell>
                              {result && typeof result === 'object'
                                ? result.description || result.remark || '—' : '—'}
                              {result && result.attachments && result.attachments.length > 0 && (
                                <ImageAttachments attachments={result.attachments} readOnly />
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </Box>
                {record.remarks && (
                  <Typography className={classes.addition} paragraph>
                    {record.remarks}
                  </Typography>
                )}
                {Array.isArray(record.additions) && record.additions.length > 0 && (
                  <>
                    <Typography variant="subtitle1">Addition</Typography>
                    {record.additions.map((item, index) => (
                      <Box key={item.id || index}>
                        <Typography className={classes.addition}>
                          {[item.name, item.description].filter(Boolean).join(' — ') || '—'}
                        </Typography>
                        {item.attachments && item.attachments.length > 0 && (
                          <ImageAttachments attachments={item.attachments} readOnly />
                        )}
                      </Box>
                    ))}
                  </>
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
    </Page>
  );
}

export default InspectionDetailView;
