import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { makeStyles } from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'grid',
    gridTemplateColumns: '220px 1fr 320px',
    border: '1px solid #94A3B8',
    [theme.breakpoints.down('sm')]: { gridTemplateColumns: '1fr' }
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(1, 1.5),
    minHeight: 60
  },
  logo: {
    borderRight: '1px solid #94A3B8',
    '& img': { maxWidth: '100%', maxHeight: 46, display: 'block' }
  },
  name: { fontSize: 22, fontWeight: 800, color: theme.palette.primary.main },
  title: { fontWeight: 700, fontSize: 16, textAlign: 'center' },
  date: {
    borderLeft: '1px solid #94A3B8',
    fontWeight: 700,
    fontSize: 18,
    textDecoration: 'underline'
  }
}));

/**
 * The paper sheet's header (2026-12-16, from the SOLSTICE trip sheet): the factory logo, the
 * sheet's title, the date. A factory without a logo shows its name.
 */
function SheetHeader({
  company, logoUrl, title, dateText
}) {
  const classes = useStyles();
  const [broken, setBroken] = useState(false);
  return (
    <div className={classes.root}>
      <div className={`${classes.cell} ${classes.logo}`}>
        {logoUrl && !broken
          ? <img src={logoUrl} alt={company} onError={() => setBroken(true)} />
          : <span className={classes.name}>{company}</span>}
      </div>
      <div className={`${classes.cell} ${classes.title}`}>{title}</div>
      <div className={`${classes.cell} ${classes.date}`}>{dateText}</div>
    </div>
  );
}

SheetHeader.propTypes = {
  company: PropTypes.string.isRequired,
  logoUrl: PropTypes.string,
  title: PropTypes.string.isRequired,
  dateText: PropTypes.string.isRequired
};

SheetHeader.defaultProps = { logoUrl: null };

export default SheetHeader;
