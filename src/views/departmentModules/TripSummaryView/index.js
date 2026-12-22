import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Breadcrumbs,
  Button,
  Card,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Link,
  ListSubheader,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { canReadTrips } from 'src/utils/permissions';
import { fetchTripCompanies, tripErrorCode } from 'src/services/tripService';
import { fetchTripSummary } from 'src/services/tripSummaryService';
import { factoryLogoPath } from 'src/utils/factoryLogos';
import { downloadSheetExcel, printSheet } from 'src/utils/tripSheetExport';
import { bangkokToday, errorMessage } from '../TripManagementView/tripRows';
import {
  NIGHT_ROUND_NOTE, STATUS_TEXT, daysOf, factoryTable, monthPeriod, periodLabel, roundTable,
  tripDetail, vehicleTable
} from './summaryTables';
import summarySheet from './summarySheet';
import CountModeToggle from '../TripManagementView/CountModeToggle';
import { NIGHT_SHIFT } from '../TripManagementView/dayGrid';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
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
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  breadcrumbs: { marginTop: theme.spacing(2) },
  sheet: { marginTop: theme.spacing(2) },
  sheetHead: { padding: theme.spacing(2) },
  sheetTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    '& > div > *': { marginLeft: theme.spacing(1) }
  },
  sheetFacts: {
    display: 'flex',
    flexWrap: 'wrap',
    marginTop: theme.spacing(1),
    // margins instead of flex `gap`, which did not render here
    '& > *': { marginRight: theme.spacing(3) }
  },
  table: {
    '& th, & td': {
      border: '1px solid #D9E4EB',
      padding: theme.spacing(0.5, 1),
      textAlign: 'center',
      whiteSpace: 'nowrap',
      fontSize: 13
    }
  },
  first: {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    backgroundColor: theme.palette.background.paper,
    textAlign: 'left !important',
    minWidth: 180
  },
  head: { backgroundColor: '#F4F7F9', fontWeight: 600 },
  total: { backgroundColor: '#F4F7F9', fontWeight: 600 },
  clickable: {
    cursor: 'pointer',
    color: theme.palette.primary.main,
    '&:hover': { textDecoration: 'underline' }
  },
  zero: { color: '#B0BEC5' },
  driverName: {
    display: 'block',
    fontWeight: 400,
    color: theme.palette.text.secondary,
    fontSize: 12
  },
  weekday: {
    display: 'block',
    fontWeight: 400,
    color: theme.palette.text.secondary,
    fontSize: 11
  },
  empty: { padding: theme.spacing(4), textAlign: 'center' },
  // the night shift's round of the next morning on a shift day (2026-12-18): stands out
  nightRow: { '& > td': { borderTop: `3px solid ${NIGHT_SHIFT.border} !important` } },
  nightLabel: {
    backgroundColor: `${NIGHT_SHIFT.background} !important`,
    color: `${NIGHT_SHIFT.color} !important`,
    '& small': {
      display: 'block', fontWeight: 400, fontSize: 12, whiteSpace: 'nowrap'
    }
  }
}));

const currentMonth = (today) => today.slice(0, 7);

const personText = (person) => [person.name, person.employeeCode && `(${person.employeeCode})`]
  .filter(Boolean).join(' ');

const plateText = (bus) => (bus && bus.plate
  ? [bus.plate, bus.plateProvince].filter(Boolean).join(' ')
  : '-');

function Clickable({ onClick, title, children }) {
  const classes = useStyles();
  return (
    <span
      className={classes.clickable}
      role="button"
      tabIndex={0}
      title={title}
      onClick={onClick}
      onKeyDown={onClick}
    >
      {children}
    </span>
  );
}

Clickable.propTypes = {
  onClick: PropTypes.func.isRequired,
  title: PropTypes.string,
  children: PropTypes.node.isRequired
};

Clickable.defaultProps = { title: undefined };

