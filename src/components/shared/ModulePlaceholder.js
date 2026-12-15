import React from 'react';
import PropTypes from 'prop-types';
import Box from '@material-ui/core/Box';
import { makeStyles } from '@material-ui/core/styles';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: 320,
    marginTop: theme.spacing(3),
    border: '1px solid #D9E4EB',
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('xs')]: {
      minHeight: 240,
      marginTop: theme.spacing(2)
    }
  }
}));

function ModulePlaceholder({ title }) {
  const classes = useStyles();

  return (
    <Box
      aria-label={`พื้นที่เนื้อหา ${title}`}
      className={classes.root}
      role="region"
    />
  );
}

ModulePlaceholder.propTypes = {
  title: PropTypes.string.isRequired
};

export default ModulePlaceholder;
