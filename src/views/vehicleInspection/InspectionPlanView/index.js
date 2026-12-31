import React, { useCallback, useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Collapse, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, FormControlLabel, FormLabel, IconButton, Radio,
  RadioGroup, LinearProgress, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import CheckOutlinedIcon from '@material-ui/icons/CheckOutlined';
import DeleteForeverOutlinedIcon from '@material-ui/icons/DeleteForeverOutlined';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import PersonOutlineOutlinedIcon from '@material-ui/icons/PersonOutlineOutlined';
import PlayArrowIcon from '@material-ui/icons/PlayArrow';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import {
  createAppointment, deleteAppointment, deleteRound, getFactoryOperators, getPlan,
  getRoundDeletePreview, updateAppointment
} from 'src/services/vehicleInspectionRecordService';
import {
  formatThaiInspectionDate, formatThaiInspectionDateTime, getBangkokDateString
} from '../vehicleInspectionDateUtils';
import {
  PLAN_LOCATIONS, VEHICLE_GROUP_LABELS, factoryName, planRoundLabel, sortAppointmentsForDayList,
  toCustomerOption
} from '../planUtils';
import RoundStatusSwitch from '../RoundStatusSwitch';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  breadcrumb: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', marginBottom: theme.spacing(2)
  },
  breadcrumbButton: { color: theme.palette.primary.main, padding: theme.spacing(0.5), minWidth: 0 },
  breadcrumbCurrent: { color: theme.palette.text.secondary },
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(2) },
  today: { borderLeft: `6px solid ${theme.palette.primary.main}` },
  past: { opacity: 0.75 },
  title: { marginBottom: theme.spacing(1) },
  action: { marginLeft: theme.spacing(1), marginBottom: theme.spacing(1) },
  chip: { marginRight: theme.spacing(1), marginBottom: theme.spacing(1) },
  factory: { padding: theme.spacing(2, 0), borderTop: `1px solid ${theme.palette.divider}` },
  // phone: full-width row under the other actions; PC: same row
  startButton: {
    marginBottom: theme.spacing(1),
    color: theme.palette.common.white,
    backgroundColor: theme.palette.success.main,
    '&:hover': { backgroundColor: theme.palette.success.dark },
    [theme.breakpoints.down('xs')]: { width: '100%', minHeight: 48 }
  },
  field: { marginBottom: theme.spacing(2) },
  progressDone: { backgroundColor: theme.palette.success.main },
  factoryPart: { marginRight: theme.spacing(3) },
  opIcon: { marginRight: theme.spacing(0.5) },
  factoryProgress: { flex: 1, height: 8, borderRadius: 4 },
  progressText: { marginLeft: theme.spacing(1.5), whiteSpace: 'nowrap' },
  ackChip: { color: theme.palette.success.dark, borderColor: theme.palette.success.main },
  noAckChip: { color: theme.palette.error.main, borderColor: theme.palette.error.main },
  // MUI v4 Button/Chip only offer primary/secondary, so status colors come from the palette
  openChip: { color: theme.palette.success.dark, borderColor: theme.palette.success.main },
  dangerButton: {
    color: theme.palette.error.main,
    borderColor: theme.palette.error.main,
    '&:hover': { backgroundColor: 'rgba(244, 67, 54, 0.08)', borderColor: theme.palette.error.dark }
  },
  editButton: {
    color: theme.palette.info.dark,
    borderColor: theme.palette.info.main,
    '&:hover': { backgroundColor: 'rgba(33, 150, 243, 0.08)', borderColor: theme.palette.info.dark }
  },
  // on phones the add/edit dialog sits at the top so the keyboard does not cover it
  dialogContainer: { [theme.breakpoints.down('xs')]: { alignItems: 'flex-start' } },
  dialogPaper: { [theme.breakpoints.down('xs')]: { marginTop: theme.spacing(1) } },
  expandIcon: { transition: theme.transitions.create('transform') },
  expandIconOpen: { transform: 'rotate(180deg)' }
}));

const percent = (done, total) => (total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0);

const emptyForm = {
  id: null, date: '', location: '', otherLocation: false, customers: []
};

const OTHER_LOCATION = '__other__';
const CONFIRM_TITLES = { appointment: 'ลบวันตรวจ', round: 'ลบรอบการตรวจ' };

