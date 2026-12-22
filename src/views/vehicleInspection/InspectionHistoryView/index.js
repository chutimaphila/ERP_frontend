import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { groupInspectionHistory, getHistoryFilterOptions } from '../inspectionHistoryUtils';
import { buildDocumentManagementUrl } from '../documentManagementUtils';
import { loadInspectionHistory } from '../inspectionHistoryService';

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
  filters: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2),
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1.5),
    boxShadow: theme.shadows[1]
  },
  filter: {
    minWidth: 180,
    flex: '1 1 180px',
    marginRight: theme.spacing(1.5),
    [theme.breakpoints.down('xs')]: { marginRight: 0 }
  },
  clearFiltersButton: { marginLeft: theme.spacing(0.5) },
  round: { marginBottom: theme.spacing(2) },
  roundTitle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    flexWrap: 'wrap',
    marginBottom: theme.spacing(1)
  },
  tableCard: { overflowX: 'auto' },
  actionGroup: { display: 'flex', gap: theme.spacing(1), flexWrap: 'wrap' },
  empty: { textAlign: 'center', padding: theme.spacing(5, 2) },
  emptyIcon: { fontSize: 40, color: theme.palette.text.secondary, marginBottom: theme.spacing(1) },
  dialogDetails: { display: 'grid', gap: theme.spacing(1) },
  note: { marginTop: theme.spacing(2) }
}));

const initialFilters = { year: 'ALL', round: 'ALL', factory: 'ALL' };

function applyHistoryFilters(yearGroups, filters) {
  return yearGroups
    .filter((group) => filters.year === 'ALL' || String(group.year) === filters.year)
    .map((group) => ({
      ...group,
      cycles: group.cycles
        .filter((cycle) => filters.round === 'ALL'
          || `${cycle.id}:${cycle.roundNumber}` === filters.round)
        .map((cycle) => ({
          ...cycle,
          factories: cycle.factories.filter((factory) => (
            filters.factory === 'ALL' || String(factory.id) === filters.factory
          ))
        }))
        .filter((cycle) => cycle.factories.length > 0)
    }))
    .filter((group) => group.cycles.length > 0);
}

