/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { useLocation } from 'react-router';
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  NavigationPreviewProvider,
  useNavigationPreview
} from 'src/context/NavigationPreviewContext';
import NavBar from './index';

jest.mock('src/components/Logo', () => () => null);
jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
jest.mock('./NavItem', () => ({ href, title }) => <a href={href}>{title}</a>);
jest.mock('react-perfect-scrollbar', () => ({ children }) => <div>{children}</div>);
jest.mock('@material-ui/core', () => {
  const mockReact = jest.requireActual('react');
  const passthrough = ({ children }) => mockReact.createElement('div', null, children);
  return {
    Box: passthrough,
    Collapse: ({ children, in: isOpen }) => (isOpen ? passthrough({ children }) : null),
    Divider: () => null,
    Drawer: passthrough,
    Hidden: passthrough,
    IconButton: ({ children, onClick, 'aria-expanded': expanded }) => (
      mockReact.createElement('button', { onClick, 'aria-expanded': expanded }, children)
    ),
    List: passthrough,
    ListSubheader: passthrough,
    Typography: passthrough,
    makeStyles: () => () => ({})
  };
});

let pageMountCount = 0;
let previewPermissions = [];

// only NOTIFICATION and the own department are open at first; the others open one by one
const expandAll = (container) => {
  const next = () => container.querySelector('button[aria-expanded="false"]');
  while (next()) next().click();
};

function PreviewNavigationActions() {
  const { applyPreview, exitPreview } = useNavigationPreview();
  return (
    <>
      {KNOWN_OFFICE_ROLES.map((role) => (
        <button
          key={role}
          type="button"
          data-preview-role={role}
          onClick={() => applyPreview(role, 'Senoir', previewPermissions)}
        >
          Apply
          {' '}
          {role}
          {' '}
          preview
        </button>
      ))}
      <button type="button" data-preview-exit onClick={exitPreview}>Exit preview</button>
      <CurrentRouteProbe />
    </>
  );
}

function CurrentRouteProbe() {
  const location = useLocation();
  return <span data-current-route>{location.pathname}</span>;
}

function PageLifecycleProbe() {
  React.useEffect(() => { pageMountCount += 1; }, []);
  return <span data-page-lifecycle="preserved">Current page state</span>;
}

