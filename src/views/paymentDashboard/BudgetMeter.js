import React from 'react';
import PropTypes from 'prop-types';
import { Typography, makeStyles } from '@material-ui/core';
import { money } from 'src/views/paymentRequest/paymentRequestUtils';

const STATES = {
  ok: { fill: '#2B799B' },
  near: { fill: '#C77700', text: '#8A5200', label: 'ใกล้เต็มงบ' },
  over: { fill: '#B3261E', text: '#B3261E', label: 'เกินงบ' }
};

const useStyles = makeStyles((theme) => ({
  track: {
    height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#DCE8EE'
  },
  fill: { height: '100%' },
  line: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: theme.spacing(0.5), fontSize: 13
  }
}));

/** How much of a budget is used; the state is always written out, never colour alone. */
function BudgetMeter({ use }) {
  const classes = useStyles();
  if (!use) return <Typography variant="body2" color="textSecondary">ยังไม่ได้ตั้งงบ</Typography>;
  const { fill, text, label } = STATES[use.state];
  const percent = Number.isFinite(use.percent) ? `${Math.round(use.percent)}%` : '';
  const left = use.left < 0 ? `เกิน ${money(-use.left)}` : `เหลือ ${money(use.left)}`;
  return (
    <div>
      <div className={classes.track}>
        <div className={classes.fill} style={{ width: `${Math.min(use.percent, 100)}%`, backgroundColor: fill }} />
      </div>
      <div className={classes.line}>
        <span style={{ color: text, fontWeight: 600 }}>{[percent, label].filter(Boolean).join(' ')}</span>
        <span>{`${left} จากงบ ${money(use.budget)}`}</span>
      </div>
    </div>
  );
}

BudgetMeter.propTypes = { use: PropTypes.object };
BudgetMeter.defaultProps = { use: null };

export default BudgetMeter;
