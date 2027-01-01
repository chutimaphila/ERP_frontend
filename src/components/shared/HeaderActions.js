import React from 'react';
import PropTypes from 'prop-types';
import { Button, CircularProgress, makeStyles } from '@material-ui/core';
import { FileText as PdfIcon, Grid as ExcelIcon, RefreshCw as RefreshIcon } from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'flex',
    flexWrap: 'wrap',
    // child margins instead of flex `gap`, which does not render for some users
    margin: theme.spacing(-0.5),
    '& > *': { margin: theme.spacing(0.5) },
    [theme.breakpoints.down('xs')]: { '& > *': { flex: '1 1 100%' } }
  },
  button: {
    minWidth: 160,
    minHeight: 44,
    borderRadius: 9,
    fontSize: 13,
    fontWeight: 600,
    '& .MuiButton-startIcon': { marginRight: theme.spacing(1.5) },
    '& svg': { width: 20, height: 20 }
  },
  plain: {
    border: '2px solid #D2E0E8',
    color: theme.palette.primary.main,
    backgroundColor: '#fff',
    '&:hover': { border: '2px solid #AFC8D5', backgroundColor: '#F7FBFC' }
  },
  filled: {
    color: '#fff',
    backgroundColor: theme.palette.primary.main,
    '&:hover': { backgroundColor: theme.palette.primary.dark },
    '&.Mui-disabled': { color: '#64748B', backgroundColor: '#E2E8F0' }
  }
}));

/** The buttons of a page header, as on the master data pages; one without its handler is hidden. */
export default function HeaderActions({
  onReload, loading, reloadDisabled, onPdf, onExcel, exporting, exportDisabled
}) {
  const classes = useStyles();
  return (
    <div className={classes.root}>
      {onReload && (
        <Button
          className={`${classes.button} ${classes.plain}`}
          startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <RefreshIcon />}
          onClick={() => onReload()}
          disabled={loading || reloadDisabled}
        >
          โหลดใหม่
        </Button>
      )}
      {onPdf && (
        <Button
          className={`${classes.button} ${classes.plain}`}
          startIcon={<PdfIcon />}
          onClick={() => onPdf()}
          disabled={exportDisabled}
        >
          ส่งออก PDF
        </Button>
      )}
      {onExcel && (
        <Button
          className={`${classes.button} ${classes.filled}`}
          startIcon={<ExcelIcon />}
          onClick={() => onExcel()}
          disabled={exporting || exportDisabled}
        >
          {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
        </Button>
      )}
    </div>
  );
}

HeaderActions.propTypes = {
  onReload: PropTypes.func,
  loading: PropTypes.bool,
  reloadDisabled: PropTypes.bool,
  onPdf: PropTypes.func,
  onExcel: PropTypes.func,
  exporting: PropTypes.bool,
  exportDisabled: PropTypes.bool
};

HeaderActions.defaultProps = {
  onReload: null,
  loading: false,
  reloadDisabled: false,
  onPdf: null,
  onExcel: null,
  exporting: false,
  exportDisabled: false
};
