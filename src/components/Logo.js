import React from 'react';
import { getPublicAssetPath } from 'src/config';

function Logo(props) {
  return <img alt="K-PATT" src={getPublicAssetPath('static/K-PATT-logo.svg')} {...props} />;
}

export default Logo;
