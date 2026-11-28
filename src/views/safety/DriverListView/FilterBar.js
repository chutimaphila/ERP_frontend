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
import { RotateCcw as ResetIcon, Search as SearchIcon } from 'react-feather';
import { filterCustomerOptions } from './driverRegistryUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    padding: theme.spacing(2),
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap'
  },
  queryField: {
    width: 300,
    maxWidth: '100%',
    [theme.breakpoints.down('sm')]: {
      width: '100%'
    }
  },
  filterField: {
    minWidth: 190,
    marginLeft: theme.spacing(2),
    [theme.breakpoints.down('sm')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1.5),
      width: '100%'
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
  resetBtn: {
    marginLeft: theme.spacing(1.5),
    flexShrink: 0,
    [theme.breakpoints.down('sm')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1.5)
    }
  },
  summaryText: {
    [theme.breakpoints.down('sm')]: {
      marginTop: theme.spacing(1.5),
      width: '100%'
    }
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

      <TextField
        select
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

      <TextField
        select
        size="small"
        variant="outlined"
        label="ประเภทคนขับ (POSIT)"
        className={classes.filterField}
        value={filters.posit}
        onChange={(e) => onChangeFilter('posit', e.target.value)}
      >
        <MenuItem value="ALL">ทุกประเภทคนขับ</MenuItem>
        <MenuItem value="Driver">Driver (พนักงานขับรถประจำ)</MenuItem>
        <MenuItem value="Driver Subcontract">
          Driver Subcontract (รถร่วม)
        </MenuItem>
        <MenuItem value="Driver Addon">Driver Addon (คนขับเสริม)</MenuItem>
      </TextField>

      <TextField
        select
        size="small"
        variant="outlined"
        label="สถานะใบขับขี่"
        className={classes.filterField}
        value={filters.licenseStatus}
        onChange={(e) => onChangeFilter('licenseStatus', e.target.value)}
      >
        <MenuItem value="ALL">ทุกสถานะใบขับขี่</MenuItem>
        <MenuItem value="EXPIRED">หมดอายุแล้ว</MenuItem>
        <MenuItem value="EXPIRING_SOON">ใกล้หมดอายุ (≤ 30 วัน)</MenuItem>
        <MenuItem value="VALID">ปกติ</MenuItem>
        <MenuItem value="MISSING">ไม่มีข้อมูล</MenuItem>
      </TextField>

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

      <Box flexGrow={1} />

      <Typography
        variant="body2"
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
  onResetFilters: PropTypes.func.isRequired
};

export default FilterBar;
