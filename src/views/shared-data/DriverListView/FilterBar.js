
import React, { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box,
  Button,
  Grid,
  InputAdornment,
  ListSubheader,
  MenuItem,
  SvgIcon,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import {
  ArrowDown as DescendingIcon,
  ArrowUp as AscendingIcon,
  RotateCcw as ResetIcon,
  Search as SearchIcon
} from 'react-feather';
import { expiryOptionContent } from 'src/components/ExpiryCountBadge';
import { filterCustomerOptions } from './driverRegistryUtils';

const useStyles = makeStyles((theme) => ({
  // Grid spacing pads items, so the fields stay apart where flex gap does not render.
  root: {
    width: '100%',
    padding: theme.spacing(2),
    boxSizing: 'border-box'
  },

  searchHint: {
    display: 'block',
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5
  },

  factorySearchHeader: {
    backgroundColor: theme.palette.background.paper,
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(1)
  },

  menuPaper: {
    maxHeight: 340
  },

  // Summary Section
  filterSummaryGroup: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',

    width: 'calc(100% + 32px)',
    flex: '0 0 calc(100% + 32px)',
    minWidth: 0,

    marginLeft: -theme.spacing(2),
    marginRight: -theme.spacing(2),
    marginTop: theme.spacing(2),

    padding: theme.spacing(1.5, 2),
    boxSizing: 'border-box',

    border: 0,
    borderTop: `1px solid ${theme.palette.divider}`,

    [theme.breakpoints.down('sm')]: {
      marginTop: 0,
      rowGap: 0,
      padding: theme.spacing(1.5, 2)
    }
  },

  summaryText: {
    margin: 0,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5,
    color: theme.palette.text.secondary,
    whiteSpace: 'nowrap',

    [theme.breakpoints.down('sm')]: {
      width: '100%',
      whiteSpace: 'normal'
    }
  },

  summaryActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    // Child margins instead of flex gap, which does not render for some users.
    '& > * + *': { marginLeft: theme.spacing(1) },
    marginLeft: 'auto',

    [theme.breakpoints.down('sm')]: {
      width: '100%',
      justifyContent: 'flex-end'
    }
  },

  resetBtn: {
    flexShrink: 0,
    margin: 0
  },

  sortBtn: {
    flexShrink: 0
  },

  sortBtnActive: {
    backgroundColor: '#E3F2FD',
    '&:hover': { backgroundColor: '#BBDEFB' }
  }
}));

