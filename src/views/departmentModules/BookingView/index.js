import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, CircularProgress, Container, Grid,
  InputAdornment, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import SearchIcon from '@material-ui/icons/Search';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import { fetchVehicleCustomers } from 'src/services/vehicleService';

const bookingLinks = {
  SOLSTICE: 'https://dev.khungpattana.com/solstice/',
  DAIKYO: 'https://dev.khungpattana.com/daikyo/'
};
const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', padding: theme.spacing(3), backgroundColor: theme.palette.background.dark },
  filters: { padding: theme.spacing(2), margin: theme.spacing(3, 0) },
  card: { height: '100%' },
  content: { height: '100%', display: 'flex', flexDirection: 'column' },
  fullName: { flexGrow: 1, margin: theme.spacing(1, 0, 3) },
  action: { alignSelf: 'flex-end' }
}));

function BookingView({ module }) {
  const classes = useStyles();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [customer, setCustomer] = useState('ALL');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    fetchVehicleCustomers().then((rows) => {
      if (active) {
        setCustomers(rows.slice().sort((a, b) => (
          (a.SHORT_NAME || '').localeCompare(b.SHORT_NAME || '', 'th')
        )));
      }
    }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  const shown = useMemo(() => customers.filter((row) => (
    (customer === 'ALL' || row.CODE === customer)
    && `${row.SHORT_NAME || ''} ${row.FULL_NAME || ''}`.toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase())
  )), [customers, customer, query]);
  const reset = () => { setQuery(''); setCustomer('ALL'); };
  return (
    <Page className={classes.root} title="ระบบจองรถ">
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader icon={module.icon} sectionTitle={module.sectionTitle} title="ระบบจองรถ" />
        <Card className={classes.filters}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={5}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="ค้นหาโรงงาน / ชื่อย่อลูกค้า..."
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
                label="ลูกค้า / โรงงาน"
                value={customer}
                onChange={(event) => setCustomer(event.target.value)}
                SelectProps={{ MenuProps: { PaperProps: { style: { maxHeight: 340 } } } }}
              >
                <MenuItem value="ALL">ทุกโรงงาน / ลูกค้า</MenuItem>
                {customers.map((row) => (
                  <MenuItem key={row.CODE} value={row.CODE}>{row.SHORT_NAME || row.CODE}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} md={3}>
              <Button variant="outlined" onClick={reset} disabled={loading}>
                ดูทั้งหมด (
                {customers.length}
                {' '}
                โรงงาน)
              </Button>
              <Button onClick={reset} disabled={!query && customer === 'ALL'}>ล้างตัวกรอง</Button>
            </Grid>
          </Grid>
        </Card>
        {loading && <Box textAlign="center" p={4}><CircularProgress /></Box>}
        {error && (
          <Alert severity="error" action={<Button onClick={() => setReload(reload + 1)}>ลองใหม่</Button>}>
            ไม่สามารถโหลดข้อมูลโรงงานได้
          </Alert>
        )}
        {!loading && !error && shown.length === 0 && <Alert severity="info">ไม่พบข้อมูลโรงงาน</Alert>}
        {!loading && !error && (
          <Grid container spacing={3}>
            {shown.map((row) => {
              const link = bookingLinks[(row.SHORT_NAME || '').trim().toUpperCase()];
              return (
                <Grid item xs={12} sm={6} md={4} key={row.CODE}>
                  <Card className={classes.card}>
                    <CardContent className={classes.content}>
                      <Typography variant="h4">{row.SHORT_NAME || row.CODE}</Typography>
                      <Typography className={classes.fullName}>{row.FULL_NAME || '-'}</Typography>
                      <Button
                        className={classes.action}
                        variant="contained"
                        color="primary"
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        disabled={!link}
                        endIcon={<ArrowForwardIcon />}
                      >
                        เข้าสู่การจอง
                      </Button>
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
