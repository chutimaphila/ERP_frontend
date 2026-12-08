import React, { useState } from 'react';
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
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import {
  PREVIEW_POSITIONS,
  useNavigationPreview
} from 'src/context/NavigationPreviewContext';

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
  const [selectedRole, setSelectedRole] = useState('Account');
  const [selectedPosition, setSelectedPosition] = useState('Staff');

  if (!canPreview) return null;

  const handleOpen = () => {
    setSelectedRole(previewProfile ? previewProfile.role : 'Account');
    setSelectedPosition(previewProfile ? previewProfile.posit : 'Staff');
    setOpen(true);
  };

  const handleApply = () => {
    if (applyPreview(selectedRole, selectedPosition)) setOpen(false);
  };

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
            จำลองการแสดงเมนูเท่านั้น ไม่เปลี่ยนบัญชีหรือสิทธิ์จริง
          </Typography>
          <FormControl className={classes.field} fullWidth variant="outlined" size="small">
            <Typography component="label" className={classes.fieldLabel} id="role-preview-role-label">
              Role
            </Typography>
            <Select
              aria-labelledby="role-preview-role-label"
              labelId="role-preview-role-label"
              onChange={(event) => setSelectedRole(event.target.value)}
              value={selectedRole}
            >
              {KNOWN_OFFICE_ROLES.map((role) => (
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
              onChange={(event) => setSelectedPosition(event.target.value)}
              value={selectedPosition}
            >
              {PREVIEW_POSITIONS.map((position) => (
                <MenuItem key={position} value={position}>{position}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          {isPreviewActive && (
            <Button onClick={handleExit} color="secondary">Exit Preview</Button>
          )}
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleApply} color="primary" variant="contained">
            Apply Preview
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default RolePreviewControl;
