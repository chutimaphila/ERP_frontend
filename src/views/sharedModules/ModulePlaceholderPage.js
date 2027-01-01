import React from 'react';
import PropTypes from 'prop-types';
import {
  Container,
  makeStyles
} from '@material-ui/core';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import ModulePlaceholder from 'src/components/shared/ModulePlaceholder';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  }
}));

function ModulePlaceholderPage({ module }) {
  const classes = useStyles();

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="เมนูนี้อยู่ระหว่างพัฒนา"
        />
        <ModulePlaceholder title={module.title} />
      </Container>
    </Page>
  );
}

ModulePlaceholderPage.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default ModulePlaceholderPage;
