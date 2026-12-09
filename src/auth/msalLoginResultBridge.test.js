/* global describe, expect, it, jest */
import { EventType } from '@azure/msal-browser';
import {
  registerMsalLoginResultBridge,
  subscribeToMsalLoginResult
} from './msalLoginResultBridge';

describe('MSAL login result bridge', () => {
  it('queues LOGIN_SUCCESS received before the auth context subscribes', () => {
    let eventCallback;
    const instance = {
      addEventCallback: jest.fn((callback) => {
        eventCallback = callback;
        return 'synthetic-callback-id';
      })
    };
    const result = { uniqueId: 'synthetic-login-result' };

    registerMsalLoginResultBridge(instance);
    eventCallback({ eventType: EventType.LOGIN_SUCCESS, payload: result });

    const listener = jest.fn();
    const unsubscribe = subscribeToMsalLoginResult(listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(result);
    unsubscribe();
  });
});
