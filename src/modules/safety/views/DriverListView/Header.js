import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { Button, Grid, Typography, makeStyles } from '@material-ui/core';
import {
  FileText as PdfIcon,
  Grid as ExcelIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';

const useStyles = makeStyles(theme => ({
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

function Header({ className, onRefresh, onOpenExport, isSyncing, ...rest }) {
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
      <Grid item>
        <Typography variant="h3" color="textPrimary">
          ทะเบียนข้อมูลพนักงานขับรถ
        </Typography>
        <Typography variant="body2" color="textSecondary">
          ตรวจสอบความพร้อมใบอนุญาตขับขี่ เอกสารสำคัญ และส่งออกรายงานแบบกลุ่ม
        </Typography>
      </Grid>

      <Grid item>
        <Button
          startIcon={<RefreshIcon size={16} />}
          onClick={onRefresh}
          disabled={isSyncing}
        >
          {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลล่าสุด'}
        </Button>

        <Button
          variant="outlined"
          color="primary"
          className={classes.actionBtn}
          startIcon={<ExcelIcon size={16} />}
          onClick={() => onOpenExport('EXCEL')}
        >
          ส่งออก Excel
        </Button>

        <Button
          variant="contained"
          color="primary"
          className={classes.actionBtn}
          startIcon={<PdfIcon size={16} />}
          onClick={() => onOpenExport('PDF')}
        >
          ส่งออก PDF
        </Button>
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
