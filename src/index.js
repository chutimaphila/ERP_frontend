import 'react-app-polyfill/ie11';
import 'react-app-polyfill/stable';
import 'react-perfect-scrollbar/dist/css/styles.css';
import 'react-draft-wysiwyg/dist/react-draft-wysiwyg.css';
import 'react-quill/dist/quill.snow.css';
import 'nprogress/nprogress.css';
import './assets/css/prism.css';
import 'src/mixins/chartjs';
import 'src/mixins/prismjs';
import 'src/mock/loadDevelopmentMock';
import { enableES5 } from 'immer';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux';
import { MsalProvider } from '@azure/msal-react';
import * as serviceWorker from 'src/serviceWorker';
import { SettingsProvider } from 'src/context/SettingsContext';
import { configureStore } from 'src/store';
import { restoreSettings } from 'src/utils/settings';
import { msalConfigured, msalInstance } from 'src/auth/msalConfig';
import { registerMsalLoginResultBridge } from 'src/auth/msalLoginResultBridge';
import App from './App';

enableES5();

const store = configureStore();
const settings = restoreSettings();

if (msalConfigured) registerMsalLoginResultBridge(msalInstance);

const app = (
  <Provider store={store}>
    <SettingsProvider settings={settings}>
      <App />
    </SettingsProvider>
  </Provider>
);

ReactDOM.render(
  msalConfigured ? <MsalProvider instance={msalInstance}>{app}</MsalProvider> : app,
  document.getElementById('root')
);

serviceWorker.unregister();
