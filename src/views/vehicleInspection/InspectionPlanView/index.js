import React, { useCallback, useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import {
  createAppointment, deleteAppointment, getPlan, updateAppointment
} from 'src/services/vehicleInspectionRecordService';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate, formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';

export const PLAN_LOCATIONS = ['K-PATT', 'Office ระยอง'];

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(3) },
  card: { marginBottom: theme.spacing(3) },
  title: { marginBottom: theme.spacing(2) },
  action: { marginLeft: theme.spacing(1), marginBottom: theme.spacing(1) },
  appointment: {
    padding: theme.spacing(2, 0),
    borderBottom: `1px solid ${theme.palette.divider}`,
    '&:last-child': { borderBottom: 0 }
  },
  chip: { marginRight: theme.spacing(1), marginBottom: theme.spacing(1) },
  field: { marginBottom: theme.spacing(2) }
}));

const factoryName = (factory) => factory.shortName || factory.fullName || factory.code || 'ไม่ระบุโรงงาน';

function ackLabel(factory) {
  return factory.acknowledgedBy
    ? `${factoryName(factory)} · รับทราบแล้ว (${factory.acknowledgedBy})`
    : `${factoryName(factory)} · ยังไม่รับทราบ`;
}

const emptyForm = {
  id: null, date: '', location: '', customers: []
};

