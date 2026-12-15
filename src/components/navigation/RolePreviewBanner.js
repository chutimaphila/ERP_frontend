import React from 'react';
import {
  Box,
  Button,
  Typography,
  makeStyles
} from '@material-ui/core';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';

const useStyles = makeStyles((theme) => ({
  root: {
    flex: '0 0 auto',
    padding: theme.spacing(1, 2),
    backgroundColor: '#fff7e0',
    borderBottom: '1px solid #f0d28a'
  },
  text: {
    minWidth: 0,
    overflowWrap: 'anywhere'
  }
}));

function RolePreviewBanner() {
  const classes = useStyles();
  const { isPreviewActive, previewProfile, exitPreview } = useNavigationPreview();

  if (!isPreviewActive || !previewProfile) return null;

  return (
    <Box
      className={classes.root}
      display="flex"
      alignItems="center"
      justifyContent="space-between"
      gridGap={16}
      role="status"
      aria-live="polite"
    >
      <Typography className={classes.text} variant="body2">
        <strong>Preview Mode:</strong>
        {' '}
        {previewProfile.role}
        {' / '}
        {previewProfile.posit}
        {' · '}
        <strong>Actual Role:</strong>
        {' '}
        AdminIT
      </Typography>
      <Button color="secondary" onClick={exitPreview} size="small">
        Exit Preview
      </Button>
    </Box>
  );
}

export default RolePreviewBanner;
