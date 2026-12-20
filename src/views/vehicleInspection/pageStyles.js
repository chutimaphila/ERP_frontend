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
  menuItem: { whiteSpace: 'normal' }
}));
