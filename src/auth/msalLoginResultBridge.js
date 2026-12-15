import { EventType, InteractionType } from '@azure/msal-browser';
import { IS_DEVELOPMENT } from 'src/config';

let pendingResult = null;
const listeners = new Set();
let callbackId = null;

export function registerMsalLoginResultBridge(instance) {
  if (callbackId || !instance) return;
  callbackId = instance.addEventCallback((message) => {
    const isLoginSuccess = message.eventType === EventType.LOGIN_SUCCESS;
    const isRedirectTokenSuccess = message.eventType === EventType.ACQUIRE_TOKEN_SUCCESS
      && message.interactionType === InteractionType.Redirect;
    if ((!isLoginSuccess && !isRedirectTokenSuccess) || !message.payload) return;
    pendingResult = message.payload;
    if (IS_DEVELOPMENT) {
      // eslint-disable-next-line no-console
      console.info('[SAFE-OP] MSAL authentication result received', {
        eventType: message.eventType
      });
    }
    listeners.forEach((listener) => listener(pendingResult));
    if (listeners.size) pendingResult = null;
  });
  if (IS_DEVELOPMENT) {
    // eslint-disable-next-line no-console
    console.info('[SAFE-OP] MSAL login event listener registered');
  }
}

export function subscribeToMsalLoginResult(listener) {
  listeners.add(listener);
  if (pendingResult) {
    listener(pendingResult);
    pendingResult = null;
  }
  return () => listeners.delete(listener);
}
