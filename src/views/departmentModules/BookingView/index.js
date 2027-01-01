import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Container, Grid,
  InputAdornment, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import SearchIcon from '@material-ui/icons/Search';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import { fetchBookingCustomers } from 'src/services/vehicleService';
import getBookingLinks, { hasNoBookingSystem } from 'src/config/bookingLinks';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', padding: theme.spacing(3), backgroundColor: theme.palette.background.dark },
  filters: { padding: theme.spacing(2), margin: theme.spacing(3, 0) },
  card: {
    height: '100%',
    transition: 'box-shadow .2s, transform .2s',
    '&:hover': { boxShadow: theme.shadows[6], transform: 'translateY(-2px)' }
  },
  content: { height: '100%', display: 'flex', flexDirection: 'column' },
  head: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap'
  },
  fullName: { flexGrow: 1, margin: theme.spacing(1, 0, 3), wordBreak: 'break-word' },
  actions: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: theme.spacing(1)
  },
  filterButtons: { display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1) }
}));

function BookingView({ module }) {
  const classes = useStyles();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useSessionState('booking.query', '');
  const [customer, setCustomer] = useSessionState('booking.customer', 'ALL');
  const [reload, setReload] = useState(0);
  const latest = useRef(0);
  const load = useCallback((quiet = false) => {
    latest.current += 1;
    const mine = latest.current;
    if (!quiet) {
      setLoading(true);
      setError(false);
    }
    fetchBookingCustomers().then((rows) => {
      if (mine === latest.current) {
        setCustomers(rows.slice().sort((a, b) => (
          (a.SHORT_NAME || '').localeCompare(b.SHORT_NAME || '', 'th')
        )));
      }
    }).catch(() => { if (mine === latest.current && !quiet) setError(true); })
      .finally(() => { if (mine === latest.current) setLoading(false); });
  }, []);
  useEffect(() => {
    load();
    return () => { latest.current += 1; };
  }, [load, reload]);
  useAutoRefresh(() => load(true), !loading && !error);
  const shown = useMemo(() => customers.filter((row) => (
    (customer === 'ALL' || row.CODE === customer)
    && `${row.SHORT_NAME || ''} ${row.FULL_NAME || ''}`.toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase())
  )), [customers, customer, query]);
  const reset = () => { setQuery(''); setCustomer('ALL'); };
  return (
    <Page className={classes.root} title="ระบบจองรถ">
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title="ระบบจองรถ"
          description="เลือกบริษัทเพื่อเข้าระบบจองรถของบริษัทนั้น"
        />
        <Card className={classes.filters}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={5}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="ค้นหาบริษัท / ชื่อย่อลูกค้า..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField
                select
                fullWidth
                variant="outlined"
                size="small"
                label="บริษัทที่วิ่งงาน"
                value={customer}
                onChange={(event) => setCustomer(event.target.value)}
                SelectProps={{ MenuProps: { PaperProps: { style: { maxHeight: 340 } } } }}
              >
                <MenuItem value="ALL">ทุกบริษัท</MenuItem>
                {customers.map((row) => (
                  <MenuItem key={row.CODE} value={row.CODE}>{row.SHORT_NAME || row.CODE}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} md={3} className={classes.filterButtons}>
              <Button variant="outlined" onClick={reset} disabled={loading}>
                ดูทั้งหมด (
                {customers.length}
                {' '}
                บริษัท)
              </Button>
              <Button onClick={reset} disabled={!query && customer === 'ALL'}>ล้างตัวกรอง</Button>
            </Grid>
          </Grid>
        </Card>
        {loading && <Box textAlign="center" p={4}><CircularProgress /></Box>}
        {error && (
          <Alert severity="error" action={<Button onClick={() => setReload(reload + 1)}>ลองใหม่</Button>}>
            ไม่สามารถโหลดข้อมูลบริษัทได้
          </Alert>
        )}
        {!loading && !error && shown.length === 0 && <Alert severity="info">ไม่พบข้อมูลบริษัท</Alert>}
        {!loading && !error && (
          <Grid container spacing={3}>
            {shown.map((row) => {
              const links = getBookingLinks(row.SHORT_NAME);
              return (
                <Grid item xs={12} sm={6} md={4} lg={3} key={row.CODE}>
                  <Card className={classes.card}>
                    <CardContent className={classes.content}>
                      <Box className={classes.head}>
                        <Typography variant="h4">{row.SHORT_NAME || row.CODE}</Typography>
                        <Chip
                          size="small"
                          color={links.length ? 'primary' : 'default'}
                          label={links.length ? 'พร้อมจอง' : 'ยังไม่เปิดใช้งาน'}
                        />
                      </Box>
                      <Typography className={classes.fullName}>{row.FULL_NAME || '-'}</Typography>
                      {hasNoBookingSystem(row.SHORT_NAME) && (
                        <Typography variant="caption" color="textSecondary">(ยังไม่มีระบบการจอง)</Typography>
                      )}
                      <Box className={classes.actions}>
                        {(links.length ? links : [{ label: null, url: undefined }]).map((link) => (
                          <Button
                            key={link.url || 'none'}
                            variant="contained"
                            color="primary"
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            disabled={!link.url}
                            endIcon={<ArrowForwardIcon />}
                          >
                            {link.label ? `เข้าสู่การจอง (${link.label})` : 'เข้าสู่การจอง'}
                          </Button>
                        ))}
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </Container>
    </Page>
  );
}
BookingView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired
  }).isRequired
};
export default BookingView;
