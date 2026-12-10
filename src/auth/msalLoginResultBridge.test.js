/* global describe, expect, it, jest */
import { EventType, InteractionType } from '@azure/msal-browser';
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

    const silentResult = { uniqueId: 'synthetic-silent-result' };
    eventCallback({
      eventType: EventType.ACQUIRE_TOKEN_SUCCESS,
      interactionType: InteractionType.Silent,
      payload: silentResult
    });
    const redirectResult = { uniqueId: 'synthetic-redirect-token-result' };
    eventCallback({
      eventType: EventType.ACQUIRE_TOKEN_SUCCESS,
      interactionType: InteractionType.Redirect,
      payload: redirectResult
    });

    const redirectListener = jest.fn();
    const unsubscribeRedirect = subscribeToMsalLoginResult(redirectListener);
    expect(redirectListener).toHaveBeenCalledTimes(1);
    expect(redirectListener).toHaveBeenCalledWith(redirectResult);
    unsubscribeRedirect();
  });
});
