import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { useDropzone } from 'react-dropzone';
import {
  Box, Button, ButtonBase, CircularProgress, Grid, IconButton, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AttachFileOutlinedIcon from '@material-ui/icons/AttachFileOutlined';
import CloudUploadOutlinedIcon from '@material-ui/icons/CloudUploadOutlined';
import DeleteOutlinedIcon from '@material-ui/icons/DeleteOutlined';
import OpenInNewOutlinedIcon from '@material-ui/icons/OpenInNewOutlined';
import { fetchPaymentRequestFile } from 'src/services/paymentRequestService';
import bytesToSize from 'src/utils/bytesToSize';
import { checkFiles } from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  drop: {
    padding: theme.spacing(3, 2),
    marginBottom: theme.spacing(2),
    border: `2px dashed ${theme.palette.primary.light}`,
    borderRadius: 12,
    backgroundColor: '#F4F9FB',
    textAlign: 'center',
    cursor: 'pointer',
    '&:focus': { outline: `2px solid ${theme.palette.primary.main}` }
  },
  dragging: { backgroundColor: '#E7F3F7' },
  file: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
    border: '1px solid #D9E4EB',
    borderRadius: 10
  },
  selected: { borderColor: theme.palette.primary.main, backgroundColor: '#E7F3F7' },
  open: {
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 52,
    justifyContent: 'flex-start',
    padding: theme.spacing(1, 1.5),
    textAlign: 'left',
    borderRadius: 10,
    '& svg': { marginRight: theme.spacing(1), color: theme.palette.primary.main }
  },
  name: { overflowWrap: 'anywhere' },
  detail: { display: 'block' },
  preview: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 420,
    padding: theme.spacing(2),
    borderRadius: 12,
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('sm')]: { minHeight: 160, padding: theme.spacing(1) }
  },
  frame: {
    width: '100%',
    height: 560,
    border: 0,
    backgroundColor: '#FFFFFF',
    [theme.breakpoints.down('sm')]: { height: 380 }
  },
  image: { maxWidth: '100%', maxHeight: 560 }
}));

/**
 * "ไฟล์แนบ" tab. Picked files wait in the browser (entry.file) until the request is saved;
 * saved ones (entry.id) are fetched when opened.
 */
function AttachmentsPanel({
  entries, editable, onAdd, onRemove, fetchFile
}) {
  const classes = useStyles();
  const [selectedKey, setSelectedKey] = useState(null);
  const [preview, setPreview] = useState({ url: '', error: '' });
  const [problem, setProblem] = useState('');
  const selected = entries.find(({ key }) => key === selectedKey) || entries[0];
  const activeKey = selected ? selected.key : null;
  const activeFile = selected ? selected.file : null;
  const activeId = selected ? selected.id : null;

  useEffect(() => {
    let current = true;
    let url = '';
    setPreview({ url: '', error: '' });
    if (activeKey === null) return undefined;
    const show = (blob) => {
      if (!current) return;
      url = URL.createObjectURL(blob);
      setPreview({ url, error: '' });
    };
    if (activeFile) {
      show(activeFile);
    } else {
      fetchFile(activeId).then(show).catch(() => {
        if (current) setPreview({ url: '', error: 'เปิดไฟล์ไม่สำเร็จ กรุณาลองใหม่' });
      });
    }
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [activeKey, activeFile, activeId, fetchFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    // no accept filter: checkFiles explains what was refused
    onDrop: (files) => {
      const checked = checkFiles(files);
      setProblem(checked.problem);
      if (checked.good.length) onAdd(checked.good);
    }
  });

  let previewBody = <Typography color="textSecondary">ยังไม่มีไฟล์แนบ</Typography>;
  if (preview.error) previewBody = <Alert severity="error">{preview.error}</Alert>;
  else if (selected && !preview.url) previewBody = <CircularProgress />;
  else if (selected) {
    previewBody = (
      <>
        {selected.mimeType === 'application/pdf'
          // the browser's own viewer: no page thumbnails, page as wide as the frame
          ? <iframe className={classes.frame} src={`${preview.url}#navpanes=0&view=FitH`} title={selected.name} />
          : <img className={classes.image} src={preview.url} alt={selected.name} />}
        <Box mt={1}>
          <Button
            color="primary"
            size="small"
            startIcon={<OpenInNewOutlinedIcon />}
            href={preview.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดในแท็บใหม่
          </Button>
        </Box>
      </>
    );
  }

  return (
    <Box p={{ xs: 2, sm: 3 }}>
      <Grid container spacing={3}>
        <Grid item xs={12} md={5}>
          {editable && (
            <div
              {...getRootProps({
                className: clsx(classes.drop, isDragActive && classes.dragging)
              })}
            >
              <input {...getInputProps({ 'aria-label': 'เลือกไฟล์แนบ' })} />
              <CloudUploadOutlinedIcon color="primary" fontSize="large" />
              <Typography variant="h6" color="primary">เลือกไฟล์ หรือลากมาวางที่นี่</Typography>
              <Typography variant="body2" color="textSecondary">
                PDF, JPG หรือ PNG ไฟล์ละไม่เกิน 10 MB ต้องแนบอย่างน้อย 1 ไฟล์
              </Typography>
            </div>
          )}
          {problem && (
            <Box mb={2}>
              <Alert severity="warning" onClose={() => setProblem('')}>{problem}</Alert>
            </Box>
          )}
          {entries.map((entry) => (
            <div
              key={entry.key}
              className={clsx(classes.file, entry === selected && classes.selected)}
            >
              <ButtonBase
                className={classes.open}
                aria-pressed={entry === selected}
                onClick={() => setSelectedKey(entry.key)}
              >
                <AttachFileOutlinedIcon />
                <span className={classes.name}>
                  {entry.name}
                  <Typography component="span" display="block" variant="caption" color="textSecondary">
                    {`${bytesToSize(entry.size, 1)}${entry.file ? ' · ยังไม่บันทึก' : ''}`}
                    {entry.detail && <span className={classes.detail}>{entry.detail}</span>}
                  </Typography>
                </span>
              </ButtonBase>
              {editable && (
                <IconButton aria-label={`ลบไฟล์ ${entry.name}`} onClick={() => onRemove(entry)}>
                  <DeleteOutlinedIcon />
                </IconButton>
              )}
            </div>
          ))}
        </Grid>
        <Grid item xs={12} md={7}>
          <div className={classes.preview}>{previewBody}</div>
        </Grid>
      </Grid>
    </Box>
  );
}

AttachmentsPanel.propTypes = {
  entries: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    id: PropTypes.number,
    file: PropTypes.object,
    name: PropTypes.string.isRequired,
    mimeType: PropTypes.string.isRequired,
    size: PropTypes.number.isRequired,
    detail: PropTypes.string
  })).isRequired,
  editable: PropTypes.bool.isRequired,
  /** needed while editable */
  onAdd: PropTypes.func,
  onRemove: PropTypes.func,
  /** (id) -> Blob of a saved file */
  fetchFile: PropTypes.func
};

AttachmentsPanel.defaultProps = {
  onAdd: () => {}, onRemove: () => {}, fetchFile: fetchPaymentRequestFile
};

export default AttachmentsPanel;
