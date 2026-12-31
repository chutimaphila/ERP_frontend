import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import clsx from 'clsx';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, FormControlLabel, MenuItem, Switch, TextField, Typography,
  makeStyles, useMediaQuery,
  useTheme
} from '@material-ui/core';
import { Alert, ToggleButton, ToggleButtonGroup } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import EventNoteOutlinedIcon from '@material-ui/icons/EventNoteOutlined';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { createPlan, listPlans } from 'src/services/vehicleInspectionRecordService';
import {
  THAI_MONTH_NAMES, formatThaiInspectionDate, getCurrentBangkokMonth, getCurrentBangkokYear
} from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS, defaultPlanTitle, planRoundLabel } from '../planUtils';
import useInspectionSession from '../useInspectionSession';
import RoundStatusSwitch from '../RoundStatusSwitch';

const useStyles = makeStyles((theme) => ({
  cardSwitch: {
    position: 'absolute', top: theme.spacing(1), right: theme.spacing(1.5), zIndex: 1
  },
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  card: {
    position: 'relative',
    marginBottom: theme.spacing(2),
    borderLeft: `6px solid ${theme.palette.divider}`
  },
  cardOpen: { borderLeftColor: theme.palette.primary.main },
  groupLabel: { color: theme.palette.text.secondary, letterSpacing: 1 },
  roundLabel: { color: theme.palette.primary.main, fontWeight: 500 },
  divider: { margin: theme.spacing(1.5, 0) },
  fact: {
    display: 'flex', alignItems: 'center', marginRight: theme.spacing(3), marginTop: theme.spacing(0.5)
  },
  factIcon: { fontSize: 20, marginRight: theme.spacing(1), color: theme.palette.text.secondary },
  chevron: { color: theme.palette.text.secondary, marginLeft: theme.spacing(1) },
  sectionLabel: { fontWeight: 600, marginBottom: theme.spacing(1) },
  block: { marginBottom: theme.spacing(3) },
  groupToggle: { display: 'flex' },
  groupButton: {
    flex: 1,
    padding: theme.spacing(1.5),
    textTransform: 'none',
    flexDirection: 'column',
    '&.Mui-selected': {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText
    },
    '&.Mui-selected:hover': { backgroundColor: theme.palette.primary.dark }
  },
  groupIcon: { fontSize: 32, marginBottom: theme.spacing(0.5) },
  roundButton: {
    minWidth: 48,
    '&.Mui-selected': {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText
    },
    '&.Mui-selected:hover': { backgroundColor: theme.palette.primary.dark }
  },
  periodRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start' },
  periodField: { marginRight: theme.spacing(2), marginBottom: theme.spacing(2) }
}));

const GROUP_ICONS = { subcontract: LocalShippingOutlinedIcon, company: BusinessOutlinedIcon };

const newForm = () => {
  const month = getCurrentBangkokMonth();
  return {
    vehicleGroup: 'subcontract',
    title: defaultPlanTitle('subcontract'),
    roundNo: Math.ceil(month / 3),
    month,
    year: getCurrentBangkokYear(),
    // a new round starts closed: OP sees the plan and inspections start only once it is switched on
    open: false
  };
};

/** "17 ธันวาคม 2026" or "3 - 17 ธันวาคม 2026" style range of the round's inspection days. */
function dateRange(plan) {
  const first = formatThaiInspectionDate(plan.firstDate);
  return plan.firstDate === plan.lastDate ? first : `${first} - ${formatThaiInspectionDate(plan.lastDate)}`;
}

