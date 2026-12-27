import React from 'react';
import PropTypes from 'prop-types';
import { ButtonBase, makeStyles } from '@material-ui/core';
import { money } from 'src/views/paymentRequest/paymentRequestUtils';
import Change from './Change';
import useChartTip from './useChartTip';
import {
  MONTHS, SHORT_MONTHS, axisLabel, axisStep, beYear, changeOf
} from './paymentDashboardUtils';

const NOW = '#2B799B';
const BEFORE = '#A9BCC8';
const PLOT_HEIGHT = 280;

const useStyles = makeStyles((theme) => ({
  legend: {
    display: 'flex', flexWrap: 'wrap', fontSize: 13, color: theme.palette.text.secondary
  },
  key: { display: 'flex', alignItems: 'center', marginRight: theme.spacing(2) },
  swatch: {
    width: 12, height: 12, borderRadius: 3, marginRight: theme.spacing(0.75)
  },
  tip: {
    position: 'absolute',
    zIndex: 1,
    padding: theme.spacing(1, 1.5),
    border: '1px solid #D9E4EB',
    borderRadius: 8,
    boxShadow: theme.shadows[4],
    backgroundColor: theme.palette.background.paper,
    fontSize: 13,
    whiteSpace: 'nowrap',
    pointerEvents: 'none'
  },
  tipRow: { display: 'flex', alignItems: 'center', marginTop: theme.spacing(0.5) },
  tipAmount: { marginLeft: 'auto', paddingLeft: theme.spacing(2), fontWeight: 700 },
  plot: {
    position: 'relative', height: PLOT_HEIGHT, marginLeft: 44, marginTop: theme.spacing(3)
  },
  tick: {
    position: 'absolute', left: 0, right: 0, borderTop: '1px solid #E8EEF2'
  },
  tickLabel: {
    position: 'absolute',
    right: '100%',
    top: -9,
    marginRight: theme.spacing(1),
    fontSize: 12,
    lineHeight: '18px',
    color: theme.palette.text.secondary
  },
  months: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(12, minmax(0, 1fr))'
  },
  month: {
    height: PLOT_HEIGHT,
    alignItems: 'flex-end',
    justifyContent: 'center',
    borderRadius: '6px 6px 0 0',
    '&:focus-visible': { outline: `2px solid ${NOW}` }
  },
  active: { backgroundColor: 'rgba(43, 121, 155, 0.08)' },
  column: {
    width: '34%', maxWidth: 20, margin: '0 1px', borderRadius: '4px 4px 0 0'
  },
  names: {
    display: 'grid',
    gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
    marginLeft: 44,
    marginTop: theme.spacing(0.5),
    fontSize: 12,
    textAlign: 'center',
    color: theme.palette.text.secondary,
    // phones: every other name, December included
    [theme.breakpoints.down('xs')]: { '& span:nth-child(odd)': { visibility: 'hidden' } }
  },
  name: { whiteSpace: 'nowrap' },
  types: { position: 'relative', marginTop: theme.spacing(1) },
  type: {
    display: 'block',
    padding: theme.spacing(0.875, 0),
    borderRadius: 4,
    cursor: 'default',
    '&:focus-visible': { outline: `2px solid ${NOW}` }
  },
  typeHead: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', fontSize: 14, marginBottom: 4
  },
  small: { fontSize: 13, color: theme.palette.text.secondary },
  bar: { borderRadius: '0 4px 4px 0' }
}));

export function Legend({ now, before }) {
  const classes = useStyles();
  return (
    <div className={classes.legend}>
      <span className={classes.key}>
        <span className={classes.swatch} style={{ backgroundColor: NOW }} />
        {now}
      </span>
      <span className={classes.key}>
        <span className={classes.swatch} style={{ backgroundColor: BEFORE }} />
        {before}
      </span>
    </div>
  );
}
Legend.propTypes = { now: PropTypes.string.isRequired, before: PropTypes.string.isRequired };

