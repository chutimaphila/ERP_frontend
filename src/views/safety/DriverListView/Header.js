import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, Button, CircularProgress, Grid, Typography, makeStyles
} from '@material-ui/core';
import {
  Grid as ExcelIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {},
  syncHint: {
    marginTop: theme.spacing(0.5),
    maxWidth: 280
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
      <Grid item xs={12} md={7}>
        <Typography variant="h3" color="textPrimary">
          ทะเบียนข้อมูลพนักงานขับรถ
        </Typography>
        <Typography variant="body2" color="textSecondary">
          ตรวจสอบความพร้อมใบอนุญาตขับขี่ เอกสารสำคัญ และส่งออกรายงานแบบกลุ่ม
        </Typography>
      </Grid>

      <Grid item xs={12} md={5}>
        <Grid container spacing={1} alignItems="center" justify="flex-end">
          {isSyncing && (
            <Grid item xs={12} sm>
              <Typography variant="body2" color="textSecondary" component="div">
                <CircularProgress size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                กำลังดึงข้อมูลล่าสุดจาก API...
              </Typography>
            </Grid>
          )}
          <Grid item xs={12} sm="auto">
            <Box display="flex" flexDirection="column" alignItems="flex-end">
              <Button
                startIcon={isSyncing
                  ? <CircularProgress size={16} color="inherit" />
                  : <RefreshIcon size={16} />}
                onClick={onRefresh}
                disabled={isSyncing}
              >
                {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลล่าสุด'}
              </Button>
              <Typography
                className={classes.syncHint}
                variant="caption"
                color="textSecondary"
                align="right"
              >
                คลิกเมื่อมีการอัปเดตข้อมูลในฐานข้อมูล
              </Typography>
            </Box>
          </Grid>

          <Grid item xs={12} sm="auto">
            <Box display="flex" justifyContent="flex-end">
              <Button
                variant="outlined"
                color="primary"
                startIcon={<ExcelIcon size={16} />}
                onClick={() => onOpenExport('EXCEL')}
              >
                ส่งออก Excel
              </Button>
            </Box>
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
