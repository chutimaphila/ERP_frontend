import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Button, CircularProgress, Grid, Typography, makeStyles
} from '@material-ui/core';
import {
  Grid as ExcelIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {},
  actionBtn: {
    marginLeft: theme.spacing(1),
    [theme.breakpoints.down('xs')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1),
      marginRight: theme.spacing(1)
    }
  }
}));

function Header({
  className, onRefresh, onOpenExport, isSyncing, ...rest
}) {
  const classes = useStyles();

  return (
    <Grid
      className={clsx(classes.root, className)}
      container
      justify="space-between"
      alignItems="center"
      spacing={2}
      {...rest}
    >
      <Grid item xs={12}>
        <Typography variant="h3" color="textPrimary">
          ทะเบียนข้อมูลพนักงานขับรถ
        </Typography>
        <Typography variant="body2" color="textSecondary">
          ตรวจสอบความพร้อมใบอนุญาตขับขี่ เอกสารสำคัญ และส่งออกรายงานแบบกลุ่ม
        </Typography>
      </Grid>

      <Grid item xs={12}>
        <Grid container spacing={1} alignItems="center">
          {isSyncing && (
            <Grid item xs={12} sm>
              <Typography variant="body2" color="textSecondary">
                <CircularProgress size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                กำลังดึงข้อมูลล่าสุดจาก API...
              </Typography>
            </Grid>
          )}
          <Grid item xs={12} sm="auto">
            <Button
              startIcon={<RefreshIcon size={16} />}
              onClick={onRefresh}
              disabled={isSyncing}
            >
              {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลล่าสุด'}
            </Button>
          </Grid>

          <Grid item xs={12} sm="auto">
            <Button
              variant="outlined"
              color="primary"
              className={classes.actionBtn}
              startIcon={<ExcelIcon size={16} />}
              onClick={() => onOpenExport('EXCEL')}
            >
              ส่งออก Excel
            </Button>
          </Grid>
        </Grid>
      </Grid>
    </Grid>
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
