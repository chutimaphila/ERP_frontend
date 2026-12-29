import React, { useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Hidden,
  IconButton,
  MenuItem,
  Select,
  Tooltip,
  Typography,
  makeStyles
} from '@material-ui/core';
import VisibilityOutlinedIcon from '@material-ui/icons/VisibilityOutlined';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { listMenuPreviews } from 'src/services/paymentRequestService';

const useStyles = makeStyles((theme) => ({
  field: {
    marginTop: theme.spacing(2)
  },
  fieldLabel: {
    display: 'block',
    marginBottom: theme.spacing(0.75),
    color: theme.palette.text.secondary
  }
}));

function RolePreviewControl() {
  const classes = useStyles();
  const {
    canPreview,
    isPreviewActive,
    previewProfile,
    applyPreview,
    exitPreview
  } = useNavigationPreview();
  const [isOpen, setOpen] = useState(false);
  const isMountedRef = useIsMountedRef();
  const lastLoad = useRef(0);
  // the departments and positions people really hold, null = not loaded
  const [previews, setPreviews] = useState(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(null);

  if (!canPreview) return null;

  const load = async () => {
    lastLoad.current += 1;
    const thisLoad = lastLoad.current;
    const isCurrent = () => isMountedRef.current && lastLoad.current === thisLoad;
    setPreviews(null);
    setSelected(null);
    setFailed(false);
    try {
      const rows = await listMenuPreviews();
      if (!isCurrent()) return;
      setPreviews(rows);
      setSelected((previewProfile && rows.find(({ role, position }) => (
        role === previewProfile.role && position === previewProfile.posit
      ))) || rows[0] || null);
    } catch (error) {
      if (isCurrent()) setFailed(true);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    load();
  };

  const handleApply = () => {
    if (applyPreview(selected.role, selected.position, selected.permissions)) setOpen(false);
  };

  const roles = Array.from(new Set((previews || []).map(({ role }) => role)));
  const ofRole = (role) => previews.filter((row) => row.role === role);

  const handleExit = () => {
    exitPreview();
    setOpen(false);
  };

  return (
    <>
      <Tooltip title="Preview role navigation">
        <span>
          <Hidden smDown>
            <Button
              aria-label="Role Preview"
              color="primary"
              onClick={handleOpen}
              size="small"
              startIcon={<VisibilityOutlinedIcon />}
            >
              Role Preview
            </Button>
          </Hidden>
          <Hidden mdUp>
            <IconButton aria-label="Role Preview" color="primary" onClick={handleOpen} size="small">
              <VisibilityOutlinedIcon fontSize="small" />
            </IconButton>
          </Hidden>
        </span>
      </Tooltip>
      <Dialog
        aria-labelledby="role-preview-title"
        fullWidth
        maxWidth="xs"
        onClose={() => setOpen(false)}
        open={isOpen}
      >
        <DialogTitle id="role-preview-title">Role Preview</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="textSecondary">
            จำลองเมนูตามสิทธิ์จริงบน Production ไม่เปลี่ยนบัญชีหรือสิทธิ์จริง
          </Typography>
          {!previews && !failed && <Typography variant="body2">กำลังโหลด...</Typography>}
          {failed && (
            <Typography variant="body2" color="error">
              โหลดแผนกและตำแหน่งไม่สำเร็จ
              {' '}
              <Button size="small" onClick={load}>ลองอีกครั้ง</Button>
            </Typography>
          )}
          {selected && (
            <>
              <FormControl className={classes.field} fullWidth variant="outlined" size="small">
                <Typography component="label" className={classes.fieldLabel} id="role-preview-role-label">
                  Role
                </Typography>
                <Select
                  aria-labelledby="role-preview-role-label"
                  labelId="role-preview-role-label"
                  onChange={(event) => setSelected(ofRole(event.target.value)[0])}
                  value={selected.role}
                >
                  {roles.map((role) => (
                    <MenuItem key={role} value={role}>{role}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl className={classes.field} fullWidth variant="outlined" size="small">
                <Typography component="label" className={classes.fieldLabel} id="role-preview-position-label">
                  Position
                </Typography>
                <Select
                  aria-labelledby="role-preview-position-label"
                  labelId="role-preview-position-label"
                  onChange={(event) => setSelected(
                    ofRole(selected.role).find(({ position }) => position === event.target.value)
                  )}
                  value={selected.position}
                >
                  {ofRole(selected.role).map(({ position }) => (
                    <MenuItem key={position} value={position}>{position}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </>
          )}
        </DialogContent>
        <DialogActions>
          {isPreviewActive && (
            <Button onClick={handleExit} color="secondary">Exit Preview</Button>
          )}
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleApply} color="primary" variant="contained" disabled={!selected}>
            Apply Preview
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default RolePreviewControl;
