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
  it('registers the official real API route and development-only mock preview', () => {
    const routes = loadRoutesForEnvironment('development');

    expect(routes).toHaveLength(3);
    expect(routes[0].path).toBe('/app/vehicle-inspection');
    expect(routes[0].exact).toBe(true);
    expect(routes[0].guard).toBeDefined();
    expect(routes[0].component).toBeDefined();
    expect(routes[1].path).toBe('/app/vehicle-inspection/preview');
    expect(routes[1].exact).toBe(true);
    expect(routes[1].component).toBeDefined();
    expect(routes[2].path).toBe('/app/vehicle-inspection/workflow-preview');
    expect(routes[2].exact).toBe(true);
    expect(routes[2].guard).toBeDefined();
    expect(routes[2].component).toBeDefined();
    expect(routes.some((route) => route.path.includes('lookup-preview'))).toBe(false);
  });

  it.each(['production', 'test', 'development-server-other'])(
    'registers only the official route for NODE_ENV=%s',
    (environment) => {
      const routes = loadRoutesForEnvironment(environment);
      expect(routes).toHaveLength(1);
      expect(routes[0].path).toBe('/app/vehicle-inspection');
      expect(routes[0].guard).toBeDefined();
    }
  );
});
