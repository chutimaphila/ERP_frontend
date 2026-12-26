import { makeStyles } from '@material-ui/core';

/** Layout shared by the inspection record pages; same look as the booking page, phone first. */
export default makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5) }
  },
  filters: { padding: theme.spacing(2), margin: theme.spacing(2, 0) },
  // button rows: right on wide screens, left on phones (child margins: flex gap does not render)
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    '& > *': { marginRight: theme.spacing(1), marginTop: theme.spacing(1) },
    [theme.breakpoints.down('xs')]: { justifyContent: 'flex-start' }
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: theme.spacing(1),
    '& > *': { marginRight: theme.spacing(1), marginTop: theme.spacing(1) }
  },
  menuItem: { whiteSpace: 'normal' },
  // export buttons under the filters
  exports: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: theme.spacing(2),
    '& > * + *': { marginLeft: theme.spacing(1) },
    [theme.breakpoints.down('xs')]: { '& > *': { flex: '1 1 0' } }
  },
  // the same buttons beside a search field; below it on phones
  searchRow: {
    display: 'flex',
    alignItems: 'center',
    '& > $exports': { flexShrink: 0, margin: theme.spacing(0, 0, 0, 2) },
    [theme.breakpoints.down('xs')]: {
      display: 'block',
      '& > $exports': { margin: theme.spacing(2, 0, 0) }
    }
  },
  docCode: { whiteSpace: 'nowrap' },
  // record card: the left edge carries the status colour, buttons of a row line up at the bottom
  record: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    padding: theme.spacing(2),
    borderRadius: 12,
    borderLeft: '5px solid'
  },
  recordChip: { flexShrink: 0, marginLeft: theme.spacing(1) },
  recordFacts: { marginTop: theme.spacing(1) },
  recordBody: {
    flexGrow: 1,
    margin: theme.spacing(1.5, 0),
    '& ul': { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5) }
  }
}));
