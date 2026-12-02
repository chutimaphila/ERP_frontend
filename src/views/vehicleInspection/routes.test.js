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

describe('Vehicle Inspection preview routes', () => {
  it('registers the temporary preview only in development', () => {
    const routes = loadRoutesForEnvironment('development');

    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('/app/vehicle-inspection/preview');
    expect(routes[0].exact).toBe(true);
    expect(routes[0].component).toBeDefined();
  });

  it.each(['production', 'test', 'development-server-other'])(
    'does not register the preview for NODE_ENV=%s',
    (environment) => {
      expect(loadRoutesForEnvironment(environment)).toEqual([]);
    }
  );
});
