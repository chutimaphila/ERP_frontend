import React from 'react';
import PropTypes from 'prop-types';
import {
  ListItemIcon, ListItemText, Menu, MenuItem
} from '@material-ui/core';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import VisibilityOutlinedIcon from '@material-ui/icons/VisibilityOutlined';
import DeleteOutlineOutlinedIcon from '@material-ui/icons/DeleteOutlineOutlined';

// Row-click menu shared by the Master Data tables: view, edit, delete.

/** Hover hint for a clickable row, listing only the actions the user may take. */
export function recordActionHint({ canEdit, canDelete }) {
  return `คลิกเพื่อ ${['ดู', canEdit && 'แก้', canDelete && 'ลบ'].filter(Boolean).join('/')}`;
}

/** True when the click landed on a control inside the row (checkbox, document button, link). */
export function isInteractiveClick(event) {
  return Boolean(event.target.closest && event.target.closest('button, a, input, label, [role="button"]'));
}

/** Menu position from a row click: { top, left } in viewport pixels. */
export function menuPosition(event) {
  return { top: event.clientY, left: event.clientX };
}

export default function RecordActionMenu({
  position, onClose, onView, onEdit, onDelete
}) {
  const choose = (action) => () => {
    onClose();
    action();
  };
  return (
    <Menu
      open={Boolean(position)}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={position || undefined}
      keepMounted={false}
    >
      <MenuItem onClick={choose(onView)}>
        <ListItemIcon><VisibilityOutlinedIcon fontSize="small" /></ListItemIcon>
        <ListItemText primary="ดูรายละเอียด" />
      </MenuItem>
      {onEdit && (
        <MenuItem onClick={choose(onEdit)}>
          <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="แก้ไข" />
        </MenuItem>
      )}
      {onDelete && (
        <MenuItem onClick={choose(onDelete)}>
          <ListItemIcon><DeleteOutlineOutlinedIcon fontSize="small" color="error" /></ListItemIcon>
          <ListItemText primary="ลบ" primaryTypographyProps={{ color: 'error' }} />
        </MenuItem>
      )}
    </Menu>
  );
}

RecordActionMenu.propTypes = {
  position: PropTypes.shape({ top: PropTypes.number, left: PropTypes.number }),
  onClose: PropTypes.func.isRequired,
  onView: PropTypes.func.isRequired,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func
};