/** A count; 0 shows as a light "-" like the paper sheets. */
function Count({ value }) {
  const classes = useStyles();
  return value || <span className={classes.zero}>-</span>;
}

Count.propTypes = { value: PropTypes.number.isRequired };

/** The day columns' header: weekday over the day number. */
function DayHeads({ days }) {
  const classes = useStyles();
  return days.map((day) => (
    <TableCell key={day.date} className={classes.head}>
      <span className={classes.weekday}>{day.weekday}</span>
      {String(day.day).padStart(2, '0')}
    </TableCell>
  ));
}

DayHeads.propTypes = { days: PropTypes.array.isRequired };

/** The last row: the total of each column, then the grand total. */
function TotalRow({ keys, totalOf, total }) {
  const classes = useStyles();
  return (
    <TableRow>
      <TableCell className={`${classes.first} ${classes.total}`}>รวม</TableCell>
      {keys.map((key) => (
        <TableCell key={key} className={classes.total}>{totalOf(key)}</TableCell>
      ))}
      <TableCell className={classes.total}>{total}</TableCell>
    </TableRow>
  );
}

TotalRow.propTypes = {
  keys: PropTypes.arrayOf(PropTypes.string).isRequired,
  totalOf: PropTypes.func.isRequired,
  total: PropTypes.number.isRequired
};

/** Level 1: route × every vehicle of the factory. A vehicle's column header opens its sheet. */
function FactorySheet({ table, onOpenBus }) {
  const classes = useStyles();
  return (
    <TableContainer>
      <Table size="small" className={classes.table}>
        <TableHead>
          <TableRow>
            <TableCell className={`${classes.first} ${classes.head}`}>สาย</TableCell>
            {table.buses.map((bus) => (
              <TableCell key={bus.busNo} className={classes.head}>
                <Clickable onClick={() => onOpenBus(bus.busNo)}>{bus.busNo}</Clickable>
                {bus.drivers.length > 0 && (
                  <span className={classes.driverName}>
                    {bus.drivers[0].name || bus.drivers[0].employeeCode}
                    {bus.drivers.length > 1 ? ` +${bus.drivers.length - 1}` : ''}
                  </span>
                )}
              </TableCell>
            ))}
            <TableCell className={classes.total}>รวมเที่ยว</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {table.routes.map((route) => (
            <TableRow key={route}>
              <TableCell className={classes.first}>{route}</TableCell>
              {table.buses.map((bus) => (
                <TableCell key={bus.busNo}>
                  <Count value={table.cell(route, bus.busNo)} />
                </TableCell>
              ))}
              <TableCell className={classes.total}>{table.rowTotal(route)}</TableCell>
            </TableRow>
          ))}
          <TotalRow
            keys={table.buses.map((bus) => bus.busNo)}
            totalOf={table.columnTotal}
            total={table.total}
          />
        </TableBody>
      </Table>
    </TableContainer>
  );
}

FactorySheet.propTypes = {
  table: PropTypes.object.isRequired,
  onOpenBus: PropTypes.func.isRequired
};

/** Level 2: one vehicle, route × day. A route with trips opens its rounds. */
function VehicleSheet({ table, onOpenRoute }) {
  const classes = useStyles();
  return (
    <TableContainer>
      <Table size="small" className={classes.table}>
        <TableHead>
          <TableRow>
            <TableCell className={`${classes.first} ${classes.head}`}>รายการ</TableCell>
            <DayHeads days={table.days} />
            <TableCell className={classes.total}>รวมวิ่ง</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {table.routes.map((route) => (
            <TableRow key={route}>
              <TableCell className={classes.first}>
                {table.rowTotal(route) > 0
                  ? <Clickable onClick={() => onOpenRoute(route)}>{route}</Clickable>
                  : route}
              </TableCell>
              {table.days.map((day) => (
                <TableCell key={day.date}><Count value={table.cell(route, day.date)} /></TableCell>
              ))}
              <TableCell className={classes.total}>{table.rowTotal(route)}</TableCell>
            </TableRow>
          ))}
          <TotalRow
            keys={table.days.map((day) => day.date)}
            totalOf={table.dayTotal}
            total={table.total}
          />
        </TableBody>
      </Table>
    </TableContainer>
  );
}

