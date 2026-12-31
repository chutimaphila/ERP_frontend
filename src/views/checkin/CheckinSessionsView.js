import React, { useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  Box, Button, Card, CardActionArea, CardContent, Checkbox, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, InputAdornment, LinearProgress,
  MenuItem, Radio, RadioGroup, TextField, Typography,
  makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import PeopleAltOutlinedIcon from '@material-ui/icons/PeopleAltOutlined';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import Label from 'src/components/Label';
import {
  checkinErrorMessage, createSession, listFactories, listSessions, updateSession
} from 'src/services/checkinService';
import useInspectionSession from 'src/views/vehicleInspection/useInspectionSession';
import { formatThaiInspectionDate, getBangkokDateString } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import {
  AUDIENCE_LABELS, DRIVER_TYPE_OPTIONS, NO_FACTORY_CODE, NO_FACTORY_LABEL, describeAudience
} from './checkinLabels';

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
  typeRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: theme.spacing(2),
    '& > *:not(:last-child)': { marginRight: theme.spacing(2) }
  },
  typeLabel: { fontWeight: 600, marginRight: theme.spacing(1) },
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
  { value: 'driver', icon: LocalShippingOutlinedIcon, hint: 'เลือก KPN / SUB และบริษัทได้' },
  { value: 'staff', icon: BusinessOutlinedIcon, hint: 'พนักงานออฟฟิศทั้งหมด' },
  { value: 'all', icon: PeopleAltOutlinedIcon, hint: 'ทุกคนในฐานข้อมูล' }
];

/** Search text for the factory picker: code, short and full name. */
const factoryText = (factory) => (factory.code === NO_FACTORY_CODE
  ? NO_FACTORY_LABEL
  : `${factory.code} ${factory.shortName || ''} ${factory.fullName || ''}`).toLowerCase();

const factoryName = (factory) => (factory.code === NO_FACTORY_CODE
  ? NO_FACTORY_LABEL : factory.shortName || factory.code);

/** Drivers of the chosen types in one factory; older API responses only have driverCount. */
const driversOf = (factory, types) => (factory.driverCounts
  ? types.reduce((sum, type) => sum + (factory.driverCounts[type] || 0), 0)
  : factory.driverCount);

const EMPTY_FORM = {
  title: '',
  sessionDate: '',
  location: '',
  remarks: '',
  audience: 'driver',
  driverTypes: DRIVER_TYPE_OPTIONS.map((option) => option.value),
  factories: []
};

