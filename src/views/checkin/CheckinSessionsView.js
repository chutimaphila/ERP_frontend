import React, { useEffect, useMemo, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Grid, LinearProgress, MenuItem, Radio, RadioGroup, TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import PeopleAltOutlinedIcon from '@material-ui/icons/PeopleAltOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import Label from 'src/components/Label';
import {
  checkinErrorMessage, createSession, listFactories, listSessions
} from 'src/services/checkinService';
import useInspectionSession from 'src/views/vehicleInspection/useInspectionSession';
import { formatThaiInspectionDate, getBangkokDateString } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import { AUDIENCE_LABELS, describeAudience } from './checkinLabels';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  pageHeader: { marginBottom: theme.spacing(2) },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: theme.spacing(2, 2, 1),
    marginBottom: theme.spacing(2),
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1.5),
    // flex gap does not render in this app; use child margins
    '& > *': { margin: theme.spacing(0, 2, 1, 0) },
    [theme.breakpoints.down('xs')]: { '& > *': { width: '100%', marginRight: 0 } }
  },
  search: { minWidth: 240, flexGrow: 1 },
  filter: { minWidth: 160 },
  createButton: { minHeight: 48 },
  card: {
    height: '100%',
    borderTop: `4px solid ${theme.palette.grey[400]}`,
    borderRadius: theme.spacing(1.5)
  },
  openCard: { borderTopColor: theme.palette.success.main },
  cardArea: { height: '100%' },
  cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { overflowWrap: 'anywhere', margin: theme.spacing(1, 0, 0.5) },
  progressRow: { display: 'flex', justifyContent: 'space-between', marginTop: theme.spacing(2) },
  progress: { height: 8, borderRadius: 4, marginTop: theme.spacing(0.5) },
  state: { padding: theme.spacing(6, 2), textAlign: 'center' },
  dialogPaper: { borderRadius: theme.spacing(2) },
  dialogTitle: {
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(2.5, 3)
  },
  dialogIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 44,
    height: 44,
    marginRight: theme.spacing(2),
    borderRadius: theme.spacing(1.5),
    color: theme.palette.primary.main,
    backgroundColor: theme.palette.action.hover
  },
  dialogContent: { padding: theme.spacing(1, 3, 3) },
  formError: { marginTop: theme.spacing(2) },
  sectionTitle: {
    margin: theme.spacing(2.5, 0, 1),
    fontWeight: 600,
    fontSize: theme.typography.pxToRem(13),
    letterSpacing: 0.5,
    color: theme.palette.text.secondary
  },
  fieldRow: { marginTop: theme.spacing(2) },
  audienceGroup: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'nowrap',
    // flex gap does not render in this app; use child margins
    '& > *:not(:last-child)': { marginRight: theme.spacing(1.5) },
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      '& > *:not(:last-child)': { marginRight: 0, marginBottom: theme.spacing(1) }
    }
  },
  audienceCard: {
    position: 'relative',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    padding: theme.spacing(1.5, 1.5, 1.5, 1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1.5),
    cursor: 'pointer',
    transition: 'border-color 0.15s, background-color 0.15s',
    '&:hover': { borderColor: theme.palette.primary.light }
  },
  audienceSelected: {
    borderColor: theme.palette.primary.main,
    boxShadow: `inset 0 0 0 1px ${theme.palette.primary.main}`,
    backgroundColor: theme.palette.action.hover
  },
  audienceRadio: {
    position: 'absolute', top: 2, right: 2, padding: theme.spacing(0.75)
  },
  audienceIcon: { marginBottom: theme.spacing(0.75) },
  audienceLabel: { fontWeight: 600, paddingRight: theme.spacing(3), lineHeight: 1.3 },
  factoryOption: { display: 'flex', alignItems: 'center', width: '100%' },
  factoryText: { flexGrow: 1, minWidth: 0, marginRight: theme.spacing(1) },
  factoryShort: { fontWeight: 600 },
  factoryCode: {
    marginLeft: theme.spacing(1),
    fontWeight: 400,
    fontSize: theme.typography.pxToRem(12),
    color: theme.palette.text.secondary
  },
  factoryFull: {
    display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
  },
  estimate: {
    display: 'flex',
    alignItems: 'center',
    marginTop: theme.spacing(1),
    padding: theme.spacing(1, 1.5),
    borderRadius: theme.spacing(1),
    color: theme.palette.primary.dark,
    backgroundColor: theme.palette.action.hover,
    '& > svg': { marginRight: theme.spacing(1) }
  },
  dialogActions: { padding: theme.spacing(2, 3) },
  dialogButton: {
    minHeight: 42, padding: theme.spacing(0, 2.5), borderRadius: theme.spacing(1), fontWeight: 600
  }
}));

