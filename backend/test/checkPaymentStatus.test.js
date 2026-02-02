const { app } = require('@azure/functions');

// Mock @azure/functions
jest.mock('@azure/functions', () => ({
  app: {
    http: jest.fn()
  }
}));

describe('checkPaymentStatus Function', () => {
  let handler;

  beforeAll(() => {
    jest.resetModules();
    jest.isolateModules(() => {
        require('../dist/functions/checkPaymentStatus');
    });
    
    // Require the compiled JS which now exports the handler
    const mod = require('../dist/functions/checkPaymentStatus');
    handler = mod.checkPaymentStatusHandler;
    
    if (!handler) {
        throw new Error('Handler not found in exported module: ' + JSON.stringify(Object.keys(mod)));
    }
  });

  test('should return PENDING or SUCCESS structure for authorized user', async () => {
    // 1. Create a fake valid JWT token
    const payload = JSON.stringify({
        sub: 'staff-123',
        outletId: '00000000-0000-0000-0000-000000000000', // Valid UUID format
        role: 'manager',
        name: 'Test Manager',
        exp: Math.floor(Date.now() / 1000) + 3600 // Expires in 1 hour
    });
    const token = `header.${Buffer.from(payload).toString('base64')}.signature`;

    // 2. Mock Request with URL and Auth Header
    const mockRequest = {
        url: 'http://localhost/api/checkPaymentStatus?orderId=ORDER-123',
        headers: {
            get: jest.fn((name) => {
                if (name === 'Authorization') return `Bearer ${token}`;
                return null;
            })
        }
    };
    
    // 3. Mock Context
    const mockContext = {
        error: jest.fn(),
        log: jest.fn()
    };

    const response = await handler(mockRequest, mockContext);

    if (response.status !== 200) {
        console.log('Valid Auth Test Failed. Response:', JSON.stringify(response, null, 2));
    }

    expect(response.status).toBe(200);
    expect(response.jsonBody).toHaveProperty('orderId', 'ORDER-123');
    expect(['SUCCESS', 'PENDING']).toContain(response.jsonBody.status);
  });

  test('should return 401 if missing authorization', async () => {
      const mockRequest = {
          url: 'http://localhost/api/checkPaymentStatus?orderId=ORDER-123',
          headers: {
              get: jest.fn().mockReturnValue(null) // No auth header
          }
      };
      const mockContext = { error: jest.fn() };

      const response = await handler(mockRequest, mockContext);
      
      expect(response.status).toBe(401);
  });
});
