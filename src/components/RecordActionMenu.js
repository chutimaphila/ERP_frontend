import React, { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  ListItemIcon, ListItemText, Menu, MenuItem, Tooltip
} from '@material-ui/core';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import VisibilityOutlinedIcon from '@material-ui/icons/VisibilityOutlined';
import DeleteOutlineOutlinedIcon from '@material-ui/icons/DeleteOutlineOutlined';

// Row-click menu shared by the Master Data tables: view, edit, delete.

/** Hover hint for a clickable row, listing only the actions the user may take. */
export function recordActionHint({ canEdit, canDelete }) {
  return `คลิกเพื่อดู${canEdit ? '/แก้ไข' : ''}${canDelete ? '/ลบ' : ''}`;
}

/**
 * True when the event landed on a control inside the row (checkbox, document button, link).
 * Disabled buttons get no pointer events, so their wrapper carries data-row-control.
 */
export function isInteractiveClick(event) {
  return Boolean(event.target.closest && event.target.closest('button, a, input, label, [role="button"], [data-row-control]'));
}

/** Tooltip text at a readable size (the MUI default is 10px). */
export function TooltipText({ children }) {
  return <span style={{ fontSize: 15, lineHeight: 1.5 }}>{children}</span>;
}

TooltipText.propTypes = { children: PropTypes.node.isRequired };

/**
 * Tooltip that follows the mouse pointer, for hints on whole table rows.
 * MUI v4 has no followCursor, so the popper is anchored to a virtual point at the cursor.
 */
export function CursorTooltip({ title, children }) {
  const point = useRef({ x: 0, y: 0 });
  const popperRef = useRef(null);
  const anchor = useRef({
    clientWidth: 0,
    clientHeight: 0,
    getBoundingClientRect: () => {
      const { x, y } = point.current;
      return {
        top: y, bottom: y, left: x, right: x, width: 0, height: 0
      };
    }
  });
  const [open, setOpen] = useState(false);
  // Hidden over row controls (QR, RFID, documents) so their own tooltip is not stacked on it.
  const [overControl, setOverControl] = useState(false);
  const follow = (event) => {
    point.current = { x: event.clientX, y: event.clientY };
    setOverControl(isInteractiveClick(event));
    if (popperRef.current) popperRef.current.scheduleUpdate();
    if (children.props.onMouseMove) children.props.onMouseMove(event);
  };
  return (
    <Tooltip
      title={<TooltipText>{title}</TooltipText>}
      placement="bottom-start"
      enterDelay={300}
      open={open && !overControl}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      PopperProps={{
        anchorEl: anchor.current,
        popperRef,
        // Sit just below-right of the pointer so the cursor does not cover the text.
        modifiers: { offset: { offset: '14,18' } }
      }}
    >
      {React.cloneElement(children, { onMouseMove: follow })}
    </Tooltip>
  );
}

CursorTooltip.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.element.isRequired
};

/** Menu position from a row click: { top, left } in viewport pixels. */
export function menuPosition(event) {
  return { top: event.clientY, left: event.clientX };
}

export default function RecordActionMenu({
  position, onClose, onView, onDocuments, onEdit, onDelete, viewLabel, editLabel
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
        <ListItemText primary={viewLabel} />
      </MenuItem>
      {onDocuments && (
        <MenuItem onClick={choose(onDocuments)}>
          <ListItemIcon><DescriptionOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="เอกสาร" />
        </MenuItem>
      )}
      {onEdit && (
        <MenuItem onClick={choose(onEdit)}>
          <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary={editLabel} />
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
  onDocuments: PropTypes.func,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func,
  viewLabel: PropTypes.string,
  editLabel: PropTypes.string
};

RecordActionMenu.defaultProps = { viewLabel: 'ดูรายละเอียด', editLabel: 'แก้ไข' };
