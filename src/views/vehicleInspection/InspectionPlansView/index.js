import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import EventNoteOutlinedIcon from '@material-ui/icons/EventNoteOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { createPlan, listPlans } from 'src/services/vehicleInspectionRecordService';
import {
  THAI_MONTH_NAMES, formatThaiInspectionDate, getCurrentBangkokMonth, getCurrentBangkokYear
} from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS, defaultPlanTitle, planRoundLabel } from '../planUtils';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(2) },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(1) },
  field: { marginBottom: theme.spacing(2) }
}));

const newForm = () => {
  const month = getCurrentBangkokMonth();
  return {
    vehicleGroup: 'subcontract',
    title: defaultPlanTitle('subcontract'),
    roundNo: Math.ceil(month / 3),
    month,
    year: getCurrentBangkokYear()
  };
};

function dateRange(plan) {
  if (!plan.firstDate) return 'ยังไม่มีวันตรวจ';
  const first = formatThaiInspectionDate(plan.firstDate);
  return plan.firstDate === plan.lastDate ? first : `${first} - ${formatThaiInspectionDate(plan.lastDate)}`;
}

/** Module home: inspection plans (newest first) as mobile-first cards, and the create form. */
function InspectionPlansView() {
  const classes = useStyles();
  const history = useHistory();
  const { csrfToken, canWrite } = useInspectionSession();
  const [plans, setPlans] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setPlans(await listPlans());
    } catch (error) {
      setLoadError('โหลดแพลนไม่สำเร็จ กรุณาลองใหม่');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setGroup = (vehicleGroup) => setForm((current) => ({
    ...current,
    vehicleGroup,
    // keep a typed title; only swap the untouched default
    title: current.title === defaultPlanTitle(current.vehicleGroup)
      ? defaultPlanTitle(vehicleGroup) : current.title
  }));

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const created = await createPlan({ ...form, title: form.title.trim() }, csrfToken);
      history.push(`/app/vehicle-inspection/plans/${created.id}`);
    } catch (error) {
      if (error.code === 'CONFLICT') {
        setFormError('รอบนี้มีแพลนของประเภทรถนี้แล้ว หรือครั้งที่นี้ถูกใช้กับเดือนอื่นแล้ว');
      } else {
        setFormError(error.status === 403 ? 'บัญชีนี้ไม่มีสิทธิ์สร้างแพลน' : 'สร้างแพลนไม่สำเร็จ กรุณาลองใหม่');
      }
      setBusy(false);
    }
  };

  return (
    <Page className={classes.root} title="แพลนการตรวจเช็ค">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION"
          title="แพลนการตรวจเช็ค"
          description="กำหนดการตรวจรถแต่ละรอบ แจ้ง OP ของโรงงาน และเริ่มตรวจได้จากวันตรวจ"
          icon={<EventNoteOutlinedIcon />}
          actions={canWrite && (
            <Button color="primary" variant="contained" startIcon={<AddIcon />} onClick={() => { setFormError(''); setForm(newForm()); }}>
              สร้างแพลน
            </Button>
          )}
        />
        {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
        {!plans && !loadError && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดแพลน" /></Box>}
        {plans && plans.length === 0 && (
          <Card className={classes.card}>
            <CardContent><Typography color="textSecondary">ยังไม่มีแพลนการตรวจ</Typography></CardContent>
          </Card>
        )}
        {plans && plans.map((plan) => (
          <Card className={classes.card} key={plan.id}>
            <CardActionArea onClick={() => history.push(`/app/vehicle-inspection/plans/${plan.id}`)}>
              <CardContent>
                <Typography variant="h5">{plan.title}</Typography>
                <Typography variant="body1">{planRoundLabel(plan)}</Typography>
                <Typography variant="body2" color="textSecondary">
                  {`${dateRange(plan)} · ${plan.appointmentCount} วันตรวจ`}
                </Typography>
                <Chip className={classes.chip} size="small" label={VEHICLE_GROUP_LABELS[plan.vehicleGroup] || plan.vehicleGroup} />
                <Chip
                  className={classes.chip}
                  size="small"
                  color={plan.roundStatus === 'open' ? 'primary' : 'default'}
                  label={plan.roundStatus === 'open' ? 'รอบเปิดอยู่' : 'รอบปิดแล้ว'}
                />
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>

      <Dialog open={Boolean(form)} onClose={() => !busy && setForm(null)} fullWidth maxWidth="sm">
        {form && (
          <form onSubmit={save}>
            <DialogTitle>สร้างแพลนการตรวจ</DialogTitle>
            <DialogContent>
              <TextField
                className={classes.field}
                select
                label="ประเภทรถ"
                value={form.vehicleGroup}
                onChange={(event) => setGroup(event.target.value)}
                fullWidth
              >
                {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>
              <TextField
                className={classes.field}
                label="หัวข้อ"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                inputProps={{ maxLength: 255 }}
                fullWidth
                required
              />
              <Box display="flex" flexWrap="wrap">
                <TextField
                  className={classes.field}
                  select
                  label="ครั้งที่"
                  value={form.roundNo}
                  onChange={(event) => setForm({ ...form, roundNo: Number(event.target.value) })}
                  style={{ minWidth: 100, marginRight: 16 }}
                >
                  {[1, 2, 3, 4].map((value) => (
                    <MenuItem key={value} value={value}>{value}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  className={classes.field}
                  select
                  label="เดือน"
                  value={form.month}
                  onChange={(event) => setForm({ ...form, month: Number(event.target.value) })}
                  style={{ minWidth: 140, marginRight: 16 }}
                >
                  {THAI_MONTH_NAMES.map((name, index) => (
                    <MenuItem key={name} value={index + 1}>{name}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  className={classes.field}
                  label="ปี (ค.ศ.)"
                  type="number"
                  value={form.year}
                  onChange={(event) => setForm({ ...form, year: Number(event.target.value) })}
                  inputProps={{ min: 2000, max: 2100 }}
                  style={{ width: 120 }}
                  required
                />
              </Box>
              <Typography variant="body2" color="textSecondary">
                {`จะใช้รอบ ${planRoundLabel({ roundNumber: form.roundNo, month: form.month, year: form.year })} ถ้ายังไม่มี ระบบจะสร้างให้`}
              </Typography>
              {formError && <Box mt={2}><Alert severity="error" role="alert">{formError}</Alert></Box>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setForm(null)} disabled={busy}>ยกเลิก</Button>
              <Button type="submit" color="primary" variant="contained" disabled={busy || !form.title.trim()}>สร้าง</Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </Page>
  );
}

export default InspectionPlansView;
