import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, Checkbox, Chip, CircularProgress, Container, Grid,
  InputAdornment, List,
  ListItem, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import SearchIcon from '@material-ui/icons/Search';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { canManageOpAccess } from 'src/utils/permissions';
import { fetchOpAccess, saveOpAccess } from 'src/services/opAccessService';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', padding: theme.spacing(3), backgroundColor: theme.palette.background.dark },
  panel: { padding: theme.spacing(2), height: '100%' },
  userList: { maxHeight: 560, overflowY: 'auto', marginTop: theme.spacing(1) },
  userHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  userItem: {
    borderRadius: 8,
    marginBottom: theme.spacing(0.5),
    border: '1px solid #D9E4EB',
    '&.Mui-selected': { backgroundColor: '#E7F3F7', borderColor: theme.palette.primary.main }
  },
  userName: { fontWeight: 500, wordBreak: 'break-word' },
  userEmail: { color: theme.palette.text.secondary, wordBreak: 'break-word', display: 'block' },
  chips: {
    display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1), margin: theme.spacing(1.5, 0)
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    margin: theme.spacing(2, -1),
    '& > *': { margin: theme.spacing(1) }
  },
  grow: { flexGrow: 1, minWidth: 200 },
  factory: {
    display: 'flex',
    alignItems: 'center',
    cursor: 'pointer',
    padding: theme.spacing(0.5, 1),
    border: '1px solid #D9E4EB',
    borderRadius: 8,
    height: '100%',
    '&:hover': { backgroundColor: theme.palette.action.hover }
  },
  factorySelected: { borderColor: theme.palette.primary.main, backgroundColor: '#E7F3F7' },
  factoryText: { minWidth: 0, wordBreak: 'break-word' },
  scroll: { maxHeight: 560, overflowY: 'auto', paddingTop: theme.spacing(0.5) },
  muted: { color: theme.palette.text.secondary }
}));

function useCsrfToken() {
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuth.user;
  else if (localMsalAuthEnabled) currentUser = localProfile.profile;
  return currentUser && typeof currentUser.csrfToken === 'string' ? currentUser.csrfToken : null;
}

const sameSet = (a, b) => a.size === b.size && Array.from(a).every((id) => b.has(id));
const norm = (value) => (value || '').toLocaleLowerCase();

