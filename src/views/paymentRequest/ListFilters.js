import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Collapse, Grid, InputAdornment, MenuItem, TextField, makeStyles
} from '@material-ui/core';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import DateField from 'src/components/DateField';
import { Filter as FilterIcon, RotateCcw as ResetIcon } from 'react-feather';
import { ALL, NO_FILTERS } from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  root: { padding: theme.spacing(2), borderBottom: '1px solid #D9E4EB' },
  // flex gap does not render in this app; use child margins
  top: {
    display: 'flex',
    alignItems: 'center',
    '& > * + *': { marginLeft: theme.spacing(1), flexShrink: 0 }
  },
  more: { paddingTop: theme.spacing(2) }
}));

/** Search box, and behind its button the department and วันที่ยื่นเบิก filters. */
function ListFilters({ requests, filters, onChange }) {
  const classes = useStyles();
  const active = ['department', 'from', 'to'].filter((name) => filters[name] !== NO_FILTERS[name]).length;
  const [open, setOpen] = useState(active > 0);
  const set = (name) => (event) => onChange({ ...filters, [name]: event.target.value });
  // the picked department stays listed after its last request is gone
  const departments = Array.from(new Set(requests.map(({ department }) => department)
    .concat(filters.department === ALL ? [] : filters.department))).sort();
  const wrongOrder = Boolean(filters.from && filters.to && filters.from > filters.to);

  const date = (name, label, inputProps) => (
    <Grid item xs={12} sm={4}>
      <DateField
        fullWidth
        size="small"
        variant="outlined"
        id={`payment-request-filter-${name}`}
        label={label}
        InputLabelProps={{ shrink: true }}
        inputProps={inputProps}
        value={filters[name]}
        onChange={set(name)}
        error={wrongOrder}
        helperText={wrongOrder && name === 'to' ? 'ต้องไม่ก่อนวันที่เริ่ม' : ''}
      />
    </Grid>
  );

  return (
    <Box className={classes.root}>
      <div className={classes.top}>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          id="payment-request-search"
          placeholder="ค้นหาเลขที่ เรื่อง ผู้เบิก เลข PV หรือจำนวนเงิน"
          value={filters.query}
          onChange={set('query')}
          inputProps={{ 'aria-label': 'ค้นหาใบเบิกเงิน' }}
          // Material UI distinguishes inputProps from InputProps by case.
          // eslint-disable-next-line react/jsx-no-duplicate-props
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchOutlinedIcon /></InputAdornment>
          }}
        />
        <Button
          color="primary"
          variant={active ? 'contained' : 'outlined'}
          startIcon={<FilterIcon size={16} />}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {active ? `ตัวกรอง (${active})` : 'ตัวกรอง'}
        </Button>
      </div>
      <Collapse in={open}>
        <Grid container spacing={2} className={classes.more}>
          {date('from', 'ยื่นเบิกตั้งแต่วันที่', { max: filters.to || undefined })}
          {date('to', 'ถึงวันที่', { min: filters.from || undefined })}
          <Grid item xs={12} sm={4}>
            <TextField
              select
              fullWidth
              size="small"
              variant="outlined"
              id="payment-request-filter-department"
              label="แผนกที่ยื่นเบิก"
              value={filters.department}
              onChange={set('department')}
            >
              <MenuItem value={ALL}>ทั้งหมด</MenuItem>
              {departments.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ResetIcon size={15} />}
              disabled={!active && !filters.query}
              onClick={() => onChange(NO_FILTERS)}
            >
              ล้างตัวกรอง
            </Button>
          </Grid>
        </Grid>
      </Collapse>
    </Box>
  );
}

ListFilters.propTypes = {
  requests: PropTypes.arrayOf(PropTypes.object).isRequired,
  filters: PropTypes.objectOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired
};

export default ListFilters;