function InspectionPlanView() {
  const classes = useStyles();
  const history = useHistory();
  const { roundId } = useParams();
  const { csrfToken, canWrite } = useInspectionSession();
  const [round, setRound] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [rounds, loaded] = await Promise.all([
        listInspectionRounds(), getPlan(Number(roundId))
      ]);
      setRound(rounds.find((item) => item.id === Number(roundId)) || null);
      setPlan(loaded);
    } catch (error) {
      setLoadError(error.status === 404 ? 'ไม่พบรอบการตรวจนี้' : 'โหลดแผนตรวจไม่สำเร็จ กรุณาลองใหม่');
    }
  }, [roundId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!canWrite) return;
    fetchVehicleCustomers()
      .then((rows) => setCustomers(rows.map((row) => ({
        code: row.CODE, shortName: row.SHORT_NAME, fullName: row.FULL_NAME
      }))))
      .catch(() => setActionError('โหลดรายชื่อโรงงานไม่สำเร็จ'));
  }, [canWrite]);

  const openForm = (appointment) => {
    setActionError('');
    setForm(appointment ? {
      id: appointment.id,
      date: appointment.date,
      location: appointment.location,
      customers: appointment.factories.map((factory) => ({
        code: factory.code, shortName: factory.shortName, fullName: factory.fullName
      }))
    } : emptyForm);
  };

  const run = async (action, after) => {
    setBusy(true);
    setActionError('');
    try {
      await action();
      after();
      await load();
    } catch (error) {
      setActionError(error.status === 403 ? 'บัญชีนี้ไม่มีสิทธิ์แก้ไขแผนตรวจ' : 'บันทึกไม่สำเร็จ กรุณาตรวจข้อมูลแล้วลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  const saveForm = (event) => {
    event.preventDefault();
    const body = {
      date: form.date,
      location: form.location.trim(),
      customerCodes: form.customers.map((customer) => customer.code)
    };
    run(() => (form.id
      ? updateAppointment({ ...body, id: form.id }, csrfToken)
      : createAppointment({ ...body, roundId: Number(roundId) }, csrfToken)), () => setForm(null));
  };

  const formValid = form && form.date && form.location.trim() && form.customers.length > 0;

  return (
    <Page className={classes.root} title="แผนตรวจรถ">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / PLAN"
          title="แผนตรวจรถ"
          description={round ? round.title : `รอบการตรวจ ${roundId}`}
          icon={<EventOutlinedIcon />}
          actions={(
            <Box>
              <Button className={classes.action} variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => history.push('/app/vehicle-inspection')}>
                กลับรอบการตรวจ
              </Button>
              {canWrite && plan && (
                <Button className={classes.action} color="primary" variant="contained" startIcon={<AddIcon />} onClick={() => openForm(null)}>
                  เพิ่มนัดตรวจ
                </Button>
              )}
            </Box>
          )}
        />
        {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
        {actionError && !form && !deleting && <Alert className={classes.card} severity="error" role="alert">{actionError}</Alert>}
        {!plan && !loadError && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดแผนตรวจ" /></Box>}
        {plan && (
          <>
            <Card className={classes.card}>
              <CardContent>
                <Typography className={classes.title} variant="h5">นัดตรวจ</Typography>
                {plan.appointments.length === 0 && (
                  <Typography color="textSecondary">ยังไม่มีนัดตรวจในรอบนี้</Typography>
                )}
                {plan.appointments.map((appointment) => (
                  <Box className={classes.appointment} key={appointment.id}>
                    <Box display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between">
                      <Box>
                        <Typography variant="h6">
                          {formatThaiInspectionDate(appointment.date)}
                          {' · '}
                          {appointment.location}
                        </Typography>
                        {appointment.planChanged && (
                          <Typography variant="body2" color="error">
                            แผนมีการแก้ไข
                            {appointment.updatedAt && ` เมื่อ ${formatThaiInspectionDateTime(appointment.updatedAt)}`}
                            {appointment.updatedBy && ` โดย ${appointment.updatedBy}`}
                          </Typography>
                        )}
                      </Box>
                      {canWrite && (
                        <Box>
                          <Button className={classes.action} variant="outlined" size="small" onClick={() => openForm(appointment)}>แก้ไข</Button>
                          <Button className={classes.action} variant="outlined" size="small" onClick={() => { setActionError(''); setDeleting(appointment); }}>ลบ</Button>
                        </Box>
                      )}
                    </Box>
                    <Box mt={1}>
                      {appointment.factories.map((factory) => (
                        <Chip
                          className={classes.chip}
                          key={factory.code}
                          label={ackLabel(factory)}
                          color={factory.acknowledgedBy ? 'primary' : 'default'}
                          variant={factory.acknowledgedBy ? 'default' : 'outlined'}
                        />
                      ))}
                    </Box>
                  </Box>
                ))}
              </CardContent>
            </Card>

            <Card className={classes.card}>
              <CardContent>
                <Typography className={classes.title} variant="h5">ความคืบหน้าต่อโรงงาน</Typography>
                <Box overflow="auto">
                  <Table size="small" aria-label="ความคืบหน้าการตรวจต่อโรงงาน">
                    <TableHead>
                      <TableRow>
                        <TableCell>โรงงาน</TableCell>
                        <TableCell align="right">ตรวจแล้ว / ทั้งหมด</TableCell>
                        <TableCell align="right">รอแก้ไข</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {plan.progress.length === 0 && plan.outsidePlan.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={3}>ยังไม่มีโรงงานในแผนหรือผลตรวจ</TableCell>
                        </TableRow>
                      )}
                      {plan.progress.map((row) => (
                        <TableRow key={row.code}>
                          <TableCell>{factoryName(row)}</TableCell>
                          <TableCell align="right">{`${row.inspectedVehicles} / ${row.expectedVehicles} คัน`}</TableCell>
                          <TableCell align="right">{row.pendingCorrectionVehicles}</TableCell>
                        </TableRow>
                      ))}
                      {plan.outsidePlan.map((row) => (
                        <TableRow key={`outside-${row.code || 'none'}`}>
                          <TableCell>{`${factoryName(row)} (นอกแผน)`}</TableCell>
                          <TableCell align="right">{`${row.inspectedVehicles} คัน`}</TableCell>
                          <TableCell align="right">{row.pendingCorrectionVehicles}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
                <Typography variant="caption" color="textSecondary">
                  นับรถทุกคันในข้อมูลรถของโรงงานนั้น และนับผลล่าสุดของรถแต่ละคัน (รวมรายการแก้ไข)
                </Typography>
              </CardContent>
            </Card>
          </>
        )}
      </Box>

      <Dialog open={Boolean(form)} onClose={() => !busy && setForm(null)} fullWidth maxWidth="sm">
        {form && (
          <form onSubmit={saveForm}>
            <DialogTitle>{form.id ? 'แก้ไขนัดตรวจ' : 'เพิ่มนัดตรวจ'}</DialogTitle>
            <DialogContent>
              {form.id && (
                <Alert className={classes.field} severity="warning">
                  ถ้าแก้วันที่ สถานที่ หรือโรงงาน OP ต้องกดรับทราบใหม่
                </Alert>
              )}
              <TextField
                className={classes.field}
                label="วันที่ตรวจ"
                type="date"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                required
              />
              <Autocomplete
                className={classes.field}
                freeSolo
                options={PLAN_LOCATIONS}
                inputValue={form.location}
                onInputChange={(event, value) => setForm((current) => ({
                  ...current, location: value
                }))}
                renderInput={(params) => <TextField {...params} label="สถานที่ตรวจ" required />}
              />
              <Autocomplete
                multiple
                options={customers}
                value={form.customers}
                getOptionLabel={(option) => `${option.code} · ${factoryName(option)}`}
                getOptionSelected={(option, value) => option.code === value.code}
                onChange={(event, value) => setForm((current) => ({
                  ...current, customers: value
                }))}
                renderInput={(params) => <TextField {...params} label="โรงงาน" placeholder="เลือกโรงงาน" />}
              />
              {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setForm(null)} disabled={busy}>ยกเลิก</Button>
              <Button type="submit" color="primary" variant="contained" disabled={busy || !formValid}>บันทึก</Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(deleting)} onClose={() => !busy && setDeleting(null)} fullWidth maxWidth="xs">
        <DialogTitle>ลบนัดตรวจ</DialogTitle>
        <DialogContent>
          <Typography>
            {deleting && `ลบนัดตรวจวันที่ ${formatThaiInspectionDate(deleting.date)} ที่ ${deleting.location}? การรับทราบของ OP ในนัดนี้จะถูกลบด้วย`}
          </Typography>
          {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={busy}>ยกเลิก</Button>
          <Button
            color="secondary"
            variant="contained"
            disabled={busy}
            onClick={() => run(
              () => deleteAppointment(deleting.id, csrfToken), () => setDeleting(null)
            )}
          >
            ยืนยันลบ
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export default InspectionPlanView;
