import React from 'react';
import PropTypes from 'prop-types';
import {
  Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, makeStyles
} from '@material-ui/core';
import { money } from 'src/views/paymentRequest/paymentRequestUtils';
import BudgetMeter from './BudgetMeter';
import Change from './Change';

const useStyles = makeStyles((theme) => ({
  table: {
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 },
    '& td': { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
  },
  now: { fontWeight: 700 },
  name: {},
  meter: { width: '30%' },
  // phones and tablets: a card per department, nothing to scroll sideways
  [theme.breakpoints.down('sm')]: {
    table: {
      display: 'block',
      '& thead': { display: 'none' },
      '& tbody': { display: 'block' },
      '& tr': {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
        padding: theme.spacing(1),
        borderTop: '1px solid #D9E4EB'
      },
      '& td': {
        display: 'block', padding: theme.spacing(0.5, 1), borderBottom: 0, textAlign: 'left'
      },
      '& td[data-label]::before': {
        content: 'attr(data-label)', display: 'block', color: theme.palette.text.secondary, fontSize: 12, fontWeight: 400
      }
    },
    name: { gridColumn: '1 / -1' },
    meter: { gridColumn: '1 / -1', width: 'auto' }
  }
}));

/** "แต่ละแผนกเบิกไปเท่าไหร่": every department, whichever one the page is filtered to. */
function DepartmentTable({
  rows, all, labels, budgetLabel, selected, onSelect
}) {
  const classes = useStyles();
  return (
    <TableContainer>
      <Table className={classes.table}>
        <TableHead>
          <TableRow>
            <TableCell>แผนก</TableCell>
            <TableCell align="right">{labels.now}</TableCell>
            <TableCell align="right">{labels.before}</TableCell>
            <TableCell align="right">เปลี่ยนแปลง</TableCell>
            <TableCell>{budgetLabel}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.name} selected={row.name === selected}>
              <TableCell className={classes.name}>
                <Button
                  color="primary"
                  aria-pressed={row.name === selected}
                  onClick={() => onSelect(row.name === selected ? '' : row.name)}
                >
                  {row.name}
                </Button>
              </TableCell>
              <TableCell align="right" className={classes.now} data-label={labels.now}>{money(row.now)}</TableCell>
              <TableCell align="right" data-label={labels.before}>{money(row.before)}</TableCell>
              <TableCell align="right" data-label="เปลี่ยนแปลง"><Change text={row.change} /></TableCell>
              <TableCell className={classes.meter} data-label={budgetLabel}>
                <BudgetMeter use={row.use} />
              </TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell className={`${classes.name} ${classes.now}`}>รวมทุกแผนก</TableCell>
            <TableCell align="right" className={classes.now} data-label={labels.now}>{money(all.now)}</TableCell>
            <TableCell align="right" data-label={labels.before}>{money(all.before)}</TableCell>
            <TableCell align="right" data-label="เปลี่ยนแปลง"><Change text={all.change} /></TableCell>
            <TableCell className={classes.meter} />
          </TableRow>
        </TableBody>
      </Table>
    </TableContainer>
  );
}

const labelsShape = PropTypes.shape({
  now: PropTypes.string.isRequired, before: PropTypes.string.isRequired
});
DepartmentTable.propTypes = {
  rows: PropTypes.array.isRequired,
  all: PropTypes.object.isRequired,
  labels: labelsShape.isRequired,
  budgetLabel: PropTypes.string.isRequired,
  selected: PropTypes.string.isRequired,
  onSelect: PropTypes.func.isRequired
};

export default DepartmentTable;