describe('ERP navigation rendering', () => {
  let container;

  beforeEach(() => {
    useNavigationProfile.mockReturnValue({
      user: { role: 'AdminHR', posit: 'Manager' },
      profileReady: true
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('opens with only NOTIFICATION expanded', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(Array.from(container.querySelectorAll('a[href^="/app/"]')).map((link) => link.getAttribute('href')))
      .toEqual(['/app/notifications', '/app/notifications']); // phone and desktop drawer
    expect(container.textContent).toContain('MASTER DATA');
  });

  it('opens the own department too, and a click closes it', () => {
    useNavigationProfile.mockReturnValue({
      user: { role: 'Account', permissions: ['payment_request.use', 'trip_compare.read', 'conduct.read'] }, profileReady: true
    });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const links = (path) => container.querySelectorAll(`a[href="${path}"]`).length;
    expect(links('/app/account/payment-requests')).toBe(2); // phone and desktop drawer
    expect(links('/app/operation-control/trip-compare')).toBe(2);
    expect(links('/app/operation-control/conduct')).toBe(0); // another department stays closed
    Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'ACCOUNT').click();
    expect(links('/app/account/payment-requests')).toBe(0);
  });

  it('shows the role-mapped department and approved shared menu entries', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expandAll(container);
    const navigationPaths = Array.from(container.querySelectorAll('a'))
      .map((link) => link.getAttribute('href'))
      .filter((path) => path.startsWith('/app/'));
    expect(navigationPaths.filter((path) => path === '/app/master-data/drivers')).toHaveLength(2);
    // + the notification center overview, open to every signed-in role
    expect(new Set(navigationPaths).size).toBe(3);
    expect(container.textContent).toContain('MASTER DATA');
    expect(container.textContent).not.toContain('DOCUMENT SERVICES');
    expect(container.textContent).not.toContain('KPI MANAGEMENT');
    expect(container.textContent).not.toContain('HR & GA');
    expect(container.textContent).not.toContain('OPERATION CONTROL');
    expect(container.textContent).not.toContain('MAINTENANCE');
    expect(container.textContent).not.toContain('SAFETY');
    expect(container.textContent).not.toContain('MANAGING DIRECTOR');
    expect(navigationPaths).not.toContain('/app/hr-ga/fuel');
    expect(navigationPaths).not.toContain('/app/kpi-management/evaluations');
    expect(navigationPaths).not.toContain('/app/kpi-management/criteria');
    expect(navigationPaths).toHaveLength(6);
  });

  it('hides HR & GA for Admin and AdminHR without fuel.read', () => {
    ['Admin', 'AdminHR'].forEach((role) => {
      useNavigationProfile.mockReturnValue({ user: { role }, profileReady: true });
      ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
      expect(container.textContent).not.toContain('HR & GA');
      expect(container.querySelectorAll('a[href="/app/hr-ga/fuel"]')).toHaveLength(0);
      ReactDOM.unmountComponentAtNode(container);
    });
  });

  it('shows all configured sections and menu entries to AdminIT', () => {
    // vehicle-inspection, employee-information and fuel-management are gated by permissions
    // that AdminIT holds in the backend policy
    useNavigationProfile.mockReturnValue({
      user: { role: 'AdminIT', permissions: ['vehicle_inspection.read', 'employee.read', 'fuel.read', 'payment_request.use', 'payment_dashboard.use', 'payment_budget.write', 'payee.read'] },
      profileReady: true
    });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expandAll(container);
    const navigationPaths = Array.from(container.querySelectorAll('a'))
      .map((link) => link.getAttribute('href'))
      .filter((path) => path.startsWith('/app/'));

    expect(new Set(navigationPaths)).toHaveProperty('size', 21);
    expect(navigationPaths).toHaveLength(50); // two drawers; ใบเบิกเงิน closes five sections
    [
      'NOTIFICATION', 'MASTER DATA', 'ACCOUNT', 'HR & GA',
      'OPERATION CONTROL', 'MAINTENANCE', 'SAFETY', 'MANAGING DIRECTOR'
    ].forEach((sectionTitle) => expect(container.textContent).toContain(sectionTitle));
    expect(navigationPaths).toContain('/app/kpi/evaluation');
    expect(navigationPaths).toContain('/app/kpi/criteria');
  });

  it('removes AdminIT-only menu visibility when the profile changes or logs out', () => {
    useNavigationProfile.mockReturnValue({ user: { role: 'AdminIT' }, profileReady: true });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelectorAll('a[href="/app/kpi/evaluation"]')).toHaveLength(2);

    useNavigationProfile.mockReturnValue({
      user: { role: 'Admin', posit: 'Staff' },
      profileReady: true
    });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.textContent).not.toContain('HR & GA');
    expect(container.textContent).not.toContain('OPERATION CONTROL');
    expect(container.querySelectorAll('a[href="/app/kpi/evaluation"]')).toHaveLength(0);

    useNavigationProfile.mockReturnValue({ user: null, profileReady: false });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.textContent).not.toContain('HR & GA');
    expect(container.textContent).not.toContain('OPERATION CONTROL');
    expect(container.querySelectorAll('a[href="/app/kpi/evaluation"]')).toHaveLength(0);
  });

  it('resolves preview navigation through the existing policy and restores AdminIT menus on exit', () => {
    useNavigationProfile.mockReturnValue({
      user: { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' },
      profileReady: true
    });
    ReactDOM.render(
      <MemoryRouter>
        <NavigationPreviewProvider>
          <PreviewNavigationActions />
          <NavBar />
        </NavigationPreviewProvider>
      </MemoryRouter>,
      container
    );

    expect(container.textContent).toContain('MANAGING DIRECTOR');
    expect(container.querySelector('[data-current-route]').textContent).toBe('/');
    container.querySelector('[data-preview-role="Operation"]').click();
    expect(container.textContent).toContain('OPERATION CONTROL');
    expect(container.textContent).not.toContain('MANAGING DIRECTOR');
    expect(container.querySelector('[data-current-route]').textContent).toBe('/');

    container.querySelector('[data-preview-exit]').click();
    expect(container.textContent).toContain('MANAGING DIRECTOR');
    expect(container.textContent).toContain('OPERATION CONTROL');
  });

  it('shows the menus a previewed role gets by permission', () => {
    previewPermissions = ['payment_request.use', 'payee.read'];
    useNavigationProfile.mockReturnValue({
      user: {
        id: 'actual-admin', role: 'AdminIT', posit: 'Manager', permissions: ['fuel.read']
      },
      profileReady: true
    });
    ReactDOM.render(
      <MemoryRouter>
        <NavigationPreviewProvider>
          <PreviewNavigationActions />
          <NavBar />
        </NavigationPreviewProvider>
      </MemoryRouter>,
      container
    );
    container.querySelector('[data-preview-role="Account"]').click();
    previewPermissions = [];
    expandAll(container);
    expect(container.querySelector('a[href="/app/account/payment-requests"]')).not.toBeNull();
    expect(container.querySelector('a[href="/app/account/payees"]')).not.toBeNull();
    expect(container.textContent).not.toContain('น้ำมัน'); // AdminIT's own permission
  });

  it('keeps the current page mounted while preview navigation changes', () => {
    pageMountCount = 0;
    useNavigationProfile.mockReturnValue({
      user: { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' },
      profileReady: true
    });
    act(() => {
      ReactDOM.render(
        <MemoryRouter>
          <NavigationPreviewProvider>
            <PreviewNavigationActions />
            <PageLifecycleProbe />
            <NavBar />
          </NavigationPreviewProvider>
        </MemoryRouter>,
        container
      );
    });
    expect(pageMountCount).toBe(1);

    act(() => container.querySelector('[data-preview-role="Safety"]').click());
    expect(pageMountCount).toBe(1);
    expect(container.querySelector('[data-page-lifecycle="preserved"]')).not.toBeNull();
  });

  it('matches each supported preview role to its configured menu count', () => {
    const expectedMenuCounts = {
      Account: 3,
      Operation: 4,
      Marketing: 3,
      Maintenance: 3,
      Admin: 3,
      AdminHR: 3,
      'Managing Director': 4,
      Safety: 3,
      // previewed without permissions here, so permission-gated items
      // (vehicle inspection, employee information, fuel, dashboard) stay hidden
      // DOCUMENT SERVICES stays out of the sidebar
      AdminIT: 10
    };
    useNavigationProfile.mockReturnValue({
      user: { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' },
      profileReady: true
    });
    ReactDOM.render(
      <MemoryRouter>
        <NavigationPreviewProvider>
          <PreviewNavigationActions />
          <NavBar />
        </NavigationPreviewProvider>
      </MemoryRouter>,
      container
    );

    Object.keys(expectedMenuCounts).forEach((role) => {
      container.querySelector(`[data-preview-role="${role}"]`).click();
      expandAll(container);
      const paths = Array.from(container.querySelectorAll('a'))
        .map((link) => link.getAttribute('href'))
        .filter((path) => path.startsWith('/app/'));
      expect(new Set(paths).size).toBe(expectedMenuCounts[role]);
      expect(container.querySelector('[data-current-route]').textContent).toBe('/');
    });
  });

  it('hides department sections while profile is loading or role is unknown', () => {
    useNavigationProfile.mockReturnValue({
      user: { role: 'AdminHR' },
      profileReady: false
    });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.textContent).not.toContain('HR & GA');

    useNavigationProfile.mockReturnValue({ user: { role: 'unmapped' }, profileReady: true });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.textContent).not.toContain('HR & GA');
    expect(container.textContent).not.toContain('DOCUMENT SERVICES');
  });

  it('collapses a section without hiding links in other sections', () => {
    useNavigationProfile.mockReturnValue({ user: { role: 'Operation' }, profileReady: true });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expandAll(container);
    const masterSectionToggle = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('MASTER DATA'));

    masterSectionToggle.click();

    expect(container.querySelectorAll('a[href="/app/master-data/employees"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/document-services/center"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/operation-control/booking"]')).toHaveLength(2);
  });

  it('collapses a department section without hiding shared navigation links', () => {
    useNavigationProfile.mockReturnValue({ user: { role: 'Operation' }, profileReady: true });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expandAll(container);
    const operationSectionToggle = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('OPERATION CONTROL'));

    operationSectionToggle.click();

    expect(container.querySelectorAll('a[href="/app/operation-control/booking"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/master-data/drivers"]')).toHaveLength(2);
  });
});