function OpAccessView({ module }) {
  const classes = useStyles();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canManage = profileReady && canManageOpAccess(user);

  const [data, setData] = useState({ users: [], customers: [] });
  const [saved, setSaved] = useState({}); // userId -> Set of customer ids on the server
  const [draft, setDraft] = useState({}); // userId -> Set of customer ids being edited
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [factoryQuery, setFactoryQuery] = useState('');
  const [factoryFilter, setFactoryFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null); // { severity, text }

  useEffect(() => {
    if (!canManage) return undefined;
    let active = true;
    setLoading(true);
    setError(false);
    fetchOpAccess().then((next) => {
      if (!active) return;
      const sets = {};
      next.users.forEach((row) => { sets[row.id] = new Set(row.customerIds); });
      setData(next);
      setSaved(sets);
      setDraft(sets);
      setSelectedId((current) => current || (next.users[0] ? next.users[0].id : null));
    }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canManage, reload]);

  const total = data.customers.length;
  const selected = data.users.find((row) => row.id === selectedId) || null;
  const selectedSet = (selected && draft[selected.id]) || new Set();
  const dirtyIds = useMemo(() => data.users
    .filter((row) => draft[row.id] && saved[row.id] && !sameSet(draft[row.id], saved[row.id]))
    .map((row) => row.id), [data.users, draft, saved]);

  const shownUsers = useMemo(() => data.users.filter((row) => {
    const count = (draft[row.id] || new Set()).size;
    if (userFilter === 'set' && count === 0) return false;
    if (userFilter === 'unset' && count > 0) return false;
    return `${norm(row.fullname)} ${norm(row.email)} ${norm(row.posit)}`.includes(norm(userQuery.trim()));
  }), [data.users, draft, userFilter, userQuery]);

  const shownFactories = useMemo(() => data.customers.filter((row) => {
    if (factoryFilter === 'on' && !selectedSet.has(row.id)) return false;
    if (factoryFilter === 'off' && selectedSet.has(row.id)) return false;
    return `${norm(row.shortName)} ${norm(row.fullName)} ${norm(row.province)}`
      .includes(norm(factoryQuery.trim()));
  }), [data.customers, factoryFilter, factoryQuery, selectedSet]);

  const update = useCallback((updater) => {
    if (!selected) return;
    setResult(null);
    setDraft((current) => ({ ...current, [selected.id]: updater(new Set(current[selected.id])) }));
  }, [selected]);

  const toggle = (id) => update((set) => {
    if (set.has(id)) set.delete(id); else set.add(id);
    return set;
  });
  const selectAll = () => update((set) => {
    shownFactories.forEach((row) => set.add(row.id));
    return set;
  });
  const clearAll = () => update((set) => {
    shownFactories.forEach((row) => set.delete(row.id));
    return set;
  });
  const save = async () => {
    setSaving(true);
    setResult(null);
    const failed = [];
    const nextSaved = { ...saved };
    // Sequential on purpose: each request is its own transaction on the server.
    for (let i = 0; i < dirtyIds.length; i += 1) {
      const id = dirtyIds[i];
      try {
        // eslint-disable-next-line no-await-in-loop
        await saveOpAccess({ userId: id, customerIds: Array.from(draft[id]) }, csrfToken);
        nextSaved[id] = new Set(draft[id]);
      } catch (err) {
        failed.push(id);
      }
    }
    setSaved(nextSaved);
    setSaving(false);
    setResult(failed.length
      ? { severity: 'error', text: `บันทึกไม่สำเร็จ ${failed.length} คน กรุณาลองใหม่` }
      : { severity: 'success', text: 'บันทึกการเปลี่ยนแปลงเรียบร้อย' });
  };

  const countLabel = (id) => {
    const count = (draft[id] || new Set()).size;
    if (count === 0) return 'ยังไม่กำหนด';
    return count === total ? `ทุกบริษัท (${total})` : `${count} บริษัท`;
  };

  let body;
  if (!profileReady) {
    body = <Box textAlign="center" p={4}><CircularProgress /></Box>;
  } else if (!canManage) {
    body = <Alert severity="warning">คุณไม่มีสิทธิ์จัดการสิทธิ์ผู้ใช้งาน OP</Alert>;
  } else if (loading) {
    body = <Box textAlign="center" p={4}><CircularProgress /></Box>;
  } else if (error) {
    body = (
      <Alert severity="error" action={<Button onClick={() => setReload(reload + 1)}>ลองใหม่</Button>}>
        ไม่สามารถโหลดข้อมูลสิทธิ์ได้
      </Alert>
    );
  } else if (data.users.length === 0) {
    body = <Alert severity="info">ไม่พบผู้ใช้งานที่เป็น Operation</Alert>;
  } else {
    body = (
      <Grid container spacing={3}>
        <Grid item xs={12} md={4} lg={3}>
          <Card className={classes.panel}>
            <Box className={classes.userHead}>
              <Typography variant="h5">รายชื่อเจ้าหน้าที่ Operation</Typography>
              <Chip size="small" color="primary" label={`${data.users.length} คน`} />
            </Box>
            <Box mt={2}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="ค้นหาชื่อ / อีเมล / ตำแหน่ง..."
                value={userQuery}
                onChange={(event) => setUserQuery(event.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
              />
            </Box>
            <Box className={classes.chips}>
              {[['all', 'ทั้งหมด'], ['set', 'ตั้งค่าแล้ว'], ['unset', 'ยังไม่กำหนด']].map(([value, label]) => (
                <Chip
                  key={value}
                  size="small"
                  label={label}
                  color={userFilter === value ? 'primary' : 'default'}
                  onClick={() => setUserFilter(value)}
                />
              ))}
            </Box>
            <List className={classes.userList} disablePadding>
              {shownUsers.length === 0 && (
                <Typography className={classes.muted}>ไม่พบผู้ใช้งาน</Typography>
              )}
              {shownUsers.map((row) => (
                <ListItem
                  key={row.id}
                  button
                  className={classes.userItem}
                  selected={row.id === selectedId}
                  onClick={() => { setSelectedId(row.id); setResult(null); }}
                >
                  <Box width="100%" minWidth={0}>
                    <Typography variant="subtitle2" className={classes.userName}>
                      {row.fullname || `ผู้ใช้ #${row.id}`}
                    </Typography>
                    <Typography variant="caption" className={classes.userEmail}>
                      {row.posit || '-'}
                    </Typography>
                    <Box mt={0.5}>
                      <Chip
                        size="small"
                        variant={(draft[row.id] || new Set()).size ? 'default' : 'outlined'}
                        color={(draft[row.id] || new Set()).size ? 'primary' : 'default'}
                        label={countLabel(row.id)}
                      />
                    </Box>
                  </Box>
                </ListItem>
              ))}
            </List>
          </Card>
        </Grid>
        <Grid item xs={12} md={8} lg={9}>
          <Card className={classes.panel}>
            <Typography variant="h5">{`จัดการสิทธิ์การเข้าถึงบริษัท (${total} บริษัท)`}</Typography>
            {selected && (
              <>
                <Typography className={classes.muted}>
                  {`ตั้งค่าสำหรับ: ${selected.fullname || selected.id} (${selected.posit || '-'})`}
                </Typography>
                <Box className={classes.toolbar}>
                  <TextField
                    className={classes.grow}
                    variant="outlined"
                    size="small"
                    placeholder="ค้นหาชื่อบริษัท / อักษรย่อ..."
                    value={factoryQuery}
                    onChange={(event) => setFactoryQuery(event.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
                  />
                  <TextField
                    select
                    variant="outlined"
                    size="small"
                    label="สถานะการเลือก"
                    value={factoryFilter}
                    onChange={(event) => setFactoryFilter(event.target.value)}
                    style={{ minWidth: 180 }}
                  >
                    <MenuItem value="all">{`ทั้งหมด (เลือกแล้ว ${selectedSet.size}/${total})`}</MenuItem>
                    <MenuItem value="on">เลือกแล้ว</MenuItem>
                    <MenuItem value="off">ยังไม่เลือก</MenuItem>
                  </TextField>
                  <Button variant="outlined" onClick={selectAll}>เลือกทั้งหมด</Button>
                  <Button variant="outlined" color="secondary" onClick={clearAll}>ล้างทั้งหมด</Button>
                </Box>
                <Typography className={classes.muted} gutterBottom>
                  {`เลือกแล้ว ${selectedSet.size} จาก ${total} บริษัท`}
                </Typography>
                {shownFactories.length === 0 && <Alert severity="info">ไม่พบบริษัทที่ตรงกับตัวกรอง</Alert>}
                <Grid container spacing={1} className={classes.scroll}>
                  {shownFactories.map((row) => {
                    const on = selectedSet.has(row.id);
                    return (
                      <Grid item xs={12} sm={6} lg={4} key={row.id}>
                        <div
                          className={`${classes.factory} ${on ? classes.factorySelected : ''}`}
                          role="presentation"
                          onClick={() => toggle(row.id)}
                        >
                          <Checkbox
                            color="primary"
                            checked={on}
                            onChange={() => toggle(row.id)}
                            onClick={(event) => event.stopPropagation()}
                            inputProps={{ 'aria-label': row.shortName || String(row.id) }}
                          />
                          <div className={classes.factoryText}>
                            <Typography variant="subtitle2">{row.shortName || row.id}</Typography>
                            <Typography variant="caption" className={classes.muted}>
                              {[row.fullName, row.province].filter(Boolean).join(' | ')}
                            </Typography>
                          </div>
                        </div>
                      </Grid>
                    );
                  })}
                </Grid>
              </>
            )}
          </Card>
        </Grid>
      </Grid>
    );
  }

  return (
    <Page className={classes.root} title="จัดการสิทธิ์ผู้ใช้งาน OP">
      <Container maxWidth="xl" disableGutters>
        <Box mb={3}>
          <ModulePageHeader
            icon={module.icon}
            sectionTitle={module.sectionTitle}
            title="จัดการสิทธิ์การมองเห็นของ OP"
            action={canManage && (
              <Button
                variant="contained"
                color="primary"
                startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveOutlinedIcon />}
                disabled={saving || dirtyIds.length === 0 || csrfToken === null}
                onClick={save}
              >
                บันทึก
              </Button>
            )}
          />
        </Box>
        {result && <Box mb={2}><Alert severity={result.severity}>{result.text}</Alert></Box>}
        {canManage && csrfToken === null && !loading && (
          <Box mb={2}><Alert severity="warning">ยังไม่มีเซสชันที่ยืนยันตัวตน จึงบันทึกไม่ได้</Alert></Box>
        )}
        {body}
      </Container>
    </Page>
  );
}

OpAccessView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired
  }).isRequired
};

export default OpAccessView;
