
import React, { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box,
  Button,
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
import { filterCustomerOptions } from './driverRegistryUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    width: '100%',
    padding: theme.spacing(2),
    display: 'flex',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    columnGap: theme.spacing(2),
    rowGap: theme.spacing(2),
    boxSizing: 'border-box',
    [theme.breakpoints.down('sm')]: { rowGap: 0 }
  },

  // Search
  queryField: {
    width: '100%',
    maxWidth: '100%'
  },

  queryGroup: {
    width: 320,
    flex: '0 1 320px',
    minWidth: 260,
    maxWidth: '100%',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',

    [theme.breakpoints.down('sm')]: {
      width: '100%',
      flex: '1 1 100%',
      minWidth: 0,
      marginBottom: theme.spacing(2)
    }
  },

  searchHint: {
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5
  },

  // Filters
  filterField: {
    flex: '1 1 190px',
    width: '100%',
    minWidth: 190,
    maxWidth: 'none',
    marginLeft: 0,
    boxSizing: 'border-box',

    '& .MuiFormControl-root': {
      width: '100%'
    },

    [theme.breakpoints.down('md')]: {
      flex: '1 1 calc(50% - 16px)'
    },

    [theme.breakpoints.down('sm')]: {
      flex: '1 1 100%',
      minWidth: 0,
      width: '100%',
      marginTop: 0,
      marginBottom: theme.spacing(2)
    }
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
    marginTop: theme.spacing(1),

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
  filters,
  factories,
  selectedCount,
  filteredCount,
  onChangeFilter,
  onResetFilters,
  sortKey,
  sortDirection,
  canSort,
  onSort,
  ...rest
}) {
  const classes = useStyles();
  const [factorySearch, setFactorySearch] = useState('');

  const filteredFactories = useMemo(
    () => filterCustomerOptions(factories, factorySearch),
    [factories, factorySearch]
  );

  const hasActiveFilter = Boolean(filters.query && filters.query.trim())
    || filters.factory !== 'ALL'
    || filters.posit !== 'ALL'
    || filters.licenseStatus !== 'ALL';

  const handleResetAll = () => {
    setFactorySearch('');
    onResetFilters();
  };

  return (
    <Box className={clsx(classes.root, className)} {...rest}>
      {/* Search */}
      <Box className={classes.queryGroup}>
        <TextField
          className={classes.queryField}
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
          ค้นหาโดยกรอกชื่อ / เลขทะเบียนรถ / ลูกค้า (อักษรย่อ)
        </Typography>
      </Box>

      {/* Customer / Factory Filter */}
      <TextField
        select
        fullWidth
        size="small"
        variant="outlined"
        label="ลูกค้า / โรงงาน"
        className={classes.filterField}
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
            placeholder="พิมพ์ค้นหาโรงงาน..."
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

        <MenuItem value="ALL">ทุกโรงงาน / ลูกค้า</MenuItem>

        {filteredFactories.length === 0 ? (
          <MenuItem disabled>ไม่พบโรงงานที่ค้นหา</MenuItem>
        ) : (
          filteredFactories.map((customer) => (
            <MenuItem key={customer.code} value={customer.code}>
              {customer.displayLabel}
            </MenuItem>
          ))
        )}
      </TextField>

      {/* Driver Type Filter */}
      <TextField
        select
        fullWidth
        size="small"
        variant="outlined"
        label="ประเภทคนขับ (POSIT)"
        className={classes.filterField}
        value={filters.posit}
        onChange={(e) => onChangeFilter('posit', e.target.value)}
      >
        <MenuItem value="ALL">ทุกประเภทคนขับ</MenuItem>
        <MenuItem value="Driver">
          Driver (พนักงานขับรถประจำ)
        </MenuItem>
        <MenuItem value="Driver Subcontract">
          Driver Subcontract (รถร่วม)
        </MenuItem>
        <MenuItem value="Driver Addon">
          Driver Addon (คนขับเสริม)
        </MenuItem>
      </TextField>

      {/* License Status Filter */}
      <TextField
        select
        fullWidth
        size="small"
        variant="outlined"
        label="สถานะใบขับขี่"
        className={classes.filterField}
        value={filters.licenseStatus}
        onChange={(e) => onChangeFilter('licenseStatus', e.target.value)}
      >
        <MenuItem value="ALL">ทุกสถานะใบขับขี่</MenuItem>
        <MenuItem value="EXPIRED">หมดอายุแล้ว</MenuItem>
        <MenuItem value="EXPIRING_SOON">
          ใกล้หมดอายุ (≤ 30 วัน)
        </MenuItem>
        <MenuItem value="VALID">ปกติ</MenuItem>
        <MenuItem value="MISSING">ไม่มีข้อมูล</MenuItem>
      </TextField>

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
            ['vehicle', 'เรียงข้อมูลตามเบอร์รถ', 'vehicle number']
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
  className: PropTypes.string,
  filters: PropTypes.shape({
    query: PropTypes.string,
    factory: PropTypes.string,
    posit: PropTypes.string,
    licenseStatus: PropTypes.string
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
  onSort: PropTypes.func
};

FilterBar.defaultProps = {
  sortKey: 'vehicle',
  sortDirection: 'asc',
  canSort: false,
  onSort: () => {}
};

export default FilterBar;