/** Module home: inspection rounds (newest first) as mobile-first cards, and the create form. */
function InspectionPlansView() {
  const classes = useStyles();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('xs'));
  const history = useHistory();
  const { csrfToken, canWrite } = useInspectionSession();
  const [plans, setPlans] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setPlans(await listPlans());
    } catch (error) {
      setLoadError('โหลดรอบการตรวจไม่สำเร็จ กรุณาลองใหม่');
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, !busy);

  const setGroup = (vehicleGroup) => {
    // the toggle group sends null when the selected button is clicked again
    if (!vehicleGroup) return;
    setForm((current) => ({
      ...current,
      vehicleGroup,
      // keep a typed title; only swap the untouched default
      title: current.title === defaultPlanTitle(current.vehicleGroup)
        ? defaultPlanTitle(vehicleGroup) : current.title
    }));
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const title = form.title.trim();
      await createPlan({ ...form, title }, csrfToken);
      // stay on the list; the user opens the new round when ready
      setForm(null);
      setBusy(false);
      setNotice(`สร้าง "${title}" แล้ว คลิกที่การ์ดเพื่อเข้าสู่รอบการตรวจ`);
      load();
    } catch (error) {
      if (error.code === 'CONFLICT') {
        setFormError(
          'มีรอบการตรวจของประเภทรถนี้ในครั้งที่นี้แล้ว หรือครั้งที่นี้ถูกใช้กับเดือนอื่นแล้ว'
        );
      } else {
        setFormError(error.status === 403
          ? 'บัญชีนี้ไม่มีสิทธิ์สร้างรอบการตรวจ' : 'สร้างรอบการตรวจไม่สำเร็จ กรุณาลองใหม่');
      }
      setBusy(false);
    }
  };

  const openForm = () => { setFormError(''); setNotice(''); setForm(newForm()); };

  return (
    <Page className={classes.root} title="รอบการตรวจรถประจำปี">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION"
          title="รอบการตรวจรถประจำปี"
          description="สร้างรอบการตรวจ กำหนดวันและสถานที่ตรวจ แล้วกดเริ่มตรวจได้จากวันตรวจ"
          icon={<EventNoteOutlinedIcon />}
          actions={canWrite && (
            <Box display="flex" justifyContent="flex-end" width="100%">
              <Button color="primary" variant="contained" startIcon={<AddIcon />} onClick={openForm}>
                สร้างรอบการตรวจ
              </Button>
            </Box>
          )}
        />
        {notice && <Box mb={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
        {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
        {!plans && !loadError && (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress aria-label="กำลังโหลดรอบการตรวจ" />
          </Box>
        )}
        {plans && plans.length === 0 && (
          <Card className={classes.card}>
            <CardContent>
              <Typography color="textSecondary">
                {canWrite ? 'ยังไม่มีรอบการตรวจ กด "สร้างรอบการตรวจ" เพื่อเริ่ม' : 'ยังไม่มีรอบการตรวจ'}
              </Typography>
            </CardContent>
          </Card>
        )}
        {plans && plans.map((plan) => {
          const open = plan.roundStatus === 'open';
          const GroupIcon = GROUP_ICONS[plan.vehicleGroup] || LocalShippingOutlinedIcon;
          return (
            <Card className={clsx(classes.card, open && classes.cardOpen)} key={plan.id}>
              <CardActionArea onClick={() => history.push(`/app/vehicle-inspection/plans/${plan.id}`)}>
                <CardContent>
                  <Box display="flex" alignItems="center">
                    <Box flexGrow={1} minWidth={0} pr={canWrite ? 17 : 0}>
                      <Typography variant="overline" className={classes.groupLabel}>
                        {VEHICLE_GROUP_LABELS[plan.vehicleGroup] || plan.vehicleGroup}
                      </Typography>
                      <Typography variant="h5">{plan.title}</Typography>
                      <Typography variant="body1" className={classes.roundLabel}>{planRoundLabel(plan)}</Typography>
                    </Box>
                    {!canWrite && (
                      <Chip
                        size="small"
                        label={open ? 'เปิดรับผลตรวจ' : 'ปิดรอบแล้ว'}
                        style={open
                          ? { backgroundColor: '#e8f5e9', color: '#2e7d32', fontWeight: 700 }
                          : { backgroundColor: '#eeeeee', color: '#757575', fontWeight: 700 }}
                      />
                    )}
                  </Box>
                  <Divider className={classes.divider} />
                  <Box display="flex" flexWrap="wrap" alignItems="center">
                    {plan.firstDate ? (
                      <>
                        <Typography variant="body2" className={classes.fact}>
                          <EventOutlinedIcon className={classes.factIcon} />
                          {`วันตรวจ ${dateRange(plan)}`}
                        </Typography>
                        <Typography variant="body2" className={classes.fact}>
                          <GroupIcon className={classes.factIcon} />
                          {`จำนวนวันที่นัดตรวจ: ${plan.appointmentCount} วัน`}
                        </Typography>
                      </>
                    ) : (
                      <Typography variant="body2" color="textSecondary" className={classes.fact}>
                        <EventOutlinedIcon className={classes.factIcon} />
                        ยังไม่ได้กำหนดวันตรวจ กดเพื่อเพิ่มวันตรวจ
                      </Typography>
                    )}
                    {/* ml auto keeps the hint right-aligned when it wraps */}
                    <Box display="flex" alignItems="center" ml="auto" mt={0.5}>
                      <Typography variant="body2" color="primary">คลิกเพื่อเข้าสู่รอบการตรวจ</Typography>
                      <ChevronRightIcon className={classes.chevron} />
                    </Box>
                  </Box>
                </CardContent>
              </CardActionArea>
              {/* top-right, outside the action area so toggling does not open the round */}
              {canWrite && (
                <Box className={classes.cardSwitch}>
                  <RoundStatusSwitch
                    roundId={plan.roundId}
                    open={open}
                    onChanged={load}
                    onError={setLoadError}
                  />
                </Box>
              )}
            </Card>
          );
        })}
      </Box>

      <Dialog
        open={Boolean(form)}
        onClose={() => !busy && setForm(null)}
        fullWidth
        maxWidth="sm"
        fullScreen={fullScreen}
      >
        {form && (
          <form onSubmit={save}>
            <DialogTitle disableTypography>
              <Typography variant="h4">สร้างรอบการตรวจ</Typography>
              <Typography variant="body2" color="textSecondary">
                สามารถกำหนดบริษัทที่จะตรวจได้หลังจากสร้างรอบตรวจแล้ว
              </Typography>
            </DialogTitle>
            <DialogContent dividers>
              <Box className={classes.block}>
                <Typography variant="body1" className={classes.sectionLabel}>1. ประเภทรถที่จะตรวจ</Typography>
                <ToggleButtonGroup
                  className={classes.groupToggle}
                  exclusive
                  value={form.vehicleGroup}
                  onChange={(event, value) => setGroup(value)}
                  aria-label="ประเภทรถที่จะตรวจ"
                >
                  {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => {
                    const Icon = GROUP_ICONS[value];
                    return (
                      <ToggleButton key={value} value={value} className={classes.groupButton}>
                        <Icon className={classes.groupIcon} />
                        {label}
                      </ToggleButton>
                    );
                  })}
                </ToggleButtonGroup>
              </Box>

              <Box className={classes.block}>
                <Typography variant="body1" className={classes.sectionLabel}>2. ครั้งที่ตรวจ</Typography>
                <div className={classes.periodRow}>
                  <Box className={classes.periodField}>
                    <Typography variant="caption" color="textSecondary" component="div">ครั้งที่</Typography>
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      value={form.roundNo}
                      onChange={(event, value) => value && setForm({ ...form, roundNo: value })}
                      aria-label="ครั้งที่"
                    >
                      {[1, 2, 3, 4].map((value) => (
                        <ToggleButton key={value} value={value} className={classes.roundButton}>
                          {value}
                        </ToggleButton>
                      ))}
                    </ToggleButtonGroup>
                  </Box>
                  <TextField
                    className={classes.periodField}
                    select
                    label="เดือน"
                    value={form.month}
                    onChange={(event) => setForm({ ...form, month: Number(event.target.value) })}
                    style={{ minWidth: 150 }}
                  >
                    {THAI_MONTH_NAMES.map((name, index) => (
                      <MenuItem key={name} value={index + 1}>{name}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    className={classes.periodField}
                    label="ปี (ค.ศ.)"
                    type="number"
                    value={form.year}
                    onChange={(event) => setForm({ ...form, year: Number(event.target.value) })}
                    inputProps={{ min: 2000, max: 2100 }}
                    style={{ width: 120 }}
                    required
                  />
                </div>
              </Box>

              <Box className={classes.block}>
                <Typography variant="body1" className={classes.sectionLabel}>3. หัวข้อ</Typography>
                <TextField
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  inputProps={{ maxLength: 255, 'aria-label': 'หัวข้อ' }}
                  helperText="ใช้เป็นชื่อรอบการตรวจและหัวเอกสาร"
                  variant="outlined"
                  fullWidth
                  required
                />
              </Box>

              <Box className={classes.block}>
                <Typography variant="body1" className={classes.sectionLabel}>4. สถานะรอบ</Typography>
                <FormControlLabel
                  control={(
                    <Switch
                      color="primary"
                      checked={form.open}
                      onChange={(event) => setForm({ ...form, open: event.target.checked })}
                    />
                  )}
                  label={form.open ? 'เปิดรับผลตรวจ' : 'ปิดรอบ'}
                />
                <Typography variant="caption" color="textSecondary" display="block">
                  ระหว่างปิดรอบ ยังบันทึกผลตรวจไม่ได้ และ OP จะยังไม่เห็นแผน
                  เปิดภายหลังได้ที่การ์ดรอบ
                </Typography>
              </Box>

              {formError && <Box mt={2}><Alert severity="error" role="alert">{formError}</Alert></Box>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setForm(null)} disabled={busy}>ยกเลิก</Button>
              <Button
                type="submit"
                color="primary"
                variant="contained"
                disabled={busy || !form.title.trim()}
              >
                สร้างรอบการตรวจ
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </Page>
  );
}

export default InspectionPlansView;