function CheckinSessionsView() {
  const classes = useStyles();
  const history = useHistory();
  const location = useLocation();
  const { csrfToken } = useInspectionSession();
  const [sessions, setSessions] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [keyword, setKeyword] = useSessionState('checkin.keyword', '');
  const [statusFilter, setStatusFilter] = useSessionState('checkin.status', 'ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [factories, setFactories] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  // the round being edited (null = creating); only its title and location can change
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    let active = true;
    listSessions()
      .then((items) => { if (active) { setSessions(Array.isArray(items) ? items : []); setLoadState('ready'); } })
      .catch(() => { if (active) setLoadState('error'); });
    return () => { active = false; };
  }, []);
  const isMountedRef = useIsMountedRef();
  useAutoRefresh(() => listSessions()
    .then((items) => { if (isMountedRef.current && Array.isArray(items)) setSessions(items); })
    .catch(() => { /* the list on screen stays; the next round tries again */ }), loadState === 'ready');

  const visibleSessions = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    return sessions.filter((session) => (statusFilter === 'ALL' || session.status === statusFilter)
      && (!term || `${session.title} ${session.location || ''} ${session.createdByName}`.toLowerCase().includes(term)));
  }, [sessions, keyword, statusFilter]);

  const loadFactories = () => {
    if (factories === null) {
      listFactories()
        .then((items) => setFactories(Array.isArray(items) ? items : []))
        .catch(() => { setFactories([]); setFormError('โหลดรายชื่อบริษัทไม่สำเร็จ เลือกได้เฉพาะ "ทุกบริษัท"'); });
    }
  };

  const openDialog = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sessionDate: getBangkokDateString() });
    setFormError('');
    setDialogOpen(true);
    loadFactories();
  };

  // "แก้ไข" on the round page links to /app/checkin?edit=<id>
  const editId = Number(new URLSearchParams(location.search).get('edit'));
  useEffect(() => {
    if (!editId || loadState !== 'ready') return;
    history.replace('/app/checkin');
    const session = sessions.find((item) => item.id === editId);
    if (!session || !session.canEdit) return;
    setEditing(session);
    setForm({
      ...EMPTY_FORM,
      title: session.title || '',
      sessionDate: session.sessionDate || '',
      location: session.location || '',
      remarks: session.remarks || '',
      audience: session.audience,
      driverTypes: session.driverTypes && session.driverTypes.length
        ? session.driverTypes : EMPTY_FORM.driverTypes,
      factories: (session.customerCodes || []).map((code) => ({ code }))
    });
    setFormError('');
    setDialogOpen(true);
    loadFactories();
  }, [editId, loadState]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const driversOnly = form.audience === 'driver';
  const driverEstimate = (form.factories.length ? form.factories : (factories || []))
    .reduce((sum, factory) => sum + driversOf(factory, form.driverTypes), 0);
  const toggleType = (type) => {
    const types = form.driverTypes.includes(type)
      ? form.driverTypes.filter((item) => item !== type)
      : DRIVER_TYPE_OPTIONS.map((option) => option.value)
        .filter((item) => item === type || form.driverTypes.includes(item));
    if (types.length) setForm({ ...form, driverTypes: types });
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) { setFormError('กรุณากรอกหัวข้อ'); return; }
    setBusy(true);
    setFormError('');
    if (editing) {
      try {
        const details = { id: editing.id, title: form.title, location: form.location || null };
        await updateSession(details, csrfToken);
        history.push(`/app/checkin/${editing.id}`);
      } catch (error) {
        setFormError(checkinErrorMessage(error));
        setBusy(false);
      }
      return;
    }
    try {
      const created = await createSession({
        title: form.title,
        sessionDate: form.sessionDate,
        location: form.location || null,
        remarks: form.remarks || null,
        audience: form.audience,
        customerCodes: driversOnly ? form.factories.map((factory) => factory.code) : [],
        driverTypes: driversOnly ? form.driverTypes : EMPTY_FORM.driverTypes
      }, csrfToken);
      history.push(`/app/checkin/${created.id}`);
    } catch (error) {
      setFormError(error.code === 'INVALID_REQUEST' && /No active employees/.test(error.message)
        ? 'ไม่พบพนักงานตามกลุ่มหรือบริษัทที่เลือก'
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
                      {/* shared users can check too; older backends send canEdit only */}
                      {(session.canCheck === undefined ? session.canEdit : session.canCheck) ? '' : ' · ดูอย่างเดียว'}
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
    <Page className={classes.root} title="เช็คชื่อเข้าร่วมกิจกรรม">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.pageHeader}
          eyebrow="CHECK-IN / ROUNDS"
          title="สร้างเอกสารใบตอบรับการเข้าร่วมกิจกรรม"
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
            placeholder="ค้นหาหัวข้อ / สถานที่ / ผู้สร้าง"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon fontSize="small" color="action" />
                </InputAdornment>
              )
            }}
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
              <Typography variant="h4">{editing ? 'แก้ไขรอบเช็คชื่อ' : 'สร้างรอบเช็คชื่อ'}</Typography>
              <Typography variant="body2" color="textSecondary">
                {editing
                  ? 'แก้ได้เฉพาะหัวข้อและสถานที่ รายชื่อที่ดึงมาแล้วเปลี่ยนไม่ได้'
                  : 'กรอกข้อมูลรอบ แล้วเลือกกลุ่มรายชื่อที่ต้องการเช็ค'}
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
                <DateField
                  fullWidth
                  required
                  variant="outlined"
                  label="วันที่"
                  disabled={Boolean(editing)}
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
                    <Radio className={classes.audienceRadio} color="primary" value={option.value} disabled={Boolean(editing)} />
                    <Icon className={classes.audienceIcon} color={selected ? 'primary' : 'action'} />
                    <Typography className={classes.audienceLabel}>
                      {AUDIENCE_LABELS[option.value]}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">{option.hint}</Typography>
                  </Box>
                );
              })}
            </RadioGroup>

            {driversOnly && (
              <Box className={classes.typeRow}>
                <Typography variant="body2" className={classes.typeLabel}>ประเภท พขร.</Typography>
                {DRIVER_TYPE_OPTIONS.map((option) => {
                  const checked = form.driverTypes.includes(option.value);
                  return (
                    <FormControlLabel
                      key={option.value}
                      control={(
                        <Checkbox
                          color="primary"
                          checked={checked}
                          // at least one type stays chosen
                          disabled={Boolean(editing) || (checked && form.driverTypes.length === 1)}
                          onChange={() => toggleType(option.value)}
                        />
                      )}
                      label={`${option.label} (${option.hint})`}
                    />
                  );
                })}
              </Box>
            )}

            {driversOnly && (
              <Box className={classes.fieldRow}>
                <Autocomplete
                  multiple
                  disableCloseOnSelect
                  loading={factories === null}
                  loadingText="กำลังโหลดรายชื่อบริษัท…"
                  noOptionsText="ไม่พบบริษัท"
                  options={factories || []}
                  value={editing ? form.factories.map((picked) => (factories || [])
                    .find((factory) => factory.code === picked.code) || picked) : form.factories}
                  disabled={Boolean(editing)}
                  onChange={(event, value) => setForm({ ...form, factories: value })}
                  getOptionLabel={factoryName}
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
                      label={factoryName(factory)}
                    />
                  ))}
                  renderOption={(factory) => (
                    <Box className={classes.factoryOption}>
                      <Box className={classes.factoryText}>
                        <Typography className={classes.factoryShort}>
                          {factoryName(factory)}
                          {factory.code !== NO_FACTORY_CODE && (
                            <span className={classes.factoryCode}>{factory.code}</span>
                          )}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="textSecondary"
                          className={classes.factoryFull}
                        >
                          {factory.code === NO_FACTORY_CODE
                            ? 'พขร. ที่ไม่มีบริษัทวิ่งงานประจำ'
                            : factory.fullName || '-'}
                        </Typography>
                      </Box>
                      <Chip size="small" label={`${driversOf(factory, form.driverTypes)} คน`} />
                    </Box>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      variant="outlined"
                      label="บริษัทของ พขร."
                      placeholder={form.factories.length ? 'เพิ่มบริษัท' : 'ไม่เลือก = ทุกบริษัท'}
                    />
                  )}
                />
                {!editing && (
                <Box className={classes.estimate}>
                  <PeopleAltOutlinedIcon fontSize="small" />
                  <Typography variant="body2">
                    {`จะดึง พขร. ${form.driverTypes.length === 1 ? `${form.driverTypes[0]} ` : ''}`}
                    {`ประมาณ ${driverEstimate} คน`}
                    {form.factories.length ? ` จาก ${form.factories.length} รายการที่เลือก` : ' จากทุกบริษัท'}
                  </Typography>
                </Box>
                )}
              </Box>
            )}

            {form.audience === 'all' && (
              <Box className={classes.estimate}>
                <PeopleAltOutlinedIcon fontSize="small" />
                <Typography variant="body2">
                  ดึงทุกคนในฐานข้อมูล: พนักงานบริษัท และ พขร. ทุกประเภท ทุกบริษัท
                  รวม พขร. ที่ไม่มีบริษัทประจำ
                </Typography>
              </Box>
            )}

            <Typography className={classes.sectionTitle}>หมายเหตุ</Typography>
            <TextField
              fullWidth
              multiline
              rows={2}
              variant="outlined"
              placeholder="ไม่บังคับ"
              disabled={Boolean(editing)}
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
              {busy && (editing ? 'กำลังบันทึก…' : 'กำลังสร้าง…')}
              {!busy && (editing ? 'บันทึก' : 'สร้างและเริ่มเช็คชื่อ')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Page>
  );
}

export default CheckinSessionsView;