function InspectionPlanView() {
  const classes = useStyles();
  const history = useHistory();
  const { planId } = useParams();
  const { csrfToken, canWrite } = useInspectionSession();
  const [plan, setPlan] = useState(null);
  // per-day open/closed overrides; days without an entry follow the default (only today open)
  const [expanded, setExpanded] = useState({});
  const [loadError, setLoadError] = useState('');
  const [customers, setCustomers] = useState([]);
  const [operators, setOperators] = useState({});
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  // round delete: counts from the server and the typed confirmation
  const [deletePreview, setDeletePreview] = useState(null);
  const [deleteTyped, setDeleteTyped] = useState('');
  const today = getBangkokDateString();

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setPlan(await getPlan(Number(planId)));
    } catch (error) {
      setLoadError(error.status === 404 ? 'ไม่พบแพลนนี้' : 'โหลดแพลนไม่สำเร็จ กรุณาลองใหม่');
    }
  }, [planId]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, !busy);

  useEffect(() => {
    if (!canWrite) return;
    Promise.all([fetchVehicleCustomers(), getFactoryOperators()])
      .then(([rows, ops]) => {
        setCustomers(rows.map(toCustomerOption));
        setOperators(ops || {});
      })
      .catch(() => setActionError('โหลดรายชื่อบริษัทไม่สำเร็จ'));
  }, [canWrite]);

  const openForm = (appointment) => {
    setActionError('');
    setForm(appointment ? {
      id: appointment.id,
      date: appointment.date,
      location: appointment.location,
      otherLocation: !PLAN_LOCATIONS.includes(appointment.location),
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
    } catch (error) {
      // backend month rule: "date must be between YYYY-MM-DD and YYYY-MM-DD."
      const range = error.status === 400 && /date must be between (\S+) and (\S+)\./.exec(error.message || '');
      if (error.status === 403) setActionError('บัญชีนี้ไม่มีสิทธิ์แก้ไขแพลน');
      else if (range) {
        setActionError(`วันตรวจอยู่นอกช่วงเดือนของรอบนี้ เลือกได้ตั้งแต่ ${formatThaiInspectionDate(range[1])}`
          + ` ถึง ${formatThaiInspectionDate(range[2])}`);
      } else setActionError('บันทึกไม่สำเร็จ กรุณาตรวจข้อมูลแล้วลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  const reload = () => { setForm(null); setConfirm(null); load(); };

  const saveForm = (event) => {
    event.preventDefault();
    const body = {
      date: form.date,
      location: form.location.trim(),
      customerCodes: form.customers.map((customer) => customer.code)
    };
    run(() => (form.id
      ? updateAppointment({ ...body, id: form.id }, csrfToken)
      : createAppointment({ ...body, planId: Number(planId) }, csrfToken)), reload);
  };

  const confirmActions = {
    appointment: () => run(() => deleteAppointment(confirm.target.id, csrfToken), reload),
    round: () => run(() => deleteRound(plan.roundId, csrfToken), () => history.push('/app/vehicle-inspection'))
  };

  const askDeleteRound = async () => {
    setActionError('');
    setDeleteTyped('');
    setDeletePreview(null);
    setConfirm({ kind: 'round' });
    try {
      setDeletePreview(await getRoundDeletePreview(plan.roundId));
    } catch (error) {
      setActionError('โหลดจำนวนข้อมูลที่จะถูกลบไม่สำเร็จ กรุณาลองใหม่');
    }
  };

  const formValid = form && form.date && form.location.trim() && form.customers.length > 0;
  const progressByCode = plan
    ? Object.fromEntries(plan.progress.map((row) => [row.code, row])) : {};
  const roundOpen = Boolean(plan) && plan.roundStatus === 'open';
  const deleteWord = plan ? `ครั้งที่ ${plan.roundNumber}` : '';
  const startInspection = () => history.push(`/app/vehicle-inspection/rounds/${plan.roundId}/inspect?planId=${plan.id}`);

  return (
    <Page className={classes.root} title={plan ? plan.title : 'แพลนการตรวจ'}>
      <Box px={{ xs: 1, sm: 3 }}>
        <Box className={classes.breadcrumb}>
          <Button
            className={classes.breadcrumbButton}
            startIcon={<ArrowBackIcon fontSize="small" />}
            onClick={() => history.push('/app/vehicle-inspection')}
          >
            รอบการตรวจรถ
          </Button>
          <ChevronRightIcon fontSize="small" color="disabled" />
          <Typography className={classes.breadcrumbCurrent} variant="body2">กำหนดการตรวจ</Typography>
        </Box>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / PLAN"
          title={plan ? plan.title : 'แพลนการตรวจ'}
          description={plan ? `${planRoundLabel(plan)} · ${VEHICLE_GROUP_LABELS[plan.vehicleGroup] || ''}` : ''}
          icon={<EventOutlinedIcon />}
          actions={(
            <Box display="flex" justifyContent="flex-end" flexGrow={1}>
              {canWrite && plan && (
                <Button className={classes.action} color="primary" variant="contained" startIcon={<AddIcon />} onClick={() => openForm(null)}>
                  เพิ่มวันตรวจ
                </Button>
              )}
            </Box>
          )}
        />
        {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
        {actionError && !form && !confirm && <Alert className={classes.card} severity="error" role="alert">{actionError}</Alert>}
        {!plan && !loadError && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดแพลน" /></Box>}
        {plan && (
          <>
            <Box mb={2} display="flex" flexWrap="wrap" alignItems="center">
              {canWrite ? (
                <RoundStatusSwitch
                  roundId={plan.roundId}
                  open={roundOpen}
                  onChanged={load}
                  onError={setActionError}
                />
              ) : (
                <Chip
                  label={roundOpen ? 'รอบนี้เปิดอยู่' : 'รอบนี้ปิดแล้ว (บันทึกได้เฉพาะรายการแก้ไข)'}
                  variant="outlined"
                  className={`${classes.chip} ${roundOpen ? classes.openChip : ''}`}
                />
              )}
              <Box ml="auto">
                {canWrite && (
                  <Button
                    className={`${classes.chip} ${classes.dangerButton}`}
                    size="small"
                    variant="outlined"
                    startIcon={<DeleteForeverOutlinedIcon />}
                    onClick={askDeleteRound}
                  >
                    ลบรอบการตรวจ
                  </Button>
                )}
              </Box>
              {canWrite && roundOpen && (
                <Button
                  className={classes.startButton}
                  variant="contained"
                  startIcon={<PlayArrowIcon />}
                  onClick={startInspection}
                >
                  เริ่มตรวจเช็ค
                </Button>
              )}
            </Box>

            {plan.appointments.length === 0 && (
              <Card className={classes.card}>
                <CardContent>
                  <Typography color="textSecondary">ยังไม่มีวันตรวจในแพลนนี้</Typography>
                </CardContent>
              </Card>
            )}
            {sortAppointmentsForDayList(plan.appointments, today).map((appointment) => {
              const isToday = appointment.date === today;
              const isPast = appointment.date < today;
              const open = expanded[appointment.id] ?? isToday;
              const toggle = () => setExpanded((cur) => ({ ...cur, [appointment.id]: !open }));
              return (
                <Card
                  key={appointment.id}
                  className={`${classes.card} ${isToday ? classes.today : ''} ${isPast ? classes.past : ''}`}
                  data-testid={`appointment-${appointment.id}`}
                >
                  <CardContent>
                    <Box display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between">
                      <Box>
                        <Typography className={classes.title} variant="h5">
                          {formatThaiInspectionDate(appointment.date)}
                          {isToday && <Chip className={classes.action} size="small" color="primary" label="วันนี้" />}
                        </Typography>
                        <Typography variant="body1">{`สถานที่: ${appointment.location}`}</Typography>
                        {appointment.planChanged && (
                          <Typography variant="body2" color="error">
                            แผนมีการแก้ไข
                            {appointment.updatedAt && ` เมื่อ ${formatThaiInspectionDateTime(appointment.updatedAt)}`}
                            {appointment.updatedBy && ` โดย ${appointment.updatedBy}`}
                          </Typography>
                        )}
                      </Box>
                      <Box ml="auto" display="flex" alignItems="center">
                        {canWrite && (
                          <>
                            <Button
                              className={`${classes.action} ${classes.editButton}`}
                              variant="outlined"
                              size="small"
                              onClick={() => openForm(appointment)}
                            >
                              แก้ไข
                            </Button>
                            <Button
                              className={`${classes.action} ${classes.dangerButton}`}
                              variant="outlined"
                              size="small"
                              onClick={() => { setActionError(''); setConfirm({ kind: 'appointment', target: appointment }); }}
                            >
                              ลบ
                            </Button>
                          </>
                        )}
                        <IconButton
                          className={classes.action}
                          size="small"
                          onClick={toggle}
                          aria-expanded={open}
                          aria-label={open ? 'ย่อรายละเอียด' : 'ขยายรายละเอียด'}
                        >
                          <ExpandMoreIcon className={`${classes.expandIcon} ${open ? classes.expandIconOpen : ''}`} />
                        </IconButton>
                      </Box>
                    </Box>
                    {!open && (
                      <Typography variant="body2" color="textSecondary">
                        {`${appointment.factories.length} บริษัท · กดลูกศรเพื่อดูรายละเอียด`}
                      </Typography>
                    )}
                    <Collapse in={open}>
                      <Box mt={1}>
                        {appointment.factories.map((factory) => {
                          const progress = progressByCode[factory.code];
                          const done = progress
                            ? percent(progress.inspectedVehicles, progress.expectedVehicles) : 0;
                          const ackClass = factory.acknowledgedBy
                            ? classes.ackChip : classes.noAckChip;
                          return (
                            <Box className={classes.factory} key={factory.code}>
                              <Typography variant="subtitle1"><strong>{factoryName(factory)}</strong></Typography>
                              <Box display="flex" alignItems="center" flexWrap="wrap" mt={0.5}>
                                <Box display="flex" alignItems="center" className={classes.factoryPart}>
                                  <PersonOutlineOutlinedIcon fontSize="small" color="action" className={classes.opIcon} />
                                  <Typography variant="body2" color="textSecondary">
                                    {`OP : ${(factory.operators || []).join(', ') || 'ยังไม่มี OP ที่รับผิดชอบ'}`}
                                  </Typography>
                                </Box>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  icon={factory.acknowledgedBy ? <CheckOutlinedIcon /> : undefined}
                                  label={factory.acknowledgedBy
                                    ? `รับทราบแล้ว (${factory.acknowledgedBy})`
                                    : 'ยังไม่รับทราบ'}
                                  className={ackClass}
                                />
                              </Box>
                              {progress && (
                              <Box display="flex" alignItems="center" mt={1.5}>
                                <LinearProgress
                                  variant="determinate"
                                  value={done}
                                  className={classes.factoryProgress}
                                  classes={done === 100 ? { bar: classes.progressDone } : {}}
                                  aria-label={`ความคืบหน้า ${factoryName(factory)}`}
                                />
                                <Typography variant="caption" color="textSecondary" className={classes.progressText}>
                                  {`ตรวจแล้ว ${progress.inspectedVehicles}/${progress.expectedVehicles} คัน (${done}%)`}
                                </Typography>
                              </Box>
                              )}
                            </Box>
                          );
                        })}
                      </Box>
                    </Collapse>
                  </CardContent>
                </Card>
              );
            })}
          </>
        )}
      </Box>

      <Dialog
        open={Boolean(form)}
        onClose={() => !busy && setForm(null)}
        fullWidth
        maxWidth="sm"
        classes={{ container: classes.dialogContainer, paper: classes.dialogPaper }}
      >
        {form && (
          <form onSubmit={saveForm}>
            <DialogTitle>{form.id ? 'แก้ไขวันตรวจ' : 'เพิ่มวันตรวจ'}</DialogTitle>
            <DialogContent>
              {form.id && (
                <Alert className={classes.field} severity="warning">
                  ถ้าแก้วันที่ สถานที่ หรือบริษัท OP ต้องกดรับทราบใหม่
                </Alert>
              )}
              <DateField
                className={classes.field}
                label="วันที่ตรวจ"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                required
              />
              <FormControl className={classes.field} component="fieldset" required>
                <FormLabel component="legend">สถานที่ตรวจ</FormLabel>
                <RadioGroup
                  value={form.otherLocation ? OTHER_LOCATION : form.location}
                  onChange={(event) => {
                    const { value } = event.target;
                    setForm((current) => (value === OTHER_LOCATION
                      ? { ...current, otherLocation: true, location: '' }
                      : { ...current, otherLocation: false, location: value }));
                  }}
                >
                  {PLAN_LOCATIONS.map((place) => (
                    <FormControlLabel key={place} value={place} control={<Radio color="primary" />} label={place} />
                  ))}
                  <FormControlLabel value={OTHER_LOCATION} control={<Radio color="primary" />} label="อื่น ๆ" />
                </RadioGroup>
                {form.otherLocation && (
                  <TextField
                    autoFocus
                    fullWidth
                    required
                    label="ระบุสถานที่ตรวจ"
                    value={form.location}
                    inputProps={{ maxLength: 255 }}
                    onChange={(event) => {
                      const { value } = event.target;
                      setForm((current) => ({ ...current, location: value }));
                    }}
                  />
                )}
              </FormControl>
              <Autocomplete
                className={classes.field}
                multiple
                options={customers}
                value={form.customers}
                getOptionLabel={(option) => option.shortName || factoryName(option)}
                getOptionSelected={(option, value) => option.code === value.code}
                onChange={(event, value) => setForm((current) => ({
                  ...current, customers: value
                }))}
                renderInput={(params) => <TextField {...params} label="บริษัท" placeholder="เลือกบริษัท" />}
              />
              {form.customers.length > 0 && (
                <Box mb={2} data-testid="plan-form-operators">
                  <Typography variant="subtitle2">OP ที่รับผิดชอบ (ดึงจากการกำหนดสิทธิ์ OP)</Typography>
                  {form.customers.map((customer) => (
                    <Typography key={customer.code} variant="body2" color="textSecondary">
                      {`${factoryName(customer)}: ${(operators[customer.code] || []).join(', ') || 'ยังไม่มี OP'}`}
                    </Typography>
                  ))}
                </Box>
              )}
              {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setForm(null)} disabled={busy}>ยกเลิก</Button>
              <Button type="submit" color="primary" variant="contained" disabled={busy || !formValid}>บันทึก</Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(confirm)} onClose={() => !busy && setConfirm(null)} fullWidth maxWidth="xs">
        {confirm && (
          <>
            <DialogTitle>{CONFIRM_TITLES[confirm.kind]}</DialogTitle>
            <DialogContent>
              <Typography>
                {confirm.kind === 'appointment'
                  && `ลบวันตรวจ ${formatThaiInspectionDate(confirm.target.date)} ที่ ${confirm.target.location}? การรับทราบของ OP ในวันนี้จะถูกลบด้วย`}
              </Typography>
              {confirm.kind === 'round' && (
                <>
                  <Typography>{`ลบรอบ ${planRoundLabel(plan)} และทุกอย่างในรอบนี้แบบถาวร กู้คืนไม่ได้`}</Typography>
                  {deletePreview ? (
                    <Box component="ul" pl={2.5} my={1}>
                      <li>{`แพลน ${deletePreview.plans} แพลน (รวมแพลนรถร่วมและรถบริษัทในรอบเดียวกัน) พร้อมวันตรวจทั้งหมด`}</li>
                      <li>{`ผลตรวจและรายการแก้ไข ${deletePreview.inspections} รายการ`}</li>
                      <li>{`รูปภาพ ${deletePreview.images} รูป`}</li>
                    </Box>
                  ) : !actionError && <Box py={1}><CircularProgress size={20} aria-label="กำลังนับข้อมูล" /></Box>}
                  <TextField
                    fullWidth
                    variant="outlined"
                    size="small"
                    label={`พิมพ์ "${deleteWord}" เพื่อยืนยัน`}
                    value={deleteTyped}
                    onChange={(event) => setDeleteTyped(event.target.value)}
                    inputProps={{ 'aria-label': 'พิมพ์เพื่อยืนยันการลบรอบ' }}
                  />
                </>
              )}
              {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)} disabled={busy}>ยกเลิก</Button>
              <Button
                color="secondary"
                variant="contained"
                disabled={busy || (confirm.kind === 'round' && (!deletePreview || deleteTyped.trim() !== deleteWord))}
                onClick={confirmActions[confirm.kind]}
              >
                ยืนยัน
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Page>
  );
}

export default InspectionPlanView;
