/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  NavigationPreviewProvider,
  useNavigationPreview
} from './NavigationPreviewContext';

jest.mock('src/hooks/useNavigationProfile', () => jest.fn());

function PreviewStateProbe() {
  const {
    actualUser,
    canPreview,
    isPreviewActive,
    effectiveUser,
    applyPreview,
    exitPreview
  } = useNavigationPreview();

  return (
    <div>
      <span data-testid="actual-role">{actualUser ? actualUser.role : 'none'}</span>
      <span data-testid="actual-position">{actualUser ? actualUser.posit : 'none'}</span>
      <span data-testid="effective-role">{effectiveUser ? effectiveUser.role : 'none'}</span>
      <span data-testid="effective-position">{effectiveUser ? effectiveUser.posit : 'none'}</span>
      <span data-testid="effective-permissions">{((effectiveUser && effectiveUser.permissions) || []).join()}</span>
      <span data-testid="preview-status">{isPreviewActive ? 'active' : 'inactive'}</span>
      <span data-testid="can-preview">{canPreview ? 'yes' : 'no'}</span>
      <button type="button" onClick={() => applyPreview('Safety', 'Staff', ['driver.read'])}>Apply Safety</button>
      <button type="button" onClick={() => applyPreview('FakeRole', 'Staff', [])}>Apply Invalid Role</button>
      <button type="button" onClick={() => applyPreview('Safety', 'Staff')}>Apply Without Permissions</button>
      <button type="button" onClick={exitPreview}>Exit Preview</button>
    </div>
  );
}

function renderProvider(container) {
  act(() => {
    ReactDOM.render(
      <NavigationPreviewProvider><PreviewStateProbe /></NavigationPreviewProvider>,
      container
    );
  });
}

describe('NavigationPreviewContext', () => {
  let container;

  beforeEach(() => {
    useNavigationProfile.mockReturnValue({
      user: { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' },
      profileReady: true
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    act(() => ReactDOM.unmountComponentAtNode(container));
    container.remove();
  });

  it('keeps actual profile unchanged while applying and exiting a temporary preview', () => {
    const actualUser = { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' };
    useNavigationProfile.mockReturnValue({ user: actualUser, profileReady: true });
    renderProvider(container);

    act(() => container.querySelector('button').click());
    expect(container.querySelector('[data-testid="actual-role"]').textContent).toBe('AdminIT');
    expect(container.querySelector('[data-testid="actual-position"]').textContent).toBe('Manager');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('Safety');
    expect(container.querySelector('[data-testid="effective-position"]').textContent).toBe('Staff');
    expect(container.querySelector('[data-testid="effective-permissions"]').textContent).toBe('driver.read');
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('active');
    expect(actualUser).toEqual({ id: 'actual-admin', role: 'AdminIT', posit: 'Manager' });

    act(() => container.querySelectorAll('button')[3].click());
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('AdminIT');
  });

  it('rejects invalid roles and missing permissions and never activates preview for another role', () => {
    renderProvider(container);
    act(() => container.querySelectorAll('button')[1].click());
    act(() => container.querySelectorAll('button')[2].click());
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');

    useNavigationProfile.mockReturnValue({
      user: { id: 'regular-user', role: 'Safety', posit: 'Staff' },
      profileReady: true
    });
    renderProvider(container);
    act(() => container.querySelector('button').click());
    expect(container.querySelector('[data-testid="can-preview"]').textContent).toBe('no');
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('Safety');
  });

  it('clears preview immediately when the actual identity changes, role changes, or profile logs out', () => {
    renderProvider(container);
    act(() => container.querySelector('button').click());
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('active');

    useNavigationProfile.mockReturnValue({
      user: { id: 'other-admin', role: 'AdminIT', posit: 'Staff' },
      profileReady: true
    });
    renderProvider(container);
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('AdminIT');

    act(() => container.querySelector('button').click());
    useNavigationProfile.mockReturnValue({
      user: { id: 'other-admin', role: 'Operation', posit: 'Supervisor' },
      profileReady: true
    });
    renderProvider(container);
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('Operation');

    useNavigationProfile.mockReturnValue({ user: null, profileReady: false });
    renderProvider(container);
    expect(container.querySelector('[data-testid="can-preview"]').textContent).toBe('no');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('none');
  });

  it('does not retain preview state after the provider is remounted', () => {
    renderProvider(container);
    act(() => container.querySelector('button').click());
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('active');

    act(() => ReactDOM.unmountComponentAtNode(container));
    renderProvider(container);
    expect(container.querySelector('[data-testid="preview-status"]').textContent).toBe('inactive');
    expect(container.querySelector('[data-testid="effective-role"]').textContent).toBe('AdminIT');
  });
});
