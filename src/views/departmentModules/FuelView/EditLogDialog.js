import React from 'react';
import PropTypes from 'prop-types';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography, makeStyles
} from '@material-ui/core';
import { changeText, dayAndTime, FIELD_LABELS } from './fuelRows';

const useStyles = makeStyles((theme) => ({
  edit: {
    padding: theme.spacing(1.5),
    borderRadius: 8,
    backgroundColor: '#F4F7F9',
    '& + &': { marginTop: theme.spacing(1.5) }
  },
  changes: {
    margin: theme.spacing(1, 0, 0),
    padding: 0,
    listStyle: 'none',
    '& li': { padding: theme.spacing(0.25, 0) },
    '& del': { color: '#94A3B8' }
  }
}));

/** Everything the driver changed after saving the fill, newest first. */
export default function EditLogDialog({ record, onClose }) {
  const classes = useStyles();
  if (!record) return null;
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="fuel-log-title">
      <DialogTitle id="fuel-log-title">{`คนขับแก้ไข ${record.edits.length} ครั้ง · ${record.plate || record.busNo || '-'}`}</DialogTitle>
      <DialogContent>
        {record.edits.slice().reverse().map((edit, index) => {
          const [day, time] = dayAndTime(edit.at);
          return (
            <div key={`${edit.at}-${record.edits.length - index}`} className={classes.edit}>
              <Typography variant="body2"><b>{`${day} ${time} น.`}</b></Typography>
              <Typography variant="caption" color="textSecondary">
                {[edit.driverName, edit.employeeCode].filter(Boolean).join(' ') || '-'}
              </Typography>
              <ul className={classes.changes}>
                {edit.changes.map((change) => (
                  <li key={change.field}>
                    {`${FIELD_LABELS[change.field]}: `}
                    <del>{changeText(change.field, change.from)}</del>
                    {' → '}
                    <b>{changeText(change.field, change.to)}</b>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>ปิด</Button></DialogActions>
    </Dialog>
  );
}

EditLogDialog.propTypes = { record: PropTypes.object, onClose: PropTypes.func.isRequired };
EditLogDialog.defaultProps = { record: null };
