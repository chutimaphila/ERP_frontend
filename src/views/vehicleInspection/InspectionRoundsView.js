import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import AddIcon from '@material-ui/icons/Add';
import Page from 'src/components/Page';
import {
  createInspectionRound,
  createRoundTitle,
  getBuddhistYear,
  listInspectionRounds
} from './inspectionRoundService';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing(2), flexWrap: 'wrap'
  },
  controls: {
    display: 'flex', alignItems: 'center', gap: theme.spacing(1), flexWrap: 'wrap'
  },
  roundCard: { height: '100%', border: `1px solid ${theme.palette.divider}`, borderRadius: theme.spacing(1) },
  roundTitle: { overflowWrap: 'anywhere' },
  previewLabel: {
    color: theme.palette.warning.dark,
    fontWeight: theme.typography.fontWeightMedium
  },
  action: { minHeight: 44 },
  remarks: { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }
}));

function InspectionRoundsView({ onSelectRound }) {
  const classes = useStyles();
  const currentYear = getBuddhistYear();
  const years = useMemo(
    () => [currentYear + 1, currentYear, currentYear - 1, currentYear - 2],
    [currentYear]
  );
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [rounds, setRounds] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [roundNumber, setRoundNumber] = useState('1');
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');

  const refreshRounds = async () => {
    setRounds(await listInspectionRounds(selectedYear));
  };

  useEffect(() => {
    let active = true;
    listInspectionRounds(selectedYear).then((items) => {
      if (active) setRounds(items);
    });
    return () => { active = false; };
  }, [selectedYear]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setFormError('');
    try {
      await createInspectionRound({
        year: selectedYear,
        roundNumber: Number(roundNumber),
        remarks
      });
      await refreshRounds();
      setDialogOpen(false);
      setRoundNumber('1');
      setRemarks('');
    } catch (error) {
      setFormError(error.code === 'DUPLICATE_ROUND'
        ? 'มีรอบตรวจหมายเลขนี้ในปีที่เลือกแล้ว'
        : 'ไม่สามารถสร้างรอบตรวจตัวอย่างได้');
    }
  };

  return (
    <Page className={classes.root} title="ตรวจเช็คยานพาหนะ">
      <Box px={{ xs: 2, sm: 3 }}>
        <Box className={classes.header} mb={2}>
          <Box minWidth={0}>
            <Typography variant="h3" color="textPrimary">ตรวจเช็คยานพาหนะ</Typography>
            <Typography color="textSecondary">จัดการรอบตรวจและเริ่ม workflow ตรวจยานพาหนะ</Typography>
          </Box>
          <Box className={classes.controls}>
            <TextField
              select
              label="ปี พ.ศ."
              variant="outlined"
              value={selectedYear}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              inputProps={{ 'aria-label': 'เลือกปี พ.ศ.' }}
            >
              {years.map((year) => <MenuItem value={year} key={year}>{year}</MenuItem>)}
            </TextField>
            <Button
              className={classes.action}
              color="primary"
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                const availableRound = [1, 2, 3].find((number) => !rounds.some((round) => (
                  round.year === selectedYear && round.roundNumber === number
                )));
                setRoundNumber(String(availableRound || 1));
                setRemarks('');
                setFormError('');
                setDialogOpen(true);
              }}
            >
              สร้างรอบการตรวจ
            </Button>
          </Box>
        </Box>

        <Typography className={classes.previewLabel} variant="caption" display="block" gutterBottom>
          Development preview: รายการรอบตรวจเป็นข้อมูลจำลองในหน่วยความจำ ไม่ได้บันทึกลงฐานข้อมูล
        </Typography>

        {rounds.length === 0 ? (
          <Card>
            <CardContent>
              <Typography color="textSecondary">ยังไม่มีรอบตรวจในปีที่เลือก</Typography>
            </CardContent>
          </Card>
        ) : (
          <Grid container spacing={2}>
            {rounds.map((round) => (
              <Grid item xs={12} sm={6} lg={4} key={round.id}>
                <Card className={classes.roundCard}>
                  <CardActionArea onClick={() => onSelectRound(round)} aria-label={`เปิด ${round.title}`}>
                    <CardContent>
                      <Typography className={classes.roundTitle} variant="h5" gutterBottom>
                        {round.title}
                      </Typography>
                      <Typography variant="body2" color="textSecondary" gutterBottom>
                        สถานะ: เปิดรับการตรวจ
                      </Typography>
                      {round.remarks && (
                        <Typography className={classes.remarks} variant="body2" color="textSecondary">
                          หมายเหตุ:
                          {' '}
                          {round.remarks}
                        </Typography>
                      )}
                      <Box mt={2}>
                        <Typography color="primary" variant="button">เข้าสู่รอบตรวจ →</Typography>
                      </Box>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <form onSubmit={handleCreate}>
          <DialogTitle>สร้างรอบการตรวจ (Development preview)</DialogTitle>
          <DialogContent>
            <TextField
              select
              fullWidth
              margin="normal"
              label="หมายเลขรอบตรวจ"
              value={roundNumber}
              onChange={(event) => setRoundNumber(event.target.value)}
            >
              {[1, 2, 3].map((number) => (
                <MenuItem value={String(number)} key={number}>{number}</MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              margin="normal"
              label="ชื่อรอบตรวจ"
              value={createRoundTitle(selectedYear, Number(roundNumber))}
              InputProps={{ readOnly: true }}
            />
            <TextField
              fullWidth
              multiline
              minRows={2}
              margin="normal"
              label="หมายเหตุ (ไม่บังคับ)"
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
            />
            {formError && <Typography color="error" role="alert">{formError}</Typography>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>ยกเลิก</Button>
            <Button type="submit" color="primary" variant="contained">สร้างรอบตรวจ</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Page>
  );
}

InspectionRoundsView.propTypes = { onSelectRound: PropTypes.func.isRequired };

export default InspectionRoundsView;
