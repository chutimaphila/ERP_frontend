import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, Button, CircularProgress, Grid, Typography, makeStyles
} from '@material-ui/core';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import {
  Grid as ExcelIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {
    position: 'relative',
    overflow: 'hidden',
    border: '1px solid #D9E4EB',
    borderRadius: 18,
    backgroundColor: theme.palette.background.paper,
    padding: theme.spacing(1.5, 3.5),
    '&::before': {
      content: '""',
      position: 'absolute',
      left: 0,
      top: theme.spacing(1.5),
      bottom: theme.spacing(1.5),
      width: 6,
      borderRadius: '0 5px 5px 0',
      backgroundColor: theme.palette.primary.main
    },
    [theme.breakpoints.down('sm')]: {
      padding: theme.spacing(2, 2.5)
    },
    [theme.breakpoints.down('xs')]: {
      padding: theme.spacing(1.5, 1.5)
    }
  },
  content: {
    minWidth: 0
  },
  identity: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0
  },
  iconWrap: {
    width: 52,
    height: 52,
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E7F3F7',
    color: theme.palette.primary.main,
    marginRight: theme.spacing(1.75),
    '& svg': { fontSize: 32 },
    [theme.breakpoints.down('xs')]: {
      width: 44,
      height: 44,
      borderRadius: 12,
      marginRight: theme.spacing(1.25),
      '& svg': { fontSize: 28 }
    }
  },
  eyebrow: {
    color: theme.palette.primary.main,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.18em',
    lineHeight: 1.5,
    marginBottom: theme.spacing(0.5),
    [theme.breakpoints.down('xs')]: {
      fontSize: 12,
      letterSpacing: '0.14em'
    }
  },
  title: {
    fontSize: 23,
    fontWeight: 700,
    lineHeight: 1.2,
    marginBottom: theme.spacing(0.5),
    [theme.breakpoints.down('xs')]: { fontSize: '1.2rem' }
  },
  description: {
    color: theme.palette.text.secondary,
    fontSize: 12,
    lineHeight: 1.4,
    maxWidth: 620,
    [theme.breakpoints.down('xs')]: { fontSize: 12 }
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
    columnGap: 0,
    '& > *': { flex: '0 1 210px' },
    // child margin instead of flex gap, which does not render for some users
    '& > * + *': { marginLeft: theme.spacing(2) },
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      '& > *': { flex: 'none' },
      '& > * + *': { marginLeft: 0, marginTop: theme.spacing(1) }
    }
  },
  refreshGroup: {
    width: '100%'
  },
  actionButton: {
    width: '100%',
    minHeight: 44,
    borderRadius: 9,
    fontSize: 13,
    fontWeight: 600,
    '& .MuiButton-startIcon': { marginRight: theme.spacing(1.5) },
    '& svg': { width: 20, height: 20 },
    [theme.breakpoints.down('xs')]: {
      minHeight: 40,
      fontSize: 12,
      borderRadius: 8
    }
  },
  refreshButton: {
    border: '2px solid #D2E0E8',
    color: theme.palette.primary.main,
    backgroundColor: '#fff',
    '&:hover': {
      border: '2px solid #AFC8D5',
      backgroundColor: '#F7FBFC'
    }
  },
  exportButton: {
    width: '100%',
    color: '#fff',
    backgroundColor: theme.palette.primary.main,
    '&:hover': { backgroundColor: theme.palette.primary.dark }
  },
  syncHint: {
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: 12,
    textAlign: 'center',
    [theme.breakpoints.down('sm')]: { textAlign: 'left' },
    [theme.breakpoints.down('xs')]: { fontSize: 11 }
  }
}));

function Header({
  className, onRefresh, onCreate, showRegistration, onOpenExport, isSyncing, showExport = true,
  icon: Icon = AssignmentIndOutlinedIcon, title = 'ข้อมูลพนักงานขับรถ', eyebrow = 'MASTER DATA / DRIVER INFORMATION', description, createLabel = 'ลงทะเบียนพขร.ใหม่', ...rest
}) {
  const classes = useStyles();

  return (
    <Box className={clsx(classes.root, className)} {...rest}>
      <Grid container spacing={3} alignItems="center" justify="space-between">
        <Grid item xs={12} md={5} className={classes.content}>
          <Box className={classes.identity}>
            <Box className={classes.iconWrap} aria-hidden="true">
              <Icon />
            </Box>
            <Box minWidth={0}>
              <Typography className={classes.eyebrow}>
                {eyebrow}
              </Typography>
              <Typography className={classes.title} variant="h3" color="textPrimary">
                {title}
              </Typography>
              {description && (
                <Typography className={classes.description}>{description}</Typography>
              )}
            </Box>
          </Box>
        </Grid>

        <Grid item xs={12} md={7}>
          <Box className={showRegistration ? classes.actions : `${classes.actions} ${classes.compactActions}`}>
            <Box className={classes.refreshGroup}>
              <Button
                className={clsx(classes.actionButton, classes.refreshButton)}
                startIcon={isSyncing
                  ? <CircularProgress size={24} color="inherit" />
                  : <RefreshIcon />}
                onClick={onRefresh}
                disabled={isSyncing}
              >
                {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลล่าสุด'}
              </Button>
              <Typography className={classes.syncHint}>
                คลิกเมื่อมีการอัปเดตข้อมูลในฐานข้อมูล
              </Typography>
            </Box>
            {showRegistration && <Button disabled={!onCreate} className={clsx(classes.actionButton, classes.refreshButton)} startIcon={<AddOutlinedIcon />} variant="outlined" color="primary" onClick={onCreate}>{createLabel}</Button>}
            {showExport && (
            <Button
              className={clsx(classes.actionButton, classes.exportButton)}
              startIcon={<ExcelIcon />}
              onClick={() => onOpenExport('EXCEL')}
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

Header.propTypes = {
  className: PropTypes.string,
  onRefresh: PropTypes.func.isRequired,
  showRegistration: PropTypes.bool,
  onCreate: PropTypes.func,
  /** required while showExport is on */
  onOpenExport: PropTypes.func,
  isSyncing: PropTypes.bool,
  showExport: PropTypes.bool,
  icon: PropTypes.elementType,
  title: PropTypes.string,
  eyebrow: PropTypes.string,
  description: PropTypes.string,
  createLabel: PropTypes.string
};

Header.defaultProps = {
  isSyncing: false
};

export default Header;
