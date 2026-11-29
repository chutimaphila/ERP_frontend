import React, { useRef, useState } from 'react';
import { capitalCase } from 'change-case';
import {
  Badge,
  Box,
  Button,
  IconButton,
  Popover,
  SvgIcon,
  TextField,
  Tooltip,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Settings as SettingsIcon } from 'react-feather';
import useSettings from 'src/hooks/useSettings';
import { THEMES } from 'src/constants';

const useStyles = makeStyles((theme) => ({
  badge: {
    height: 10,
    width: 10,
    borderRadius: 5,
    marginTop: 10,
    marginRight: 5
  },
  popover: {
    width: 320,
    padding: theme.spacing(2)
  }
}));

function Settings() {
  const classes = useStyles();
  const ref = useRef(null);
  const { settings, saveSettings } = useSettings();
  const [isOpen, setOpen] = useState(false);
  const [values, setValues] = useState({
    theme: settings.theme === THEMES.UNICORN ? THEMES.ONE_DARK : settings.theme
  });

  const handleSave = () => {
    saveSettings({ theme: values.theme });
    setOpen(false);
  };

  return (
    <>
      <Tooltip title="Theme settings">
        <Badge color="secondary" variant="dot" classes={{ badge: classes.badge }}>
          <IconButton color="inherit" onClick={() => setOpen(true)} ref={ref} aria-label="Theme settings">
            <SvgIcon fontSize="small"><SettingsIcon /></SvgIcon>
          </IconButton>
        </Badge>
      </Tooltip>
      <Popover
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        classes={{ paper: classes.popover }}
        anchorEl={ref.current}
        onClose={() => setOpen(false)}
        open={isOpen}
      >
        <Typography variant="h4" color="textPrimary">Theme settings</Typography>
        <Box mt={2}>
          <TextField
            fullWidth
            label="Theme"
            name="theme"
            onChange={(event) => setValues(
              (current) => ({ ...current, theme: event.target.value })
            )}
            select
            SelectProps={{ native: true }}
            value={values.theme}
            variant="outlined"
          >
            {Object.keys(THEMES)
              .filter((theme) => theme !== 'UNICORN')
              .map((theme) => (
                <option key={theme} value={theme}>{capitalCase(theme)}</option>
              ))}
          </TextField>
        </Box>
        <Box mt={2}>
          <Button variant="contained" color="secondary" fullWidth onClick={handleSave}>
            Save Settings
          </Button>
        </Box>
      </Popover>
    </>
  );
}

export default Settings;
