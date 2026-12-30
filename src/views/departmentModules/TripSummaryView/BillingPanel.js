import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
  makeStyles
} from '@material-ui/core';
import {
  billingSummary, driverName, filterDrivers, otherFactoriesNote, stateText
} from './billing';

const useStyles = makeStyles((theme) => ({
  root: { marginTop: theme.spacing(2), padding: theme.spacing(2) },
  top: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1)
  },
  progress: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
    fontWeight: 600
  },
  track: {
    width: 220,
    height: 12,
    marginLeft: theme.spacing(2),
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    [theme.breakpoints.down('xs')]: { width: 90 }
  },
  bar: { height: '100%', backgroundColor: '#22c55e' },
  buttons: { '& > *': { margin: theme.spacing(0, 0, 1, 1) } },
  chip: { borderRadius: 18 },
  table: {
    '& th, & td': {
      border: '1px solid #D9E4EB', padding: theme.spacing(1), textAlign: 'center', fontSize: 14
    },
    '& th': {
      backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600, whiteSpace: 'nowrap'
    },
    '& td:first-child, & th:first-child': { textAlign: 'left' }
  },
  total: { '& td': { backgroundColor: '#F4F7F9', fontWeight: 600 } },
  small: { display: 'block', color: theme.palette.text.secondary, fontSize: 12 },
  bold: { fontWeight: 600 },
  bad: { color: '#b91c1c', fontWeight: 600 },
  zero: { color: '#B0BEC5' },
  // the driver's finger signature on the cycle (2026-12-30)
  sign: {
    display: 'block', maxWidth: 120, maxHeight: 36, objectFit: 'contain'
  },
  tag: {
    display: 'inline-block', padding: '3px 12px', borderRadius: 14, fontWeight: 600, whiteSpace: 'nowrap'
  },
  empty: { padding: theme.spacing(4), textAlign: 'center', color: theme.palette.text.secondary }
}));

/**
 * "ยืนยันรอบบิล" (2026-12-24): every driver of the factory's cycle, who confirmed it and what is
 * missing.
 */
export default function BillingPanel({
  billing, canConfirm, onOpen, onExport, exporting
}) {
  const classes = useStyles();
  const [filter, setFilter] = useState('all');
  const summary = billingSummary(billing);
  const drivers = filterDrivers(billing, filter);
  const chips = [
    ['all', `ทั้งหมด ${billing.drivers.length}`],
    ['follow', `ต้องตาม ${summary.follow}`],
    ['confirmed', `ยืนยันแล้ว ${summary.confirmed}`]
  ];
  return (
    <Card className={classes.root}>
      <div className={classes.top}>
        <div className={classes.progress}>
          {summary.asked ? (
            <>
              {`คนขับยืนยันแล้ว ${summary.confirmed} / ${summary.people} คน`}
              <div className={classes.track}>
                <div className={classes.bar} style={{ width: `${(summary.confirmed / Math.max(1, summary.people)) * 100}%` }} />
              </div>
            </>
          ) : `คนขับ ${summary.people} คน`}
        </div>
        <div className={classes.buttons}>
          {chips.map(([value, label]) => (
            <Button
              key={value}
              size="small"
              color="primary"
              className={classes.chip}
              variant={filter === value ? 'contained' : 'outlined'}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
          <Button variant="outlined" size="small" onClick={onExport} disabled={exporting || billing.drivers.length === 0}>
            {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
          </Button>
        </div>
      </div>
      {drivers.length === 0 ? (
        <div className={classes.empty}>
          {billing.drivers.length === 0 ? 'ไม่มีรอบวิ่งในรอบบิลนี้' : 'ไม่มีคนขับในกลุ่มนี้'}
        </div>
      ) : (
        <TableContainer>
          <Table size="small" className={classes.table}>
            <TableHead>
              <TableRow>
                {['คนขับ', 'รถ', 'เที่ยวที่ได้รับ', 'สแกนยืนยันเที่ยววิ่งแล้ว', 'ยังไม่ยืนยันเที่ยว', 'คนขับกดยืนยันรอบบิล', 'ลายเซ็น', ''].map((head) => (
                  <TableCell key={head}>{head}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {drivers.map((driver) => {
                const state = stateText(driver, billing.cycle);
                const other = otherFactoriesNote(driver);
                return (
                  <TableRow key={driver.employeeCode || driver.busNos.join()}>
                    <TableCell>
                      <span className={classes.bold}>{driverName(driver)}</span>
                      {driver.name && driver.employeeCode && (
                        <span className={classes.small}>{driver.employeeCode}</span>
                      )}
                    </TableCell>
                    <TableCell>{driver.busNos.join(', ') || '-'}</TableCell>
                    <TableCell>{driver.received}</TableCell>
                    <TableCell className={classes.bold}>{driver.counted}</TableCell>
                    <TableCell className={driver.unconfirmed ? classes.bad : classes.zero}>
                      {driver.unconfirmed || '-'}
                    </TableCell>
                    <TableCell>
                      <span
                        className={classes.tag}
                        style={{ color: state.color, background: state.background }}
                      >
                        {state.label}
                      </span>
                      {state.note && <span className={classes.small}>{state.note}</span>}
                      {other && <span className={classes.small}>{other}</span>}
                    </TableCell>
                    <TableCell>
                      {driver.confirmed && driver.confirmed.signature ? (
                        <a href={driver.confirmed.signature.url} target="_blank" rel="noopener noreferrer">
                          <img className={classes.sign} src={driver.confirmed.signature.url} alt={`ลายเซ็น ${driverName(driver)}`} />
                        </a>
                      ) : <span className={classes.zero}>-</span>}
                    </TableCell>
                    <TableCell>
                      <Button variant="outlined" color="primary" size="small" onClick={() => onOpen(driver)}>
                        {canConfirm && driver.unconfirmed > 0 ? 'ดูและยืนยันแทน' : 'ดูรายวัน'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filter === 'all' && (
                <TableRow className={classes.total}>
                  <TableCell>รวม</TableCell>
                  <TableCell />
                  <TableCell>{summary.received}</TableCell>
                  <TableCell>{summary.counted}</TableCell>
                  <TableCell className={summary.unconfirmed ? classes.bad : undefined}>
                    {summary.unconfirmed}
                  </TableCell>
                  <TableCell>{summary.asked ? `${summary.confirmed} / ${summary.people} คน` : '-'}</TableCell>
                  <TableCell />
                  <TableCell />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {billing.extra.received > 0 && (
        <Typography variant="body2" color="textSecondary" style={{ marginTop: 8 }}>
          {`ไม่รวมรถเสริม ${billing.extra.received} เที่ยว (สแกนยืนยันเที่ยววิ่งแล้ว ${billing.extra.counted})`}
        </Typography>
      )}
    </Card>
  );
}

BillingPanel.propTypes = {
  billing: PropTypes.object.isRequired,
  canConfirm: PropTypes.bool.isRequired,
  onOpen: PropTypes.func.isRequired,
  onExport: PropTypes.func.isRequired,
  exporting: PropTypes.bool.isRequired
};
