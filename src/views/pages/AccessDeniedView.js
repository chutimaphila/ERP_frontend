import React from 'react';
import {
  Box,
  Container,
  Typography,
  makeStyles
} from '@material-ui/core';
import Page from 'src/components/Page';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    padding: theme.spacing(8, 2)
  }
}));

export default function AccessDeniedView() {
  const classes = useStyles();
  return (
    <Page className={classes.root} title="Access denied">
      <Container maxWidth="sm">
        <Box textAlign="center" py={6}>
          <Typography variant="h4" gutterBottom>Access denied</Typography>
          <Typography color="textSecondary" paragraph>
            Your ERP account does not have permission to open Driver Information.
          </Typography>
        </Box>
      </Container>
    </Page>
  );
}
