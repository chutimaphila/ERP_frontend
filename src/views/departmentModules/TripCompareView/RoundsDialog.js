import React from 'react';
import PropTypes from 'prop-types';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell,
  TableHead, TableRow
} from '@material-ui/core';
import { isNextMorning, roundLabel, tripDetail } from '../TripSummaryView/summaryTables';
import { LESS, MORE } from './compareTable';

/** Red = planned but not driven, yellow = driven but not in the plan; as in the table. */
const toneOfRound = ({ planned, ran }) => {
  if (planned === ran) return undefined;
  return planned ? MORE : LESS;
};
const dayText = (day) => day.split('-').reverse().join('/');
const orderOf = ({ day, trip }) => `${day}|${trip && isNextMorning(trip) ? 1 : 0}|${trip ? trip.roundTime : ''}`;

/** What happened to each round behind one vehicle's number. */
export default function RoundsDialog({ title, rounds, onClose }) {
  const sorted = rounds.slice().sort((a, b) => orderOf(a).localeCompare(orderOf(b)));
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="compare-rounds">
      <DialogTitle id="compare-rounds">{title}</DialogTitle>
      <DialogContent>
        <Table size="small">
          <TableHead>
            <TableRow>
              {['วันที่', 'รอบ', 'สถานะ'].map((head) => <TableCell key={head}>{head}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {sorted.map((round, index) => (
              // a fixed list, never reordered
              // eslint-disable-next-line react/no-array-index-key
              <TableRow key={index} style={toneOfRound(round)}>
                <TableCell>{dayText(round.day)}</TableCell>
                <TableCell>
                  {round.trip ? roundLabel(
                    round.trip.direction, round.trip.roundTime, isNextMorning(round.trip)
                  ) : '-'}
                </TableCell>
                <TableCell>
                  {round.trip ? tripDetail(round.trip) : 'อ่านรายละเอียดรอบนี้ไม่ได้'}
                  {!round.planned && ' · ไม่มีในแผน'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions><Button onClick={onClose} color="primary">ปิด</Button></DialogActions>
    </Dialog>
  );
}

RoundsDialog.propTypes = {
  title: PropTypes.string.isRequired,
  rounds: PropTypes.arrayOf(PropTypes.object).isRequired,
  onClose: PropTypes.func.isRequired
};
