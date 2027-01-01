import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Grid, Typography, makeStyles
} from '@material-ui/core';
import AirportShuttleOutlinedIcon from '@material-ui/icons/AirportShuttleOutlined';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import { Grid as ExcelIcon, RefreshCw as RefreshIcon } from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {
    position: 'relative',
    overflow: 'hidden',
    border: '1px solid #D9E4EB',
    borderRadius: 18,
    backgroundColor: theme.palette.background.paper,
    padding: theme.spacing(2, 3.5),
    '&::before': {
      content: '""',
      position: 'absolute',
      left: 0,
      top: 12,
      bottom: 12,
      width: 6,
      borderRadius: '0 5px 5px 0',
      backgroundColor: theme.palette.primary.main
    },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5) }
  },
  identity: { display: 'flex', alignItems: 'center', minWidth: 0 },
  iconWrap: {
    width: 56,
    height: 56,
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E7F3F7',
    color: theme.palette.primary.main,
    marginRight: theme.spacing(2),
    '& svg': { fontSize: 34 },
    [theme.breakpoints.down('xs')]: {
      width: 44, height: 44, marginRight: 12, '& svg': { fontSize: 27 }
    }
  },
  eyebrow: {
    color: theme.palette.primary.main,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.18em',
    lineHeight: 1.5,
    marginBottom: theme.spacing(0.5)
  },
  title: {
    fontSize: 23, fontWeight: 700, lineHeight: 1.2, [theme.breakpoints.down('xs')]: { fontSize: 19 }
  },
  actions: {
    display: 'grid',
    gridTemplateColumns: '200px 220px 190px',
    columnGap: theme.spacing(2),
    alignItems: 'start',
    justifyContent: 'flex-end',
    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      justifyContent: 'flex-start',
      marginTop: theme.spacing(2)
    },
    [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  },
  compactActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    '& > *': { flex: '0 1 210px' },
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      '& > *': { flex: 'none' }
    }
  },
  refreshGroup: {
    width: '100%'
  },
  button: {
    width: '100%',
    minHeight: 44,
    borderRadius: 9,
    fontSize: 13,
    fontWeight: 600,
    '& svg': { width: 20, height: 20 },
    [theme.breakpoints.down('xs')]: { width: '100%', minHeight: 40 }
  },
  refresh: {
    border: '2px solid #D2E0E8',
    color: theme.palette.primary.main,
    background: '#fff',
    '&:hover': { border: '2px solid #AFC8D5', backgroundColor: '#F7FBFC' }
  },
  export: {
    width: '100%',
    color: '#fff',
    backgroundColor: theme.palette.primary.main,
    '&:hover': { backgroundColor: theme.palette.primary.dark }
  },
  syncHint: {
    display: 'block',
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: 12,
    textAlign: 'center',
    [theme.breakpoints.down('sm')]: { textAlign: 'left' },
    [theme.breakpoints.down('xs')]: { fontSize: 11 }
  }
}));

function VehicleHeader({
  onRefresh, onOpenExport, onCreate, isRefreshing, canExport, canCreate, showRegistration
}) {
  const classes = useStyles();
  return (
    <Box className={classes.root}>
      <Grid container spacing={2} alignItems="center" justify="space-between">
        <Grid item xs={12} md={5}>
          <Box className={classes.identity}>
            <Box className={classes.iconWrap} aria-hidden="true">
              <AirportShuttleOutlinedIcon />
            </Box>
            <Box minWidth={0}>
              <Typography className={classes.eyebrow}>
                MASTER DATA / VEHICLES INFORMATION
              </Typography>
              <Typography className={classes.title} variant="h3" color="textPrimary">
                ข้อมูลยานพาหนะ
              </Typography>
              <Typography variant="caption" color="textSecondary">
                ค้นหา ดูรายละเอียด และส่งออกข้อมูลยานพาหนะ
              </Typography>
            </Box>
          </Box>
        </Grid>
        <Grid item xs={12} md={7}>
          <Box className={showRegistration ? classes.actions : `${classes.actions} ${classes.compactActions}`}>
            <Box className={classes.refreshGroup} data-testid="vehicle-refresh-group">
              <Button
                className={`${classes.button} ${classes.refresh}`}
                startIcon={isRefreshing ? <CircularProgress size={18} color="inherit" /> : <RefreshIcon />}
                onClick={onRefresh}
                disabled={isRefreshing}
              >
                {isRefreshing ? 'กำลังโหลดข้อมูล…' : 'ซิงค์ข้อมูลล่าสุด'}
              </Button>
              <Typography className={classes.syncHint} variant="caption" component="div">
                คลิกเมื่อมีการอัปเดตข้อมูลในฐานข้อมูล
              </Typography>
            </Box>
            {showRegistration && (
              <Button
                className={`${classes.button} ${classes.refresh}`}
                disabled={!canCreate}
                startIcon={<AddOutlinedIcon />}
                onClick={onCreate}
              >
                ลงทะเบียนยานพาหนะใหม่
              </Button>
            )}
            {canExport && (
              <Button
                className={`${classes.button} ${classes.export}`}
                data-testid="vehicle-export-button"
                startIcon={<ExcelIcon />}
                onClick={onOpenExport}
              >
                ส่งออก Excel
              </Button>
            )}
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}

VehicleHeader.propTypes = {
  onRefresh: PropTypes.func.isRequired,
  onOpenExport: PropTypes.func.isRequired,
  showRegistration: PropTypes.bool,
  onCreate: PropTypes.func,
  isRefreshing: PropTypes.bool,
  canExport: PropTypes.bool,
  canCreate: PropTypes.bool
};

VehicleHeader.defaultProps = {
  isRefreshing: false, canExport: false, canCreate: false, onCreate: undefined
};

export default VehicleHeader;
