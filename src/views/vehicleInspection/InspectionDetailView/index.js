import React from 'react';
import PropTypes from 'prop-types';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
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
import { INSPECTION_CHECKLIST_ITEMS } from '../inspectionChecklist';
import RegistrationPlate from '../InspectionHistoryView/RegistrationPlate';
import { findInspectionHistoryFixture } from '../inspectionHistoryFixtures';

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
  image: {
    display: 'block', maxWidth: '100%', maxHeight: 240, objectFit: 'contain'
  },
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
  const location = useLocation();
  const { inspectionId } = useParams();
  let record = location.state && location.state.record;
  if (!record && process.env.NODE_ENV === 'development') {
    record = findInspectionHistoryFixture(inspectionId);
  }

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
            ? `${record.factoryName || 'โรงงาน'} · ปี ${record.year || '—'} รอบที่ ${record.roundNumber || '—'}`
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
              {record && (
                <Button className={classes.action} color="primary" variant="contained" onClick={openDocuments}>
                  ส่งออกเอกสาร
                </Button>
              )}
            </Box>
          )}
        />

        {process.env.NODE_ENV === 'development' && record && record.isSynthetic && (
          <Alert severity="warning" className={classes.header}>
            Development preview: รายละเอียดนี้เป็นข้อมูลสังเคราะห์ ไม่ใช่ผลตรวจจริง
          </Alert>
        )}

        {!record && (
          <Alert severity="info">
            ยังไม่มี API สำหรับโหลดประวัติผลตรวจ รายละเอียดนี้เป็นแบบอ่านอย่างเดียว
            และจะแสดงเมื่อมีข้อมูลจริง
          </Alert>
        )}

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
                  <Grid item xs={12} sm={6} md={4}><DataItem label="วันที่ตรวจ" value={record.inspectionDate} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="พนักงานขับรถ" value={record.driverName} /></Grid>
                  <Grid item xs={12} sm={6} md={4}><DataItem label="โรงงาน" value={record.factoryName} /></Grid>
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
                  <Grid item xs={12} sm={6} md={4}><DataItem label="กำหนดตรวจใหม่" value={record.reinspectionDate} /></Grid>
                  <Grid item xs={12} sm={6} md={4}>
                    <Typography className={classes.label}>ผลตรวจรวม</Typography>
                    <Typography className={getOverallStatusClass(record.result, classes)}>
                      {getResultLabel(record.result)}
                    </Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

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
                      <Typography className={classes.addition} key={item.id || index}>
                        {[item.name, item.description].filter(Boolean).join(' — ') || '—'}
                      </Typography>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>

            {Array.isArray(record.attachments) && record.attachments.length > 0 && (
              <Card className={classes.card}>
                <CardContent>
                  <Typography className={classes.title} variant="h5">ภาพแนบข้อบกพร่อง</Typography>
                  <Grid container spacing={2}>
                    {record.attachments.map((attachment, index) => (
                      <Grid item xs={12} sm={6} md={4} key={attachment.id || index}>
                        <img className={classes.image} src={attachment.url} alt={attachment.name || `ภาพแนบ ${index + 1}`} />
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </Box>
    </Page>
  );
}

export default InspectionDetailView;