const AUDIENCE_OPTIONS = [
  { value: 'driver', icon: LocalShippingOutlinedIcon, hint: 'เลือกโรงงานได้' },
  { value: 'staff', icon: BusinessOutlinedIcon, hint: 'พนักงานออฟฟิศทั้งหมด' },
  { value: 'all', icon: PeopleAltOutlinedIcon, hint: 'ทั้งสองกลุ่ม' }
];

/** Search text for the factory picker: code, short and full name. */
const factoryText = (factory) => `${factory.code} ${factory.shortName || ''} ${factory.fullName || ''}`.toLowerCase();

const EMPTY_FORM = {
  title: '', sessionDate: '', location: '', remarks: '', audience: 'driver', factories: []
};

function CheckinSessionsView() {
  const classes = useStyles();
  const history = useHistory();
  const { csrfToken } = useInspectionSession();
  const [sessions, setSessions] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [factories, setFactories] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listSessions()
      .then((items) => { if (active) { setSessions(Array.isArray(items) ? items : []); setLoadState('ready'); } })
      .catch(() => { if (active) setLoadState('error'); });
    return () => { active = false; };
  }, []);

  const visibleSessions = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    return sessions.filter((session) => (statusFilter === 'ALL' || session.status === statusFilter)
      && (!term || `${session.title} ${session.location || ''} ${session.createdByName}`.toLowerCase().includes(term)));
  }, [sessions, keyword, statusFilter]);

  const openDialog = () => {
    setForm({ ...EMPTY_FORM, sessionDate: getBangkokDateString() });
    setFormError('');
    setDialogOpen(true);
    if (factories === null) {
      listFactories()
        .then((items) => setFactories(Array.isArray(items) ? items : []))
        .catch(() => { setFactories([]); setFormError('โหลดรายชื่อโรงงานไม่สำเร็จ เลือกได้เฉพาะ "ทุกโรงงาน"'); });
    }
  };

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const includesDrivers = form.audience !== 'staff';
  const driverEstimate = (form.factories.length ? form.factories : (factories || []))
    .reduce((sum, factory) => sum + factory.driverCount, 0);

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) { setFormError('กรุณากรอกหัวข้อ'); return; }
    setBusy(true);
    setFormError('');
    try {
      const created = await createSession({
        title: form.title,
        sessionDate: form.sessionDate,
        location: form.location || null,
        remarks: form.remarks || null,
        audience: form.audience,
        customerCodes: includesDrivers ? form.factories.map((factory) => factory.code) : []
      }, csrfToken);
      history.push(`/app/checkin/${created.id}`);
    } catch (error) {
      setFormError(error.code === 'INVALID_REQUEST' && /No active employees/.test(error.message)
        ? 'ไม่พบพนักงานตามกลุ่มหรือโรงงานที่เลือก'
        : checkinErrorMessage(error));
      setBusy(false);
    }
  };

  let content;
  if (loadState === 'loading') {
    content = <Box className={classes.state}><CircularProgress /></Box>;
  } else if (loadState === 'error') {
    content = <Alert severity="error">โหลดรอบเช็คชื่อไม่สำเร็จ กรุณาลองใหม่</Alert>;
  } else if (!visibleSessions.length) {
    content = (
      <Box className={classes.state}>
        <Typography color="textSecondary">
          {sessions.length ? 'ไม่พบรอบที่ตรงกับตัวกรอง' : 'ยังไม่มีรอบเช็คชื่อ กด "สร้างรอบเช็คชื่อ" เพื่อเริ่ม'}
        </Typography>
      </Box>
    );
  } else {
    content = (
      <Grid container spacing={2}>
        {visibleSessions.map((session) => {
          const percent = session.total ? Math.round((session.checked / session.total) * 100) : 0;
          return (
            <Grid item xs={12} sm={6} lg={4} key={session.id}>
              <Card className={`${classes.card} ${session.status === 'open' ? classes.openCard : ''}`}>
                <CardActionArea className={classes.cardArea} onClick={() => history.push(`/app/checkin/${session.id}`)}>
                  <CardContent>
                    <Box className={classes.cardTop}>
                      <Typography variant="body2" color="textSecondary">{formatThaiInspectionDate(session.sessionDate)}</Typography>
                      <Label color={session.status === 'open' ? 'success' : 'secondary'}>
                        {session.status === 'open' ? 'เปิดเช็คชื่อ' : 'ปิดแล้ว'}
                      </Label>
                    </Box>
                    <Typography variant="h5" className={classes.title}>{session.title}</Typography>
                    <Typography variant="body2" color="textSecondary">{describeAudience(session)}</Typography>
                    {session.location && <Typography variant="body2" color="textSecondary">{`สถานที่: ${session.location}`}</Typography>}
                    <Box className={classes.progressRow}>
                      <Typography variant="body2">{`เช็คแล้ว ${session.checked}/${session.total}`}</Typography>
                      <Typography variant="body2" color="textSecondary">{`${percent}%`}</Typography>
                    </Box>
                    <LinearProgress className={classes.progress} variant="determinate" value={percent} />
                    <Typography variant="caption" color="textSecondary">
                      {`สร้างโดย ${session.createdByMe ? 'ฉัน' : session.createdByName}`}
                      {session.canEdit ? '' : ' · ดูอย่างเดียว'}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    );
  }

  return (
    <Page className={classes.root} title="เช็คชื่อพนักงาน">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.pageHeader}
          eyebrow="CHECK-IN / ROUNDS"
          title="เช็คชื่อพนักงาน"
          description="สร้างรอบเช็คชื่อ เลือกรายชื่อ แล้วให้พนักงานแตะบัตร RFID"
          icon={<HowToRegOutlinedIcon />}
          actions={(
            <Button className={classes.createButton} color="primary" variant="contained" startIcon={<AddIcon />} onClick={openDialog}>
              สร้างรอบเช็คชื่อ
            </Button>
          )}
        />
        <Box className={classes.toolbar}>
          <TextField
            className={classes.search}
            size="small"
            variant="outlined"
            label="ค้นหาหัวข้อ / สถานที่ / ผู้สร้าง"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <TextField
            className={classes.filter}
            select
            size="small"
            variant="outlined"
            label="สถานะ"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <MenuItem value="ALL">ทั้งหมด</MenuItem>
            <MenuItem value="open">เปิดเช็คชื่อ</MenuItem>
            <MenuItem value="closed">ปิดแล้ว</MenuItem>
          </TextField>
        </Box>
        {content}
      </Box>

      <Dialog
        open={dialogOpen}
        onClose={() => !busy && setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ className: classes.dialogPaper }}
      >
        <form onSubmit={handleCreate}>
          <DialogTitle disableTypography className={classes.dialogTitle}>
            <Box className={classes.dialogIcon}><HowToRegOutlinedIcon /></Box>
            <Box>
              <Typography variant="h4">สร้างรอบเช็คชื่อ</Typography>
              <Typography variant="body2" color="textSecondary">
                กรอกข้อมูลรอบ แล้วเลือกกลุ่มรายชื่อที่ต้องการเช็ค
              </Typography>
            </Box>
          </DialogTitle>
          <DialogContent dividers className={classes.dialogContent}>
            {formError && <Alert className={classes.formError} severity="error">{formError}</Alert>}

            <Typography className={classes.sectionTitle}>ข้อมูลรอบ</Typography>
            <TextField
              fullWidth
              required
              variant="outlined"
              label="หัวข้อ"
              placeholder="เช่น อบรมความปลอดภัยประจำเดือน"
              inputProps={{ maxLength: 255 }}
              value={form.title}
              onChange={update('title')}
              autoFocus
            />
            <Grid container spacing={2} className={classes.fieldRow}>
              <Grid item xs={12} sm={5}>
                <TextField
                  fullWidth
                  required
                  variant="outlined"
                  type="date"
                  label="วันที่"
                  InputLabelProps={{ shrink: true }}
                  value={form.sessionDate}
                  onChange={update('sessionDate')}
                />
              </Grid>
              <Grid item xs={12} sm={7}>
                <TextField
                  fullWidth
                  variant="outlined"
                  label="สถานที่"
                  placeholder="เช่น ห้องประชุม 1"
                  inputProps={{ maxLength: 255 }}
                  value={form.location}
                  onChange={update('location')}
                />
              </Grid>
            </Grid>

            <Typography className={classes.sectionTitle}>รายชื่อที่ต้องการเช็ค</Typography>
            <RadioGroup value={form.audience} onChange={update('audience')} className={classes.audienceGroup}>
              {AUDIENCE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = form.audience === option.value;
                return (
                  // the label wraps the radio, so clicking anywhere on the card selects it
                  <Box
                    component="label"
                    key={option.value}
                    className={`${classes.audienceCard} ${selected ? classes.audienceSelected : ''}`}
                  >
                    <Radio className={classes.audienceRadio} color="primary" value={option.value} />
                    <Icon className={classes.audienceIcon} color={selected ? 'primary' : 'action'} />
                    <Typography className={classes.audienceLabel}>
                      {AUDIENCE_LABELS[option.value]}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">{option.hint}</Typography>
                  </Box>
                );
              })}
            </RadioGroup>

            {includesDrivers && (
              <Box className={classes.fieldRow}>
                <Autocomplete
                  multiple
                  disableCloseOnSelect
                  loading={factories === null}
                  loadingText="กำลังโหลดรายชื่อโรงงาน…"
                  noOptionsText="ไม่พบโรงงาน"
                  options={factories || []}
                  value={form.factories}
                  onChange={(event, value) => setForm({ ...form, factories: value })}
                  getOptionLabel={(factory) => factory.shortName || factory.code}
                  getOptionSelected={(option, value) => option.code === value.code}
                  filterOptions={(options, { inputValue }) => {
                    const term = inputValue.trim().toLowerCase();
                    return term
                      ? options.filter((factory) => factoryText(factory).includes(term))
                      : options;
                  }}
                  renderTags={(value, getTagProps) => value.map((factory, index) => (
                    <Chip
                      {...getTagProps({ index })}
                      key={factory.code}
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={factory.shortName || factory.code}
                    />
                  ))}
                  renderOption={(factory) => (
                    <Box className={classes.factoryOption}>
                      <Box className={classes.factoryText}>
                        <Typography className={classes.factoryShort}>
                          {factory.shortName || factory.code}
                          <span className={classes.factoryCode}>{factory.code}</span>
                        </Typography>
                        <Typography
                          variant="caption"
                          color="textSecondary"
                          className={classes.factoryFull}
                        >
                          {factory.fullName || '-'}
                        </Typography>
                      </Box>
                      <Chip size="small" label={`${factory.driverCount} คน`} />
                    </Box>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      variant="outlined"
                      label="โรงงานของ พขร."
                      placeholder={form.factories.length ? 'เพิ่มโรงงาน' : 'ไม่เลือก = ทุกโรงงาน'}
                    />
                  )}
                />
                <Box className={classes.estimate}>
                  <PeopleAltOutlinedIcon fontSize="small" />
                  <Typography variant="body2">
                    {`จะดึง พขร. ประมาณ ${driverEstimate} คน`}
                    {form.factories.length ? ` จาก ${form.factories.length} โรงงาน` : ' จากทุกโรงงาน'}
                    {form.audience === 'all' ? ' + พนักงานบริษัททั้งหมด' : ''}
                  </Typography>
                </Box>
              </Box>
            )}

            <Typography className={classes.sectionTitle}>หมายเหตุ</Typography>
            <TextField
              fullWidth
              multiline
              rows={2}
              variant="outlined"
              placeholder="ไม่บังคับ"
              value={form.remarks}
              onChange={update('remarks')}
            />
          </DialogContent>
          <DialogActions className={classes.dialogActions}>
            <Button
              className={classes.dialogButton}
              variant="outlined"
              onClick={() => setDialogOpen(false)}
              disabled={busy}
            >
              ยกเลิก
            </Button>
            <Button
              className={classes.dialogButton}
              type="submit"
              color="primary"
              variant="contained"
              disableElevation
              disabled={busy || !form.sessionDate}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <HowToRegOutlinedIcon />}
            >
              {busy ? 'กำลังสร้าง…' : 'สร้างและเริ่มเช็คชื่อ'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Page>
  );
}

export default CheckinSessionsView;
