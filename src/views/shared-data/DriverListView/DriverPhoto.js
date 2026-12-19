import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Avatar, makeStyles } from '@material-ui/core';
import { getDriverProfileImage } from 'src/services/driverService';

// Portraits are cropped from the top so the head is not cut off.
const useStyles = makeStyles({ img: { objectPosition: 'center top' } });

// shortcut: one image request per visible row, no cache;
// add a shared cache if large pages feel slow.
function DriverPhoto({
  reference, registry, name, className
}) {
  const classes = useStyles();
  const [url, setUrl] = useState(null);

  useEffect(() => {
    setUrl(null);
    if (!reference) return undefined;
    let active = true;
    let objectUrl = null;
    getDriverProfileImage(reference, registry)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      // A missing or blocked photo falls back to the default avatar.
      .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reference, registry]);

  return (
    <Avatar
      className={className}
      classes={{ img: classes.img }}
      src={url || undefined}
      alt={name}
    />
  );
}

DriverPhoto.propTypes = {
  reference: PropTypes.string,
  registry: PropTypes.oneOf(['driver', 'employee']),
  name: PropTypes.string,
  className: PropTypes.string
};

DriverPhoto.defaultProps = {
  reference: null, registry: 'driver', name: '', className: undefined
};

export default DriverPhoto;