VehicleSheet.propTypes = {
  table: PropTypes.object.isRequired,
  onOpenRoute: PropTypes.func.isRequired
};

/** Level 3: one vehicle + route, round × day. A cell shows what happened to its rounds. */
function RoundSheet({ table, onOpenCell }) {
  const classes = useStyles();
  const cellOf = (round, day) => {
    const cellTrips = table.trips(round.key, day.date);
    if (cellTrips.length === 0) return <Count value={0} />;
    return (
      <Clickable
        title={cellTrips.map((trip) => STATUS_TEXT[trip.status]).join(', ')}
        onClick={() => onOpenCell(round, day, cellTrips)}
      >
        {String(table.cell(round.key, day.date))}
      </Clickable>
    );
  };
  return (
    <TableContainer>
      <Table size="small" className={classes.table}>
        <TableHead>
          <TableRow>
            <TableCell className={`${classes.first} ${classes.head}`}>รอบเวลา</TableCell>
            <DayHeads days={table.days} />
            <TableCell className={classes.total}>รวม</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {table.rounds.map((round) => (
            <TableRow key={round.key} className={round.nextMorning ? classes.nightRow : undefined}>
              <TableCell className={`${classes.first} ${round.nextMorning ? classes.nightLabel : ''}`}>
                {round.label}
                {round.nextMorning && <small>{NIGHT_ROUND_NOTE}</small>}
              </TableCell>
              {table.days.map((day) => (
                <TableCell key={day.date}>{cellOf(round, day)}</TableCell>
              ))}
              <TableCell className={classes.total}>{table.rowTotal(round.key)}</TableCell>
            </TableRow>
          ))}
          <TotalRow
            keys={table.days.map((day) => day.date)}
            totalOf={table.dayTotal}
            total={table.total}
          />
        </TableBody>
      </Table>
    </TableContainer>
  );
}

RoundSheet.propTypes = {
  table: PropTypes.object.isRequired,
  onOpenCell: PropTypes.func.isRequired
};

