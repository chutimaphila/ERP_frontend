import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Dialog, DialogContent, DialogTitle, IconButton, makeStyles, useMediaQuery
} from '@material-ui/core';
import { X as CloseIcon } from 'react-feather';

const useStyles = makeStyles((theme) => ({
  documentFrame: {
    display: 'block',
    width: '100%',
    maxWidth: '100%',
    height: '75vh',
    minHeight: 320,
    border: 0
  },
  documentImage: {
    display: 'block',
    maxWidth: '100%',
    maxHeight: '75vh',
    height: 'auto',
    objectFit: 'contain',
    margin: '0 auto'
  },
  documentPaper: {
    '&.MuiDialog-paperWidthLg': {
      maxHeight: 'calc(100% - 48px)',
      [theme.breakpoints.down('sm')]: {
        maxWidth: 'calc(100% - 32px)'
      },
      [theme.breakpoints.down('xs')]: {
        width: '100%',
        maxWidth: '100%',
        height: '100%',
        maxHeight: '100%',
        margin: 0,
        borderRadius: 0
      }
    }
  },
  documentContent: {
    minWidth: 0,
    overflowX: 'hidden',
    [theme.breakpoints.down('xs')]: {
      padding: theme.spacing(1.5)
    }
  },
  mobileDocumentFrame: {
    [theme.breakpoints.down('xs')]: {
      height: 'calc(100vh - 112px)',
      minHeight: 0
    }
  }
}));

export default function DocumentPreview({ viewer, onClose }) {
  const classes = useStyles();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('xs'));
  return (
    <Dialog
    open={Boolean(viewer.url)}
    onClose={onClose}
    disablePortal
    fullScreen={isMobile}
    fullWidth
    maxWidth="lg"
    scroll="paper"
    style={{
      position: 'absolute', top: 0, right: 0, bottom: 0, left: 0
    }}
    PaperProps={{ className: classes.documentPaper }}
    BackdropProps={{ style: { position: 'absolute' } }}
    aria-labelledby="document-dialog-title"
  >
    <DialogTitle id="document-dialog-title">
      <Box display="flex" alignItems="center" justifyContent="space-between">
        <span>{viewer.title}</span>
        <IconButton aria-label="Close PDF viewer" onClick={onClose} size="small">
          <CloseIcon size={20} />
        </IconButton>
      </Box>
    </DialogTitle>
    <DialogContent className={classes.documentContent} dividers>
      {viewer.url && viewer.mimeType === 'application/pdf' && (
        <iframe
          className={`${classes.documentFrame} ${classes.mobileDocumentFrame}`}
          src={viewer.url}
          title={viewer.title}
        />
      )}
      {viewer.url && viewer.mimeType.startsWith('image/') && (
        <img className={classes.documentImage} src={viewer.url} alt={viewer.title} />
      )}
    </DialogContent>
  </Dialog>
  );
}

DocumentPreview.propTypes = {
  viewer: PropTypes.shape({ url: PropTypes.string, title: PropTypes.string, mimeType: PropTypes.string }).isRequired,
  onClose: PropTypes.func.isRequired
};