function FilterBar({
  className,
  registry,
  departments,
  positions,
  filters,
  statusCounts,
  factories,
  selectedCount,
  filteredCount,
  onChangeFilter,
  onResetFilters,
  sortKey,
  sortDirection,
  canSort,
  onSort,
  canReadSensitive,
  ...rest
}) {
  const classes = useStyles();
  const [factorySearch, setFactorySearch] = useState('');

  const filteredFactories = useMemo(
    () => filterCustomerOptions(factories, factorySearch),
    [factories, factorySearch]
  );

  const isEmployee = registry === 'employee';
  const hasActiveFilter = Boolean(filters.query && filters.query.trim())
    || filters.factory !== 'ALL'
    || filters.department !== 'ALL'
    || filters.posit !== 'ALL'
    || filters.licenseStatus !== 'ALL'
    || (canReadSensitive && (filters.idCardStatus !== 'ALL'
      || filters.healthDocument !== 'ALL'
      || filters.criminalDocument !== 'ALL'));

  // Same column sizes as the vehicle filters: 6 per row on lg, 3 on md, 2 on sm, 1 on xs.
  // Company employees have fewer filters, so on lg they share the full row equally.
  const filterItem = {
    xs: 12, sm: 6, md: 4, lg: isEmployee ? true : 2
  };
  // counts (by status code): expired / expiring-soon options show a count badge in the list only.
  const renderSelect = (field, label, options, counts) => (
    <Grid item {...filterItem}>
      <TextField
        select
        fullWidth
        size="small"
        variant="outlined"
        label={label}
        value={filters[field]}
        onChange={(e) => onChangeFilter(field, e.target.value)}
        SelectProps={counts ? {
          renderValue: (selected) => (options.find(([value]) => value === selected) || [])[1]
        } : undefined}
      >
        {options.map(([value, text]) => (
          <MenuItem key={value} value={value}>{expiryOptionContent(value, text, counts)}</MenuItem>
        ))}
      </TextField>
    </Grid>
  );
  const expiryOptions = (all) => [
    ['ALL', all],
    ['EXPIRED', 'หมดอายุแล้ว'],
    ['EXPIRING_SOON', 'ใกล้หมดอายุ (≤ 30 วัน)'],
    ['VALID', 'ปกติ'],
    ['MISSING', 'ไม่มีข้อมูล']
  ];
  const documentOptions = (all) => [['ALL', all], ['HAS', 'มี'], ['NONE', 'ไม่มี']];

  const handleResetAll = () => {
    setFactorySearch('');
    onResetFilters();
  };

  return (
    <Box className={clsx(classes.root, className)} {...rest}>
      <Grid container spacing={2}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            size="small"
            variant="outlined"
            value={filters.query}
            onChange={(e) => onChangeFilter('query', e.target.value)}
            placeholder="ค้นหาพนักงาน..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SvgIcon fontSize="small" color="action">
                    <SearchIcon />
                  </SvgIcon>
                </InputAdornment>
              )
            }}
          />
          <Typography className={classes.searchHint} variant="caption">
            {isEmployee
              ? 'ค้นหาโดยกรอกชื่อ / รหัสพนักงาน'
              : 'ค้นหาโดยกรอกชื่อ / เลขทะเบียนรถ / ลูกค้า (อักษรย่อ)'}
          </Typography>
        </Grid>

        {isEmployee && renderSelect('department', 'แผนก', [
          ['ALL', 'ทุกแผนก'], ...departments.map((value) => [value, value])
        ])}
        {isEmployee && renderSelect('posit', 'ตำแหน่ง', [
          ['ALL', 'ทุกตำแหน่ง'], ...positions.map((value) => [value, value])
        ])}

        {!isEmployee && (
        <Grid item {...filterItem}>
          <TextField
            select
            fullWidth
            size="small"
            variant="outlined"
            label="บริษัทที่วิ่งงาน"
            value={filters.factory}
            onChange={(e) => onChangeFilter('factory', e.target.value)}
            SelectProps={{
              autoFocus: false,
              MenuProps: {
                PaperProps: {
                  className: classes.menuPaper
                },
                onExited: () => setFactorySearch('')
              }
            }}
          >
            <ListSubheader
              className={classes.factorySearchHeader}
              disableSticky
              onClick={(e) => e.stopPropagation()}
            >
              <TextField
                size="small"
                fullWidth
                variant="outlined"
                placeholder="พิมพ์ค้นหาบริษัท..."
                value={factorySearch}
                onChange={(e) => setFactorySearch(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SvgIcon fontSize="small" color="action">
                        <SearchIcon />
                      </SvgIcon>
                    </InputAdornment>
                  )
                }}
              />
            </ListSubheader>

            <MenuItem value="ALL">ทุกบริษัท</MenuItem>

            {filteredFactories.length === 0 ? (
              <MenuItem disabled>ไม่พบบริษัทที่ค้นหา</MenuItem>
            ) : (
              filteredFactories.map((customer) => (
                <MenuItem key={customer.code} value={customer.code}>
                  {customer.displayLabel}
                </MenuItem>
              ))
            )}
          </TextField>
        </Grid>
        )}

        {!isEmployee && renderSelect('posit', 'ประเภทคนขับ (POSIT)', [
          ['ALL', 'ทุกประเภทคนขับ'],
          ['Driver', 'Driver (พนักงานขับรถประจำ)'],
          ['Driver Subcontract', 'Driver Subcontract (รถร่วม)'],
          ['Driver Addon', 'Driver Addon (คนขับเสริม)']
        ])}
        {!isEmployee && renderSelect(
          'licenseStatus', 'สถานะใบขับขี่', expiryOptions('ทุกสถานะใบขับขี่'), statusCounts.licenseStatus
        )}
        {canReadSensitive && renderSelect(
          'idCardStatus', 'สถานะบัตรปชช.', expiryOptions('ทุกสถานะบัตรปชช.'), statusCounts.idCardStatus
        )}
        {canReadSensitive && renderSelect(
          'healthDocument', 'เอกสารตรวจสุขภาพ', documentOptions('ทั้งหมด')
        )}
        {canReadSensitive && renderSelect(
          'criminalDocument', 'ประวัติอาชญากรรม', documentOptions('ทั้งหมด')
        )}
      </Grid>

      {/* Summary Section */}
      <Box className={classes.filterSummaryGroup}>
        <Typography
          variant="caption"
          color="textSecondary"
          className={classes.summaryText}
        >
          เลือกแล้ว
          {' '}
          <strong>{selectedCount}</strong>
          {' '}
          / แสดง
          {' '}
          <strong>{filteredCount}</strong>
          {' '}
          คน
        </Typography>

        <Box className={classes.summaryActions}>
          <Button
            size="small"
            color="default"
            variant="outlined"
            className={classes.resetBtn}
            startIcon={<ResetIcon size={15} />}
            onClick={handleResetAll}
            disabled={!hasActiveFilter}
          >
            ล้างตัวกรอง
          </Button>

          {[
            ['employee', 'เรียงข้อมูลตามรหัสพนักงาน', 'employee code'],
            ...(isEmployee ? [] : [['vehicle', 'เรียงข้อมูลตามเบอร์รถ', 'vehicle number']])
          ].map(([key, label, name]) => {
            const active = sortKey === key;
            const next = active && sortDirection === 'asc' ? 'descending' : 'ascending';
            return (
              <Button
                key={key}
                size="small"
                color={active ? 'primary' : 'default'}
                variant="outlined"
                className={clsx(classes.sortBtn, active && classes.sortBtnActive)}
                startIcon={active && sortDirection === 'desc'
                  ? <DescendingIcon size={15} />
                  : <AscendingIcon size={15} />}
                onClick={() => onSort(key)}
                disabled={!canSort}
                aria-pressed={active}
                aria-label={`Sort by ${name} ${next}`}
                title={canSort
                  ? `Sort by ${name} ${next}`
                  : 'Sorting requires the complete Driver Information dataset'}
              >
                {label}
              </Button>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}

FilterBar.propTypes = {
  statusCounts: PropTypes.objectOf(PropTypes.object),
  className: PropTypes.string,
  registry: PropTypes.oneOf(['driver', 'employee']),
  departments: PropTypes.arrayOf(PropTypes.string),
  positions: PropTypes.arrayOf(PropTypes.string),
  filters: PropTypes.shape({
    query: PropTypes.string,
    factory: PropTypes.string,
    department: PropTypes.string,
    posit: PropTypes.string,
    licenseStatus: PropTypes.string,
    idCardStatus: PropTypes.string,
    healthDocument: PropTypes.string,
    criminalDocument: PropTypes.string
  }).isRequired,
  factories: PropTypes.arrayOf(PropTypes.shape({
    code: PropTypes.string.isRequired,
    fullName: PropTypes.string,
    shortName: PropTypes.string,
    displayLabel: PropTypes.string.isRequired
  })).isRequired,
  selectedCount: PropTypes.number.isRequired,
  filteredCount: PropTypes.number.isRequired,
  onChangeFilter: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired,
  sortKey: PropTypes.oneOf(['employee', 'vehicle']),
  sortDirection: PropTypes.oneOf(['asc', 'desc']),
  canSort: PropTypes.bool,
  onSort: PropTypes.func,
  canReadSensitive: PropTypes.bool
};

FilterBar.defaultProps = {
  statusCounts: {},
  registry: 'driver',
  departments: [],
  positions: [],
  sortKey: 'vehicle',
  sortDirection: 'asc',
  canSort: false,
  onSort: () => {},
  canReadSensitive: false
};

export default FilterBar;
