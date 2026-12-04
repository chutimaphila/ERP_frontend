import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, Button, CircularProgress, Typography, makeStyles
} from '@material-ui/core';
import PermContactCalendarOutlinedIcon from '@material-ui/icons/PermContactCalendarOutlined';
import {
  Grid as ExcelIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';
import SectionHeader from 'src/components/SectionHeader';

const useStyles = makeStyles((theme) => ({
  actions: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    [theme.breakpoints.down('sm')]: {
      justifyContent: 'flex-start',
      flexWrap: 'wrap'
    },
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      alignItems: 'stretch',
      width: '100%'
    }
  },
  refreshGroup: {
    width: 200,
    maxWidth: '100%',
    [theme.breakpoints.down('xs')]: { width: '100%' }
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
    width: 190,
    marginLeft: theme.spacing(2),
    color: '#fff',
    backgroundColor: theme.palette.primary.main,
    '&:hover': { backgroundColor: theme.palette.primary.dark },
    [theme.breakpoints.down('sm')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1.5)
    },
    [theme.breakpoints.down('xs')]: { width: '100%' }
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
  className, onRefresh, onOpenExport, isSyncing, ...rest
}) {
  const classes = useStyles();

  return (
    <SectionHeader
      className={className}
      eyebrow="SAFE-OP / DRIVER INFORMATION"
      title="ทะเบียนข้อมูลพนักงานขับรถ"
      description="ตรวจสอบความพร้อมใบอนุญาตขับขี่ เอกสารสำคัญ และส่งออกรายงานแบบกลุ่ม"
      icon={<PermContactCalendarOutlinedIcon />}
      actions={(
        <Box className={classes.actions}>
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
          <Button
            className={clsx(classes.actionButton, classes.exportButton)}
            startIcon={<ExcelIcon />}
            onClick={() => onOpenExport('EXCEL')}
          >
            ส่งออก Excel
          </Button>
        </Box>
      )}
      {...rest}
    />
  );
}

Header.propTypes = {
  className: PropTypes.string,
  onRefresh: PropTypes.func.isRequired,
  onOpenExport: PropTypes.func.isRequired,
  isSyncing: PropTypes.bool
};

Header.defaultProps = {
  isSyncing: false
};

export default Header;
