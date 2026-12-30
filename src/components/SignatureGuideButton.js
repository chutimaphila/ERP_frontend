import React, { useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, Tab, Tabs, Typography, makeStyles
} from '@material-ui/core';
import PlayCircleFilledIcon from '@material-ui/icons/PlayCircleFilled';
import { Alert } from '@material-ui/lab';

// The live server remembers old files: a new recording needs a new file name (and the
// same name in the allowlist of scripts/deploy.security.psm1).
const VIDEO_FOLDER = `${process.env.PUBLIC_URL || ''}/static/videos`;

const GUIDES = [
  {
    label: 'เซ็นด้วยมือ',
    video: `${VIDEO_FOLDER}/signature-guide-draw-v1.mp4`,
    steps: [
      'กด “เซ็นด้วยมือ” แล้วใช้เมาส์หรือนิ้วเซ็นในกรอบ',
      'กด “ใช้ลายเซ็นนี้” แล้วตรวจชื่อใต้ลายเซ็น',
      'บันทึกลายเซ็นไว้ เพื่อไม่ต้องเซ็นใหม่ในครั้งถัดไป',
      'ครั้งต่อไปกด “ใช้ลายเซ็นที่บันทึกไว้” ได้เลย'
    ]
  },
  {
    label: 'อัปโหลดรูปลายเซ็น',
    video: `${VIDEO_FOLDER}/signature-guide-image-v1.mp4`,
    note: 'หมายเหตุ: ถ้าเปิดใช้งานผ่านโทรศัพท์ จะสามารถถ่ายรูปจากกล้องได้เลย',
    steps: [
      'เซ็นบนกระดาษขาว แล้วถ่ายรูปหรือสแกนเก็บไว้ (PNG หรือ JPEG)',
      'กด “อัปโหลดรูปลายเซ็น” แล้วเลือกรูป',
      'ลากจุดให้พอดีกับลายเซ็น กด “ถัดไป” เลือกพื้นหลัง “โปร่งใส” แล้วกด “ตรวจสอบลายเซ็น”',
      'กด “ใช้ภาพนี้” แล้วบันทึกลายเซ็นไว้ใช้ครั้งถัดไป'
    ]
  }
];

const useStyles = makeStyles((theme) => ({
  // yellow, so it stands out from the teal buttons that do the work
  button: {
    color: '#8A5A00',
    backgroundColor: '#FFF4CC',
    border: '1px solid #E6B93D',
    fontWeight: 700,
    '&:hover': { backgroundColor: '#FFE999' }
  },
  video: {
    display: 'block',
    width: '100%',
    maxHeight: '55vh',
    margin: theme.spacing(2, 0),
    backgroundColor: '#fff',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius
  },
  message: { margin: theme.spacing(2, 0) },
  steps: { margin: 0, paddingLeft: theme.spacing(3) }
}));

/** "วิธีใส่ลายเซ็น": two short silent videos with their steps, beside every signature box. */
export default function SignatureGuideButton() {
  const classes = useStyles();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [failed, setFailed] = useState(false);
  const guide = GUIDES[tab];

  const show = (index) => {
    setFailed(false);
    setTab(index);
    setOpen(true);
  };

  return (
    <>
      <Button
        className={classes.button}
        variant="contained"
        startIcon={<PlayCircleFilledIcon />}
        onClick={() => show(0)}
      >
        วิธีใส่ลายเซ็น
      </Button>
      {/* above the document windows, which sit over the normal dialogs */}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="md"
        style={{ zIndex: 1500 }}
        aria-labelledby="signature-guide-title"
      >
        <DialogTitle id="signature-guide-title">วิธีใส่ลายเซ็น</DialogTitle>
        <DialogContent>
          <Tabs
            value={tab}
            onChange={(event, index) => show(index)}
            indicatorColor="primary"
            textColor="primary"
            variant="fullWidth"
            aria-label="วิธีใส่ลายเซ็น"
          >
            {GUIDES.map(({ label }, index) => (
              <Tab
                key={label}
                id={`signature-guide-tab-${index}`}
                aria-controls="signature-guide-panel"
                label={label}
              />
            ))}
          </Tabs>
          <div role="tabpanel" id="signature-guide-panel" aria-labelledby={`signature-guide-tab-${tab}`}>
            {guide.note && <Alert className={classes.message} severity="warning">{guide.note}</Alert>}
            {failed ? (
              <Alert className={classes.message} severity="info">เปิดวิดีโอไม่ได้ ทำตามขั้นตอนด้านล่างได้เลย</Alert>
            ) : (
              // the video has no sound; its text is in the picture and in the steps below
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                key={guide.video}
                className={classes.video}
                src={guide.video}
                aria-label={`วิดีโอวิธี${guide.label}`}
                autoPlay
                controls
                muted
                playsInline
                onError={() => setFailed(true)}
              />
            )}
            <Typography component="ol" variant="body2" className={classes.steps}>
              {guide.steps.map((step) => <li key={step}>{step}</li>)}
            </Typography>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>ปิด</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