function TripSummaryView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const canRead = profileReady && canReadTrips(user);

  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useState('');
  const [factorySearch, setFactorySearch] = useState('');
  const filteredCompanies = companies.filter((name) => (
    name.toLocaleLowerCase().includes(factorySearch.trim().toLocaleLowerCase())
  ));
  const [month, setMonth] = useState(currentMonth(bangkokToday()));
  // วันกะ by default (2026-12-18): OP bills the night shift on the day it started
  const [by, setBy] = useState('shift');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busNo, setBusNo] = useState(null);
  const [route, setRoute] = useState(null);
  const [cell, setCell] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    fetchTripCompanies()
      .then((list) => {
        if (!isMountedRef.current) return;
        setCompanies(list);
        setCompany((current) => current || list[0] || '');
      })
      .catch((err) => {
        if (isMountedRef.current) setError(errorMessage(tripErrorCode(err)));
      });
  }, [canRead, isMountedRef]);

  const period = monthPeriod(month);

  const loadSummary = useCallback(async () => {
    const range = monthPeriod(month);
    if (!canRead || !company || !range) return;
    setLoading(true);
    setError('');
    try {
      const result = await fetchTripSummary({
        company, from: range.from, to: range.to, by
      });
      if (!isMountedRef.current) return;
      setSummary(result);
    } catch (err) {
      if (isMountedRef.current) {
        setSummary(null);
        setError(errorMessage(tripErrorCode(err)));
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [canRead, company, month, by, isMountedRef]);

  useEffect(() => {
    setBusNo(null);
    setRoute(null);
    loadSummary();
  }, [loadSummary]);

  const days = useMemo(() => (summary ? daysOf(summary.from, summary.to) : []), [summary]);
  const factory = useMemo(
    () => (summary ? factoryTable(summary.trips, summary.vehicles) : null),
    [summary]
  );
  const vehicle = useMemo(
    () => (summary && factory && busNo
      ? vehicleTable(summary.trips, busNo, days, factory.routes)
      : null),
    [summary, factory, busNo, days]
  );
  const rounds = useMemo(
    () => (summary && busNo && route ? roundTable(summary.trips, busNo, route, days) : null),
    [summary, busNo, route, days]
  );
  const bus = factory && busNo ? factory.buses.find((item) => item.busNo === busNo) : null;

  const openBus = (next) => {
    setBusNo(next);
    setRoute(null);
  };

  let sheetTitle = `ตารางสรุปเที่ยวรถรับ-ส่งพนักงาน ${company}`;
  if (rounds) sheetTitle = `รอบเวลา · ${route}`;
  else if (vehicle) sheetTitle = `ตารางแสดงเที่ยวของพนักงานขับรถ ${company}`;
  const hasRoutes = Boolean(factory && factory.routes.length);
  const driversText = vehicle && vehicle.drivers.length
    ? vehicle.drivers.map(personText).join(', ')
    : '-';

  /** The table on screen as an export sheet (2026-12-16): only the level being looked at. */
  const exportSheet = () => {
    let level = 'factory';
    let table = factory;
    if (rounds) {
      level = 'round';
      table = rounds;
    } else if (vehicle) {
      level = 'vehicle';
      table = vehicle;
    }
    const facts = vehicle ? [`พนักงานขับรถ ${driversText}`, `ทะเบียน ${plateText(bus)}`, `เบอร์รถ ${busNo}`] : [];
    return summarySheet({
      level,
      table,
      company,
      title: sheetTitle,
      periodText: `รอบวันที่ ${periodLabel(summary.from, summary.to)}`
        + `${summary.by === 'shift' ? ' (นับตามวันกะ)' : ''}`,
      facts,
      logoUrl: factoryLogoPath(company),
      fileName: ['สรุปเที่ยววิ่ง', company, busNo, route, summary.from.slice(0, 7)].filter(Boolean).join('-')
    });
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      await downloadSheetExcel(exportSheet());
    } catch (err) {
      if (isMountedRef.current) setError('ส่งออก Excel ไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      if (isMountedRef.current) setExporting(false);
    }
  };

  let sheet = null;
  if (rounds) {
    sheet = (
      <RoundSheet
        table={rounds}
        onOpenCell={(round, day, cellTrips) => setCell({ round, day, trips: cellTrips })}
      />
    );
  } else if (vehicle) {
    sheet = <VehicleSheet table={vehicle} onOpenRoute={setRoute} />;
  } else if (factory) {
    sheet = <FactorySheet table={factory} onOpenBus={openBus} />;
  }

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
        />

        {profileReady && !canRead && (
          <Box mt={2}>
            <Alert severity="warning">
              บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ (ต้องมีสิทธิ์ trip.read)
            </Alert>
          </Box>
        )}

        {canRead && (
          <>
            <Card className={classes.filters}>
              <TextField
                select
                label="บริษัท"
                variant="outlined"
                size="small"
                className={classes.factory}
                value={companies.includes(company) ? company : ''}
                onChange={(event) => setCompany(event.target.value)}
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
              <TextField
                type="month"
                label="รอบ (เดือน)"
                variant="outlined"
                size="small"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                InputLabelProps={{ shrink: true }}
                inputProps={{ max: currentMonth(bangkokToday()) }}
              />
              <CountModeToggle value={by} onChange={setBy} disabled={loading} />
              <Button
                variant="outlined"
                color="primary"
                onClick={loadSummary}
                disabled={loading || !company || !period}
              >
                โหลดใหม่
              </Button>
              <Typography className={classes.muted}>
                นับเฉพาะเที่ยวที่ยืนยันแล้ว (คนขับสแกน หรือ OP ยืนยันแทน)
                {' · เที่ยวที่ OP ตัดไม่นับ'}
                {by === 'shift' ? ' · วันกะ: รอบออกก่อน 12:00 นับเป็นของวันก่อนหน้า' : ''}
              </Typography>
            </Card>

            {error && (
              <Box mt={2}><Alert severity="error">{error}</Alert></Box>
            )}

            {summary && (
              <Breadcrumbs className={classes.breadcrumbs}>
                {busNo ? (
                  <Link component="button" variant="body2" onClick={() => openBus(null)}>
                    ทั้งโรง
                  </Link>
                ) : <Typography variant="body2" color="textPrimary">ทั้งโรง</Typography>}
                {busNo && route && (
                  <Link component="button" variant="body2" onClick={() => setRoute(null)}>
                    {busNo}
                  </Link>
                )}
                {busNo && !route && (
                  <Typography variant="body2" color="textPrimary">{busNo}</Typography>
                )}
                {route && <Typography variant="body2" color="textPrimary">{route}</Typography>}
              </Breadcrumbs>
            )}

            <Card className={classes.sheet}>
              {loading && (
                <div className={classes.empty}><CircularProgress size={28} /></div>
              )}
              {!loading && !summary && !error && (
                <div className={classes.empty}>
                  <Typography className={classes.muted}>เลือกบริษัทและเดือน</Typography>
                </div>
              )}
              {!loading && summary && (
                <>
                  <div className={classes.sheetHead}>
                    <div className={classes.sheetTop}>
                      <Typography variant="h5">{sheetTitle}</Typography>
                      {hasRoutes && (
                        <div>
                          <Button variant="outlined" size="small" onClick={() => printSheet(exportSheet())}>
                            ส่งออก PDF
                          </Button>
                          <Button variant="outlined" size="small" onClick={exportExcel} disabled={exporting}>
                            {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className={classes.sheetFacts}>
                      <Typography variant="body2">
                        {`รอบวันที่ ${periodLabel(summary.from, summary.to)}`}
                      </Typography>
                      {vehicle && (
                        <>
                          <Typography variant="body2">{`พนักงานขับรถ ${driversText}`}</Typography>
                          <Typography variant="body2">{`ทะเบียน ${plateText(bus)}`}</Typography>
                          <Typography variant="body2">{`เบอร์รถ ${busNo}`}</Typography>
                        </>
                      )}
                    </div>
                    {summary.vehicles === null && (
                      <Typography className={classes.muted}>
                        อ่านรายชื่อรถทั้งโรงไม่ได้ตอนนี้ แสดงเฉพาะรถที่มีรอบ
                      </Typography>
                    )}
                  </div>
                  {hasRoutes ? sheet : (
                    <div className={classes.empty}>
                      <Typography className={classes.muted}>ไม่มีรอบวิ่งในเดือนนี้</Typography>
                    </div>
                  )}
                </>
              )}
            </Card>

            <Dialog open={cell !== null} onClose={() => setCell(null)} fullWidth maxWidth="sm">
              {cell && (
                <>
                  <DialogTitle>
                    {`${busNo} · ${route} · ${cell.round.label} · วันที่ ${cell.day.day}`}
                  </DialogTitle>
                  <DialogContent>
                    {cell.trips.map((trip, index) => (
                      // a fixed list, never reordered
                      // eslint-disable-next-line react/no-array-index-key
                      <Typography key={index} gutterBottom>
                        {tripDetail(trip)}
                      </Typography>
                    ))}
                  </DialogContent>
                  <DialogActions>
                    <Button onClick={() => setCell(null)} color="primary">ปิด</Button>
                  </DialogActions>
                </>
              )}
            </Dialog>
          </>
        )}
      </Container>
    </Page>
  );
}

TripSummaryView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType,
    sectionTitle: PropTypes.string,
    title: PropTypes.string
  }).isRequired
};

export default TripSummaryView;
