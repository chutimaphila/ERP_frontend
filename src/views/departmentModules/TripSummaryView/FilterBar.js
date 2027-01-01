import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, ButtonGroup, Card, IconButton, InputAdornment, ListSubheader, MenuItem, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import SearchIcon from '@material-ui/icons/Search';
import DateField from 'src/components/DateField';
import CountModeToggle from '../TripManagementView/CountModeToggle';
import { bangkokToday } from '../TripManagementView/tripRows';
import { cycleLabel } from './billing';

const useStyles = makeStyles((theme) => ({
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(2.5, 3),
    // margins instead of flex `gap`, which did not render here
    '& > *': { margin: theme.spacing(0, 3, 1, 0) },
    marginTop: theme.spacing(2)
  },
  factory: { minWidth: 220 },
  factorySearchHeader: { paddingTop: theme.spacing(1), paddingBottom: theme.spacing(1) },
  cycle: { display: 'flex', alignItems: 'center' },
  cycleSelect: { minWidth: 230 },
  note: { color: theme.palette.text.secondary, fontSize: 13 }
}));

/** The filters of every tab of "สรุปเที่ยววิ่ง" and of Account's "ตารางเทียบจำนวนเที่ยว". */
export default function FilterBar({
  companies, company, onCompany, cycleMode, onPeriodMode, cycles, cycleStart, onCycle, month,
  onMonth, by, onBy, countDisabled, busy, note
}) {
  const classes = useStyles();
  const [factorySearch, setFactorySearch] = useState('');
  const filteredCompanies = companies.filter((name) => (
    name.toLocaleLowerCase().includes(factorySearch.trim().toLocaleLowerCase())
  ));
  const cycleIndex = cycles.findIndex((item) => item.start === cycleStart);
  return (
    <Card className={classes.filters}>
      <TextField
        select
        label="บริษัท"
        variant="outlined"
        size="small"
        className={classes.factory}
        value={companies.includes(company) ? company : ''}
        onChange={(event) => onCompany(event.target.value)}
        SelectProps={{
          autoFocus: false,
          MenuProps: {
            PaperProps: { style: { maxHeight: 340 } },
            onExited: () => setFactorySearch('')
          }
        }}
      >
        <ListSubheader
          className={classes.factorySearchHeader}
          disableSticky
          onClick={(event) => event.stopPropagation()}
        >
          <TextField
            size="small"
            fullWidth
            variant="outlined"
            placeholder="พิมพ์ค้นหาบริษัท..."
            value={factorySearch}
            onChange={(event) => setFactorySearch(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              )
            }}
          />
        </ListSubheader>
        {filteredCompanies.length === 0 && (
          <MenuItem disabled>ไม่พบบริษัทที่ค้นหา</MenuItem>
        )}
        {filteredCompanies.map((name) => (
          <MenuItem key={name} value={name}>{name}</MenuItem>
        ))}
      </TextField>
      <ButtonGroup size="small" color="primary" aria-label="ดูตาม" disabled={busy}>
        {[['cycle', 'รอบบิล'], ['month', 'เดือน']].map(([value, label]) => {
          const active = cycleMode === (value === 'cycle');
          return (
            <Button
              key={value}
              variant={active ? 'contained' : 'outlined'}
              aria-pressed={active}
              onClick={() => onPeriodMode(value)}
            >
              {label}
            </Button>
          );
        })}
      </ButtonGroup>
      {cycleMode ? (
        <div className={classes.cycle}>
          <IconButton
            size="small"
            aria-label="รอบบิลก่อนหน้า"
            disabled={busy || cycleIndex < 0 || cycleIndex >= cycles.length - 1}
            onClick={() => onCycle(cycles[cycleIndex + 1].start)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <TextField
            select
            label="รอบบิล"
            variant="outlined"
            size="small"
            className={classes.cycleSelect}
            disabled={busy || cycles.length === 0}
            value={cycleIndex >= 0 ? cycles[cycleIndex].start : ''}
            onChange={(event) => onCycle(event.target.value)}
          >
            {cycles.map((item) => (
              <MenuItem key={item.start} value={item.start}>{cycleLabel(item)}</MenuItem>
            ))}
          </TextField>
          <IconButton
            size="small"
            aria-label="รอบบิลถัดไป"
            disabled={busy || cycleIndex <= 0}
            onClick={() => onCycle(cycles[cycleIndex - 1].start)}
          >
            <ChevronRightIcon />
          </IconButton>
        </div>
      ) : (
        <DateField
          type="month"
          label="รอบ (เดือน)"
          variant="outlined"
          size="small"
          value={month}
          onChange={(event) => onMonth(event.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ max: bangkokToday().slice(0, 7) }}
        />
      )}
      {onBy && <CountModeToggle value={by} onChange={onBy} disabled={busy || countDisabled} />}
      {note && <Typography className={classes.note}>{note}</Typography>}
    </Card>
  );
}

FilterBar.propTypes = {
  companies: PropTypes.arrayOf(PropTypes.string).isRequired,
  company: PropTypes.string,
  onCompany: PropTypes.func.isRequired,
  cycleMode: PropTypes.bool.isRequired,
  onPeriodMode: PropTypes.func.isRequired,
  // newest first
  cycles: PropTypes.arrayOf(PropTypes.object).isRequired,
  // first day of the cycle on screen
  cycleStart: PropTypes.string,
  onCycle: PropTypes.func.isRequired,
  month: PropTypes.string,
  onMonth: PropTypes.func.isRequired,
  by: PropTypes.string.isRequired,
  // without it the way of counting can't be chosen
  onBy: PropTypes.func,
  countDisabled: PropTypes.bool,
  busy: PropTypes.bool,
  note: PropTypes.node
};

FilterBar.defaultProps = {
  company: '',
  cycleStart: null,
  month: '',
  onBy: null,
  countDisabled: false,
  busy: false,
  note: null
};