/** The amounts of the pointed mark, next to the mouse and never outside the chart's sides. */
function ChartTip({
  tip, title, labels, now, before
}) {
  const classes = useStyles();
  const share = tip.width ? Math.min(Math.max(tip.x / tip.width, 0), 1) * 100 : 0;
  const vertical = tip.y > 110 ? 'calc(-100% - 12px)' : '20px';
  return (
    <div
      className={classes.tip}
      style={{ left: tip.x, top: tip.y, transform: `translate(-${share}%, ${vertical})` }}
    >
      <strong>{title}</strong>
      {[[labels.now, now, NOW], [labels.before, before, BEFORE]].map(([label, amount, color]) => (
        <div className={classes.tipRow} key={label}>
          <span className={classes.swatch} style={{ backgroundColor: color }} />
          {label}
          <span className={classes.tipAmount}>{`${money(amount)} บาท`}</span>
        </div>
      ))}
      <div className={classes.tipRow}><Change text={changeOf(now, before)} /></div>
    </div>
  );
}
const labelsShape = PropTypes.shape({
  now: PropTypes.string.isRequired, before: PropTypes.string.isRequired
});
ChartTip.propTypes = {
  tip: PropTypes.object.isRequired,
  title: PropTypes.string.isRequired,
  labels: labelsShape.isRequired,
  now: PropTypes.number.isRequired,
  before: PropTypes.number.isRequired
};

/** Twelve pairs of columns; pointing at, focusing or tapping a month shows its amounts. */
export function MonthChart({ year, month, byMonth }) {
  const classes = useStyles();
  const { tip, mark, box } = useChartTip();
  const shown = tip ? tip.index : month - 1;
  const labels = { now: `ปี ${beYear(year)}`, before: `ปี ${beYear(year - 1)}` };
  const step = axisStep(Math.max(...byMonth.map(({ now, before }) => Math.max(now, before))));
  const columnStyle = (amount, backgroundColor) => ({
    height: `${(amount / (step * 4)) * 100}%`, backgroundColor
  });
  const describe = (index) => {
    const { now, before } = byMonth[index];
    return `${MONTHS[index]}: ${labels.now} ${money(now)} บาท, ${labels.before} ${money(before)} บาท, ${changeOf(now, before)}`;
  };

  return (
    <>
      <div className={classes.plot} {...box}>
        {[0, 1, 2, 3, 4].map((line) => (
          <div className={classes.tick} style={{ bottom: `${line * 25}%` }} key={line}>
            <span className={classes.tickLabel}>{axisLabel(step * line)}</span>
          </div>
        ))}
        <div className={classes.months}>
          {byMonth.map(({ now, before }, index) => (
            <ButtonBase
              key={MONTHS[index]}
              className={`${classes.month} ${index === shown ? classes.active : ''}`}
              aria-label={describe(index)}
              {...mark(index)}
            >
              <span className={classes.column} style={columnStyle(before, BEFORE)} />
              <span className={classes.column} style={columnStyle(now, NOW)} />
            </ButtonBase>
          ))}
        </div>
        {tip && <ChartTip tip={tip} title={MONTHS[shown]} labels={labels} {...byMonth[shown]} />}
      </div>
      <div className={classes.names} aria-hidden="true">
        {SHORT_MONTHS.map((name) => <span className={classes.name} key={name}>{name}</span>)}
      </div>
    </>
  );
}
MonthChart.propTypes = {
  year: PropTypes.number.isRequired,
  month: PropTypes.number.isRequired,
  byMonth: PropTypes.arrayOf(PropTypes.shape({
    now: PropTypes.number.isRequired, before: PropTypes.number.isRequired
  })).isRequired
};

export function TypeBars({ types, labels }) {
  const classes = useStyles();
  const { tip, mark, box } = useChartTip();
  const highest = Math.max(...types.map(({ now, before }) => Math.max(now, before)), 1);
  const pointed = tip && types[tip.index];
  return (
    <div className={classes.types} {...box}>
      {types.map(({
        id, label, now, before, change
      }, index) => (
        <ButtonBase
          component="div"
          disableRipple
          className={classes.type}
          key={id}
          aria-label={`${label}: ${labels.now} ${money(now)} บาท, ${labels.before} ${money(before)} บาท, ${change}`}
          {...mark(index)}
        >
          <div className={classes.typeHead}>
            <span>{label}</span>
            <span>
              <strong>{money(now)}</strong>
              {' '}
              <span className={classes.small}><Change text={change} /></span>
            </span>
          </div>
          <div className={classes.bar} style={{ height: 10, width: `${(now / highest) * 100}%`, backgroundColor: NOW }} />
          <div
            className={classes.bar}
            style={{
              height: 5, marginTop: 2, width: `${(before / highest) * 100}%`, backgroundColor: BEFORE
            }}
          />
        </ButtonBase>
      ))}
      {pointed && (
        <ChartTip
          tip={tip}
          title={pointed.label}
          labels={labels}
          now={pointed.now}
          before={pointed.before}
        />
      )}
    </div>
  );
}
TypeBars.propTypes = { types: PropTypes.array.isRequired, labels: labelsShape.isRequired };
