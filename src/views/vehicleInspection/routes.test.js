/* global describe, expect, it, jest */

const loadRoutesForEnvironment = (environment) => {
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = environment;
  jest.resetModules();

  try {
    return jest.requireActual('./routes').default;
  } finally {
    process.env.NODE_ENV = originalNodeEnv;
    jest.resetModules();
  }
};

describe('Vehicle Inspection routes', () => {
  it('uses the persisted workflow as the home and keeps dev-only previews separate', () => {
    const routes = loadRoutesForEnvironment('development');

    expect(routes).toHaveLength(21);
    expect(routes[0].path).toBe('/app/vehicle-inspection');
    expect(routes[0].exact).toBe(true);
    expect(routes[0].guard).toBeDefined();
    expect(routes[0].component).toBeDefined();
    expect(routes.map((route) => route.path)).toEqual([
      '/app/vehicle-inspection',
      '/app/vehicle-inspection/plans/:planId',
      '/app/vehicle-inspection/rounds/:roundId/inspect',
      '/app/vehicle-inspection/registrations',
      '/app/vehicle-inspection/registrations/:registrationId',
      '/app/vehicle-inspection/corrections',
      '/app/vehicle-inspection/daily-checks',
      '/app/vehicle-inspection/corrections/:inspectionId',
      '/app/notifications',
      '/app/notifications/vehicle-registrations',
      '/app/notifications/vehicle-inspection-plan',
      '/app/notifications/vehicle-corrections',
      '/app/vehicle-inspection/history',
      '/app/vehicle-inspection/history/cycles/:cycleId/factories/:factoryId',
      '/app/vehicle-inspection/history/factories/:code/rounds/:roundId',
      '/app/vehicle-inspection/history/:inspectionId/edit',
      '/app/vehicle-inspection/history/:inspectionId',
      '/app/vehicle-inspection/documents',
      '/app/vehicle-inspection/lookup',
      '/app/vehicle-inspection/preview',
      '/app/vehicle-inspection/workflow-preview'
    ]);
    routes.slice(0, 15).forEach((route) => {
      expect(route.exact).toBe(true);
      // the notification center is open to every signed-in role
      if (route.path !== '/app/notifications') expect(route.guard).toBeDefined();
      expect(route.component).toBeDefined();
    });
    expect(routes.some((route) => route.path.includes('lookup-preview'))).toBe(false);
  });

  it.each(['production', 'test', 'development-server-other'])(
    'registers the official and history routes, but no synthetic preview routes for NODE_ENV=%s',
    (environment) => {
      const routes = loadRoutesForEnvironment(environment);
      expect(routes).toHaveLength(18);
      expect(routes[0].path).toBe('/app/vehicle-inspection');
      expect(routes.map((route) => route.path)).toEqual([
        '/app/vehicle-inspection',
        '/app/vehicle-inspection/plans/:planId',
        '/app/vehicle-inspection/rounds/:roundId/inspect',
        '/app/vehicle-inspection/registrations',
        '/app/vehicle-inspection/registrations/:registrationId',
        '/app/vehicle-inspection/corrections',
        '/app/vehicle-inspection/daily-checks',
        '/app/vehicle-inspection/corrections/:inspectionId',
        '/app/notifications',
        '/app/notifications/vehicle-registrations',
        '/app/notifications/vehicle-inspection-plan',
        '/app/notifications/vehicle-corrections',
        '/app/vehicle-inspection/history',
        '/app/vehicle-inspection/history/cycles/:cycleId/factories/:factoryId',
        '/app/vehicle-inspection/history/factories/:code/rounds/:roundId',
        '/app/vehicle-inspection/history/:inspectionId/edit',
        '/app/vehicle-inspection/history/:inspectionId',
        '/app/vehicle-inspection/documents'
      ]);
      routes.forEach((route) => {
        if (route.path !== '/app/notifications') expect(route.guard).toBeDefined();
        expect(route.component).toBeDefined();
      });
    }
  );
});
