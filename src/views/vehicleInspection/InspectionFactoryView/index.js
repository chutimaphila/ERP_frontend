import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Hidden,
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
import RegistrationPlate from '../InspectionHistoryView/RegistrationPlate';
import { buildDocumentManagementUrl } from '../documentManagementUtils';
import { loadInspectionHistory } from '../inspectionHistoryService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';

const dateText = (value) => (value ? formatThaiInspectionDate(value) : '—');
const resultText = (record) => {
  const label = { PASSED: 'ผ่าน', FAILED: 'รอแก้ไข' }[record.result] || record.result || '—';
  return record.isCorrection ? `${label} (รายการแก้ไข)` : label;
};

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
  headerAction: { minHeight: 40, [theme.breakpoints.down('xs')]: { width: '100%' } },
  tableCard: { overflowX: 'auto' },
  mobileRecord: { height: '100%' },
  mobileList: { marginTop: theme.spacing(1) },
  mobileAction: { marginTop: theme.spacing(1.5) },
  data: {
    display: 'flex', justifyContent: 'space-between', gap: theme.spacing(1), marginTop: theme.spacing(1)
  },
  label: { color: theme.palette.text.secondary }
}));

export function InspectionFactoryContent({ records = [], loadState = 'unavailable' }) {
  const classes = useStyles();
  const history = useHistory();
  const location = useLocation();
  const { cycleId, factoryId } = useParams();
  const context = location.state || {};
  const { cycle: contextCycle, factory: contextFactory } = context;
  // records come from the history page (router state) or, on a direct visit, from the loader below
  const fallbackRecords = records.filter((record) => (
    String(record.cycleId) === String(cycleId) && String(record.factoryId) === String(factoryId)
  ));
  const fixtureRecord = fallbackRecords[0];
  const cycle = contextCycle || (fixtureRecord ? {
    id: fixtureRecord.cycleId,
    year: fixtureRecord.year,
    roundNumber: fixtureRecord.roundNumber,
    month: fixtureRecord.month,
    monthName: fixtureRecord.monthName,
    inspectionDate: fixtureRecord.inspectionDate
  } : {});
  const factory = contextFactory || (fixtureRecord ? {
    id: fixtureRecord.factoryId,
    name: fixtureRecord.factoryName,
    records: fallbackRecords
  } : {});
  const visibleRecords = fallbackRecords.length > 0 ? fallbackRecords : factory.records || [];
  const visibleLoadState = loadState === 'unavailable' && visibleRecords.length > 0
    ? 'ready' : loadState;
  const factoryName = factory.name || '';
  const title = factoryName || 'รายการตรวจรายโรงงาน';
  const roundDescription = Number.isInteger(cycle.year) && Number.isInteger(cycle.roundNumber)
    ? `ปี ${cycle.year} / รอบที่ ${cycle.roundNumber}` : 'รอบการตรวจที่เลือก';

  const openDocuments = () => history.push(buildDocumentManagementUrl({
    scope: 'factory',
    cycleId,
    factoryId,
  }), {
    documentContext: {
      scope: 'factory',
      cycleId,
      factoryId,
      factoryName,
      year: cycle.year,
      roundNumber: cycle.roundNumber,
      month: cycle.month,
      monthName: cycle.monthName,
      inspectionDate: cycle.inspectionDate,
      records: visibleRecords
    }
  });

  return (
    <Page className={classes.root} title="รายการผลตรวจรายโรงงาน">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / FACTORY RECORDS"
          title={title}
          description={roundDescription}
          icon={<EventOutlinedIcon />}
          actions={(
            <Button
              className={classes.headerAction}
              variant="outlined"
              color="primary"
              startIcon={<ArrowBackIcon />}
              onClick={() => history.push('/app/vehicle-inspection/history')}
            >
              กลับประวัติ
            </Button>
          )}
        />

        {process.env.NODE_ENV === 'development' && visibleRecords.some((record) => record.isSynthetic) && (
          <Alert severity="warning" className={classes.header}>
            Development preview: รายการรถเป็นข้อมูลสังเคราะห์สำหรับทดสอบ ไม่ใช่ผลตรวจจริง
          </Alert>
        )}

        {visibleLoadState === 'unavailable' && (
          <Alert severity="info">
            ยังไม่มี API สำหรับประวัติผลตรวจ จึงยังไม่สามารถแสดงรายการรถ
            หรือเตรียมเอกสารจากข้อมูลจริงได้
          </Alert>
        )}
        {visibleLoadState === 'error' && <Alert severity="error">ไม่สามารถโหลดรายการตรวจของโรงงานนี้ได้</Alert>}
        {(visibleLoadState === 'empty' || (visibleLoadState === 'ready' && visibleRecords.length === 0)) && (
          <Card><CardContent><Typography color="textSecondary">ยังไม่มีรายการตรวจที่บันทึกจริงในรอบนี้</Typography></CardContent></Card>
        )}

        {visibleLoadState === 'ready' && visibleRecords.length > 0 && (
          <>
            <Box display="flex" justifyContent="flex-end" mb={1.5}>
              <Button color="primary" variant="contained" onClick={openDocuments}>ส่งออกเอกสารโรงงาน</Button>
            </Box>
            <Hidden smDown>
              <Card className={classes.tableCard}>
                <Table size="small" aria-label="รายการผลตรวจรายโรงงาน">
                  <TableHead>
                    <TableRow>
                      <TableCell>เบอร์รถ (VH_CODE)</TableCell>
                      <TableCell>ทะเบียน</TableCell>
                      <TableCell>วันที่ตรวจ</TableCell>
                      <TableCell>ผลตรวจ</TableCell>
                      <TableCell>กำหนดตรวจใหม่</TableCell>
                      <TableCell>รายละเอียด</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleRecords.map((record) => (
                      <TableRow key={record.inspectionId}>
                        <TableCell>{record.vehicleCode || '—'}</TableCell>
                        <TableCell>
                          <RegistrationPlate
                            registrationPlate={record.registrationPlate}
                            province={record.province}
                          />
                        </TableCell>
                        <TableCell>{dateText(record.inspectionDate)}</TableCell>
                        <TableCell>{resultText(record)}</TableCell>
                        <TableCell>{dateText(record.reinspectionDate)}</TableCell>
                        <TableCell>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => history.push(
                              `/app/vehicle-inspection/history/${record.inspectionId}`,
                              { record }
                            )}
                          >
                            ดูผลตรวจ
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </Hidden>
            <Hidden mdUp>
              <Grid container spacing={2} className={classes.mobileList}>
                {visibleRecords.map((record) => (
                  <Grid item xs={12} sm={6} key={record.inspectionId}>
                    <Card className={classes.mobileRecord}>
                      <CardContent>
                        <RegistrationPlate
                          registrationPlate={record.registrationPlate}
                          province={record.province}
                        />
                        <Box className={classes.data}>
                          <Typography className={classes.label}>เบอร์รถ</Typography>
                          <Typography>{record.vehicleCode || '—'}</Typography>
                        </Box>
                        <Box className={classes.data}>
                          <Typography className={classes.label}>วันที่ตรวจ</Typography>
                          <Typography>{dateText(record.inspectionDate)}</Typography>
                        </Box>
                        <Box className={classes.data}>
                          <Typography className={classes.label}>ผลตรวจ</Typography>
                          <Typography>{resultText(record)}</Typography>
                        </Box>
                        <Button
                          fullWidth
                          className={classes.mobileAction}
                          variant="outlined"
                          onClick={() => history.push(
                            `/app/vehicle-inspection/history/${record.inspectionId}`,
                            { record }
                          )}
                        >
                          ดูผลตรวจ
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Hidden>
          </>
        )}
      </Box>
    </Page>
  );
}

InspectionFactoryContent.propTypes = {
  records: PropTypes.arrayOf(PropTypes.object),
  loadState: PropTypes.oneOf(['loading', 'error', 'unavailable', 'empty', 'ready'])
};

/** Uses the records passed from the history page; loads them on a direct visit or refresh. */
function InspectionFactoryView() {
  const location = useLocation();
  const passed = location.state && location.state.factory && location.state.factory.records;
  const [state, setState] = useState({ records: [], loadState: passed ? 'unavailable' : 'loading' });
  useEffect(() => {
    if (passed) return undefined;
    let active = true;
    loadInspectionHistory()
      .then((records) => { if (active) setState({ records, loadState: 'ready' }); })
      .catch(() => { if (active) setState({ records: [], loadState: 'error' }); });
    return () => { active = false; };
  }, [passed]);
  return <InspectionFactoryContent records={state.records} loadState={state.loadState} />;
}

export default InspectionFactoryView;