export function InspectionHistoryContent({ records = [], loadState = 'unavailable' }) {
  const classes = useStyles();
  const history = useHistory();
  const [filters, setFilters] = useState(initialFilters);
  const [exportContext, setExportContext] = useState(null);
  const options = useMemo(() => getHistoryFilterOptions(records), [records]);
  const grouped = useMemo(() => groupInspectionHistory(records), [records]);
  const visibleGroups = useMemo(() => applyHistoryFilters(grouped, filters), [grouped, filters]);
  const filtersDisabled = loadState !== 'ready';

  const openDocuments = (context) => {
    history.push(buildDocumentManagementUrl(context), { documentContext: context });
  };

  const clearFilters = () => setFilters(initialFilters);
  const hasFilters = Object.values(filters).some((value) => value !== 'ALL');

  return (
    <Page className={classes.root} title="ประวัติการตรวจ">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / INSPECTION HISTORY"
          title="ประวัติการตรวจ"
          description="ตรวจสอบผลการตรวจยานพาหนะย้อนหลังและจัดการเอกสาร"
          icon={<HistoryOutlinedIcon />}
        />


        <Box className={classes.filters}>
          <TextField
            select
            className={classes.filter}
            label="ปี พ.ศ."
            variant="outlined"
            size="small"
            value={filters.year}
            disabled={filtersDisabled}
            onChange={(event) => setFilters((current) => ({
              ...current,
              year: event.target.value
            }))}
            inputProps={{ 'aria-label': 'กรองประวัติตามปี พ.ศ.' }}
          >
            <MenuItem value="ALL">ทุกปี</MenuItem>
            {options.years.map((year) => (
              <MenuItem key={year} value={String(year)}>{year}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            className={classes.filter}
            label="รอบการตรวจ"
            variant="outlined"
            size="small"
            value={filters.round}
            disabled={filtersDisabled}
            onChange={(event) => setFilters((current) => ({
              ...current,
              round: event.target.value
            }))}
            inputProps={{ 'aria-label': 'กรองประวัติตามรอบการตรวจ' }}
          >
            <MenuItem value="ALL">ทุกรอบ</MenuItem>
            {options.rounds.map((round) => {
              const [, roundNumber] = round.split(':');
              return (
                <MenuItem key={round} value={round}>
                  รอบที่
                  {roundNumber}
                </MenuItem>
              );
            })}
          </TextField>
          <TextField
            select
            className={classes.filter}
            label="บริษัท"
            variant="outlined"
            size="small"
            value={filters.factory}
            disabled={filtersDisabled}
            onChange={(event) => setFilters((current) => ({
              ...current,
              factory: event.target.value
            }))}
            inputProps={{ 'aria-label': 'กรองประวัติตามบริษัท' }}
          >
            <MenuItem value="ALL">ทุกบริษัท</MenuItem>
            {options.factories.map((factory) => (
              <MenuItem key={factory.id} value={String(factory.id)}>{factory.name}</MenuItem>
            ))}
          </TextField>
          <Button
            className={classes.clearFiltersButton}
            variant="outlined"
            onClick={clearFilters}
            disabled={filtersDisabled || !hasFilters}
          >
            ล้างตัวกรอง
          </Button>
        </Box>

        {loadState === 'loading' && (
          <Card>
            <CardContent className={classes.empty}>
              <CircularProgress aria-label="กำลังโหลดประวัติการตรวจ" />
            </CardContent>
          </Card>
        )}
        {loadState === 'error' && (
          <Alert severity="error">ไม่สามารถโหลดประวัติการตรวจได้ กรุณาลองใหม่ภายหลัง</Alert>
        )}
        {loadState === 'unavailable' && (
          <Alert severity="info">
            ยังไม่มี API สำหรับประวัติผลตรวจ รายการรอบตรวจ
            และข้อมูลเอกสารจะแสดงเมื่อ Backend พร้อมใช้งาน
          </Alert>
        )}
        {(loadState === 'ready' || loadState === 'empty') && visibleGroups.length === 0 && (
          <Card>
            <CardContent className={classes.empty}>
              <HistoryOutlinedIcon className={classes.emptyIcon} />
              <Typography variant="h5" color="textPrimary">
                {hasFilters ? 'ไม่พบประวัติที่ตรงกับตัวกรอง' : 'ยังไม่มีประวัติการตรวจ'}
              </Typography>
              <Typography color="textSecondary" className={classes.note}>
                ระบบจะแสดงเฉพาะผลตรวจที่มีการบันทึกจริง
              </Typography>
              {hasFilters && (
                <Button className={classes.note} onClick={clearFilters}>ล้างตัวกรอง</Button>
              )}
            </CardContent>
          </Card>
        )}

        {loadState === 'ready' && visibleGroups.map((yearGroup) => (
          <Box key={yearGroup.year} mb={3}>
            {yearGroup.cycles.map((cycle) => {
              const sourceCycle = grouped.find((group) => group.year === cycle.year)
                .cycles.find((item) => String(item.id) === String(cycle.id));
              return (
                <Box className={classes.round} key={cycle.id}>
                  <Box className={classes.roundTitle}>
                    <Typography variant="h5">
                      ปี
                      {cycle.year}
                      {' '}
                      — รอบที่
                      {cycle.roundNumber}
                    </Typography>
                    <Button
                      color="primary"
                      variant="outlined"
                      onClick={() => setExportContext({
                        scope: 'cycle',
                        cycleId: cycle.id,
                        year: cycle.year,
                        roundNumber: cycle.roundNumber,
                        month: cycle.month,
                        monthName: cycle.monthName,
                        inspectionDate: cycle.inspectionDate,
                        factoryCount: sourceCycle.factories.length,
                        factories: sourceCycle.factories
                      })}
                    >
                      ส่งออกเอกสารทั้งรอบ
                    </Button>
                  </Box>
                  <Card className={classes.tableCard}>
                    <Table size="small" aria-label={`บริษัทในรอบที่ ${cycle.roundNumber}`}>
                      <TableHead>
                        <TableRow>
                          <TableCell>บริษัท</TableCell>
                          <TableCell align="right">ตรวจแล้ว</TableCell>
                          <TableCell align="right">ผ่าน</TableCell>
                          <TableCell align="right">ไม่ผ่าน</TableCell>
                          <TableCell>จัดการ</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {cycle.factories.map((factory) => (
                          <TableRow key={factory.id}>
                            <TableCell>{factory.name || '—'}</TableCell>
                            <TableCell align="right">{factory.summary ? factory.summary.vehicleCount : '—'}</TableCell>
                            <TableCell align="right">{factory.summary ? factory.summary.passedCount : '—'}</TableCell>
                            <TableCell align="right">{factory.summary ? factory.summary.failedCount : '—'}</TableCell>
                            <TableCell>
                              <Box className={classes.actionGroup}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={() => history.push(
                                    `/app/vehicle-inspection/history/cycles/${cycle.id}/factories/${factory.id}`,
                                    { cycle, factory }
                                  )}
                                >
                                  ดูรายการ
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="primary"
                                  onClick={() => setExportContext({
                                    scope: 'factory',
                                    cycleId: cycle.id,
                                    factoryId: factory.id,
                                    factoryName: factory.name,
                                    year: cycle.year,
                                    roundNumber: cycle.roundNumber,
                                    month: cycle.month,
                                    monthName: cycle.monthName,
                                    inspectionDate: cycle.inspectionDate,
                                    records: factory.records,
                                    vehicleCount: factory.summary && factory.summary.vehicleCount
                                  })}
                                >
                                  ส่งออกเอกสาร
                                </Button>
                              </Box>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                </Box>
              );
            })}
          </Box>
        ))}

        <Dialog open={Boolean(exportContext)} onClose={() => setExportContext(null)} fullWidth maxWidth="sm">
          <DialogTitle>จัดเตรียมเอกสาร</DialogTitle>
          {exportContext && (
            <DialogContent>
              <Box className={classes.dialogDetails}>
                <Typography>
                  ปี พ.ศ.:
                  {exportContext.year}
                </Typography>
                <Typography>
                  รอบการตรวจ: รอบที่
                  {exportContext.roundNumber}
                </Typography>
                <Typography>
                  ขอบเขต:
                  {' '}
                  {exportContext.scope === 'cycle' ? 'ทุกบริษัทในรอบนี้' : 'บริษัทที่เลือก'}
                </Typography>
                {exportContext.factoryName && (
                <Typography>
                  บริษัท:
                  {exportContext.factoryName}
                </Typography>
                )}
                <Typography>แบบฟอร์ม: F-MA-008</Typography>
                {exportContext.factoryCount !== undefined && (
                  <Typography>
                    จำนวนบริษัท:
                    {exportContext.factoryCount}
                  </Typography>
                )}
                {exportContext.vehicleCount !== undefined && (
                  <Typography>
                    จำนวนรถ:
                    {exportContext.vehicleCount}
                  </Typography>
                )}
              </Box>
              {exportContext.scope === 'cycle' && filters.factory !== 'ALL' && (
                <Alert className={classes.note} severity="info">
                  เอกสารจะรวมทุกบริษัทในรอบที่เลือก แม้มีตัวกรองบริษัทอยู่
                </Alert>
              )}
            </DialogContent>
          )}
          <DialogActions>
            <Button onClick={() => setExportContext(null)}>ยกเลิก</Button>
            <Button
              color="primary"
              variant="contained"
              disabled={!exportContext}
              onClick={() => {
                const context = exportContext;
                setExportContext(null);
                openDocuments(context);
              }}
            >
              จัดเตรียมเอกสาร
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Page>
  );
}

InspectionHistoryContent.propTypes = {
  records: PropTypes.arrayOf(PropTypes.object),
  loadState: PropTypes.oneOf(['loading', 'error', 'unavailable', 'empty', 'ready'])
};

/** Loads every entry the user may see (Operation: own factories only, filtered by the backend). */
function InspectionHistoryView() {
  const [state, setState] = useState({ records: [], loadState: 'loading' });
  useEffect(() => {
    let active = true;
    loadInspectionHistory()
      .then((records) => { if (active) setState({ records, loadState: records.length ? 'ready' : 'empty' }); })
      .catch(() => { if (active) setState({ records: [], loadState: 'error' }); });
    return () => { active = false; };
  }, []);
  return <InspectionHistoryContent records={state.records} loadState={state.loadState} />;
}

export default InspectionHistoryView;
