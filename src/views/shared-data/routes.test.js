/* global afterEach, describe, expect, it */
import React from 'react';
import ReactDOM from 'react-dom';
import {
  MemoryRouter, Route, Switch, useLocation
} from 'react-router-dom';
import EmployeePermissionGuard from 'src/components/EmployeePermissionGuard';
import sharedDataRoutes from './routes';

function LocationProbe() {
  const location = useLocation();
  return <span data-location={`${location.pathname}${location.search}${location.hash}`} />;
}

function renderLegacyRoute(initialEntry) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const legacyRoutes = sharedDataRoutes.filter(({ path }) => path.startsWith('/app/safety'));

  ReactDOM.render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Switch>
        {legacyRoutes.map(({ path, exact, component: Component }) => (
          <Route key={path} path={path} exact={exact} component={Component} />
        ))}
        <Route component={LocationProbe} />
      </Switch>
    </MemoryRouter>,
    container
  );

  return container;
}

describe('Driver Information routes', () => {
  let containers = [];

  afterEach(() => {
    containers.forEach((container) => {
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
    });
    containers = [];
  });

  it('registers list and detail pages under Master Data', () => {
    expect(sharedDataRoutes.map(({ path }) => path)).toEqual([
      '/app/safety',
      '/app/safety/drivers/:code',
      '/app/safety/drivers',
      '/app/master-data/vehicles/new',
      '/app/master-data/vehicles/:id/edit',
      '/app/master-data/vehicles/:id',
      '/app/master-data/vehicles',
      '/app/master-data/resigned-employees',
      '/app/master-data/deleted-vehicles',
      '/app/master-data/drivers',
      '/app/master-data/drivers/new',
      '/app/master-data/drivers/:code/edit',
      '/app/master-data/drivers/:code',
      '/app/master-data/employees',
      '/app/master-data/employees/new',
      '/app/master-data/employees/:code/edit',
      '/app/master-data/employees/:code'
    ]);
  });

  it('guards the company employee pages with the employee permission guard', () => {
    const employeeRoutes = sharedDataRoutes.filter(({ path }) => path.startsWith('/app/master-data/employees'));
    expect(employeeRoutes).toHaveLength(4);
    expect(employeeRoutes.every(({ guard }) => guard === EmployeePermissionGuard)).toBe(true);
  });

  it('redirects the legacy list URL and preserves search and hash', () => {
    const container = renderLegacyRoute('/app/safety/drivers?query=active#results');
    containers.push(container);

    expect(container.querySelector('[data-location]').getAttribute('data-location'))
      .toBe('/app/master-data/drivers?query=active#results');
  });

  it('redirects a legacy detail URL to the matching new detail URL', () => {
    const container = renderLegacyRoute('/app/safety/drivers/driver-123?tab=files#history');
    containers.push(container);

    expect(container.querySelector('[data-location]').getAttribute('data-location'))
      .toBe('/app/master-data/drivers/driver-123?tab=files#history');
  });
});
