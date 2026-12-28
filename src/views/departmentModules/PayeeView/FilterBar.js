import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Grid, InputAdornment, ListSubheader, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import {
  ArrowDown as DescendingIcon, ArrowUp as AscendingIcon, RotateCcw as ResetIcon
} from 'react-feather';
import {
  buildCustomerOptions, filterCustomerOptions
} from 'src/views/shared-data/DriverListView/driverRegistryUtils';
import {
  ALL, DEFAULT_FILTERS, MISSING, OWNER_FILTERS, STATUS_FILTERS
} from './payeeFilters';

// Same look as the filter bar of the driver list (shared-data/DriverListView/FilterBar.js).
const useStyles = makeStyles((theme) => ({
  root: { padding: theme.spacing(2) },
  hint: {
    display: 'block',
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5
  },
  menuSearch: { backgroundColor: theme.palette.background.paper, padding: theme.spacing(1, 2) },
  menuPaper: { maxHeight: 340 },
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing(1.5, 2),
    borderTop: `1px solid ${theme.palette.divider}`
  },
  count: { fontSize: theme.typography.pxToRem(11), lineHeight: 1.5 },
  // Child margins instead of flex gap, which does not render for some users.
  actions: { marginLeft: 'auto', '& > * + *': { marginLeft: theme.spacing(1) } },
  sort: { backgroundColor: '#E3F2FD', '&:hover': { backgroundColor: '#BBDEFB' } }
}));

const distinct = (values) => Array.from(new Set(values.filter(Boolean)))
  .sort((left, right) => left.localeCompare(right, 'th'));

function FilterBar({
  vehicles, filters, selectedCount, visibleCount, total, descending, onChange, onReset, onSort
}) {
  const classes = useStyles();
  const [companySearch, setCompanySearch] = useState('');
  const companies = useMemo(() => buildCustomerOptions(vehicles.map((vehicle) => ({
    M_CUSTOMER: vehicle.customerCode,
    CUSTOMER_SHORT_NAME: vehicle.customerShortName,
    CUSTOMER_FULL_NAME: vehicle.customerFullName
  }))), [vehicles]);
  const same = (value) => [value, value];
  // the picked bank stays listed after its last account is changed or deleted
  const banks = distinct(vehicles.map(({ account }) => account && account.bankName)
    .concat(filters.bank === ALL ? [] : filters.bank)).map(same);
  const gps = distinct(vehicles.map((vehicle) => vehicle.gps)).map(same);
  if (vehicles.some((vehicle) => !vehicle.gps)) gps.push([MISSING, 'ไม่มี GPS']);
  const withCounts = (choices) => Object.keys(choices).map((id) => [
    id, `${choices[id].label} (${vehicles.filter(choices[id].match).length})`
  ]);
  const changed = Object.keys(DEFAULT_FILTERS)
    .some((name) => filters[name].trim() !== DEFAULT_FILTERS[name]);

  const renderSelect = (name, label, options, search, SelectProps) => (
    <Grid item xs={12} sm={6} md={4} lg>
      <TextField
        select
        fullWidth
        size="small"
        variant="outlined"
        id={`payee-${name}`}
        label={label}
        InputLabelProps={{ shrink: true }}
        value={filters[name]}
        onChange={(event) => onChange(name, event.target.value)}
        SelectProps={SelectProps}
      >
        {search}
        <MenuItem value={ALL}>ทั้งหมด</MenuItem>
        {options.map(([value, text]) => <MenuItem key={value} value={value}>{text}</MenuItem>)}
      </TextField>
    </Grid>
  );

  return (
    <>
      <Box className={classes.root}>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              size="small"
              variant="outlined"
              id="payee-search"
              placeholder="ค้นหาผู้รับเงิน..."
              value={filters.query}
              onChange={(event) => onChange('query', event.target.value)}
              inputProps={{ 'aria-label': 'ค้นหาผู้รับเงิน' }}
              // Material UI distinguishes inputProps from InputProps by case.
              // eslint-disable-next-line react/jsx-no-duplicate-props
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start"><SearchOutlinedIcon /></InputAdornment>
                )
              }}
            />
            <Typography className={classes.hint} variant="caption">
              ค้นหาจากเบอร์รถ ทะเบียนรถ เจ้าของรถ ธนาคาร ชื่อบัญชี หรือเลขบัญชี
            </Typography>
          </Grid>
          {renderSelect(
            'company', 'บริษัทที่วิ่งงาน',
            filterCustomerOptions(companies, companySearch)
              .map(({ code, displayLabel }) => [code, displayLabel]),
            <ListSubheader
              className={classes.menuSearch}
              disableSticky
              onClick={(event) => event.stopPropagation()}
            >
              <TextField
                size="small"
                fullWidth
                variant="outlined"
                placeholder="พิมพ์ค้นหาบริษัท..."
                value={companySearch}
                onChange={(event) => setCompanySearch(event.target.value)}
                onKeyDown={(event) => event.stopPropagation()}
                inputProps={{ 'aria-label': 'พิมพ์ค้นหาบริษัท' }}
              />
            </ListSubheader>,
            {
              // the closed field keeps its name while the search hides that option
              renderValue: (selected) => (
                companies.find(({ code }) => code === selected) || { displayLabel: 'ทั้งหมด' }
              ).displayLabel,
              MenuProps: {
                PaperProps: { className: classes.menuPaper },
                onExited: () => setCompanySearch('')
              }
            }
          )}
          {renderSelect('bank', 'ธนาคาร', banks)}
          {renderSelect('gps', 'GPS', gps)}
          {renderSelect('owner', 'ประเภทเจ้าของรถ', withCounts(OWNER_FILTERS))}
          {renderSelect('status', 'ข้อมูลบัญชี', withCounts(STATUS_FILTERS))}
        </Grid>
      </Box>
      <Box className={classes.summary}>
        <Typography className={classes.count} variant="caption" color="textSecondary">
          {'เลือกแล้ว '}
          <strong>{selectedCount}</strong>
          {' / แสดง '}
          <strong>{visibleCount}</strong>
          {' จาก '}
          <strong>{total}</strong>
          {' คัน'}
        </Typography>
        <Box className={classes.actions}>
          <Button size="small" variant="outlined" startIcon={<ResetIcon size={15} />} onClick={onReset} disabled={!changed}>
            ล้างตัวกรอง
          </Button>
          <Button
            className={classes.sort}
            size="small"
            color="primary"
            variant="outlined"
            startIcon={descending ? <DescendingIcon size={15} /> : <AscendingIcon size={15} />}
            onClick={onSort}
            aria-label={`เรียงข้อมูลตามเบอร์รถ ตอนนี้${descending ? 'มากไปน้อย' : 'น้อยไปมาก'}`}
          >
            เรียงข้อมูลตามเบอร์รถ
          </Button>
        </Box>
      </Box>
    </>
  );
}

FilterBar.propTypes = {
  vehicles: PropTypes.arrayOf(PropTypes.object).isRequired,
  filters: PropTypes.objectOf(PropTypes.string).isRequired,
  selectedCount: PropTypes.number.isRequired,
  visibleCount: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  descending: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
  onSort: PropTypes.func.isRequired
};

export default FilterBar;
