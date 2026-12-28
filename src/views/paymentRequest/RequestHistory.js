import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Card, Typography, makeStyles
} from '@material-ui/core';
import { ACTIONS, changeText, dateTimeText } from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(2), padding: theme.spacing(2, 3) },
  entry: {
    display: 'flex',
    padding: theme.spacing(1.5, 0),
    borderTop: '1px solid #D9E4EB',
    [theme.breakpoints.down('xs')]: { display: 'block' }
  },
  time: { flex: '0 0 150px', color: theme.palette.text.secondary },
  text: { overflowWrap: 'anywhere' },
  changes: { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5), fontSize: 13 }
}));

/** "ประวัติ": who did what to the request, oldest first. */
function RequestHistory({ log }) {
  const classes = useStyles();
  if (log.length === 0) return null;

  return (
    <Card className={classes.card} component="section">
      <Typography variant="h5" component="h2" gutterBottom>ประวัติ</Typography>
      {log.map((entry, index) => (
        // the log only grows, so the position is stable
        // eslint-disable-next-line react/no-array-index-key
        <div className={classes.entry} key={index}>
          <Typography variant="body2" className={classes.time}>{dateTimeText(entry.createdAt)}</Typography>
          <Box flex="1 1 0" minWidth={0}>
            <Typography variant="body2" className={classes.text}>
              <strong>{ACTIONS[entry.action]}</strong>
              {` โดย ${entry.actorName}`}
            </Typography>
            {entry.note && <Typography variant="body2" className={classes.text}>{`หมายเหตุ: ${entry.note}`}</Typography>}
            {entry.changes.length > 0 && (
              <ul className={classes.changes}>
                {entry.changes.map((change) => {
                  const text = changeText(change);
                  return <li className={classes.text} key={text}>{text}</li>;
                })}
              </ul>
            )}
          </Box>
        </div>
      ))}
    </Card>
  );
}

RequestHistory.propTypes = { log: PropTypes.array.isRequired };

export default RequestHistory;
