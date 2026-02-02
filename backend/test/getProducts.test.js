const { app } = require('@azure/functions');
// Requires moved to inside test or handled by mocks

// Mock @azure/functions
jest.mock('@azure/functions', () => ({
  app: {
    http: jest.fn()
  }
}));

describe('getProducts Function', () => {
  let handler;

  beforeAll(() => {
    // Manually require the compiled file
    jest.isolateModules(() => {
        // Mock dependencies BEFORE require
        jest.doMock('../src/database/db', () => ({
            db: {
                select: jest.fn().mockReturnThis(),
                from: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                orderBy: jest.fn().mockResolvedValue([
                    { id: 1, name: 'Veg Burger (Real)', price: 100 }
                ])
            },
            products: {
                id: {}, name: {}, price: {}, categoryId: {}, isVeg: {}, isAvailable: {}, kitchenStation: {}, imageUrl: {}, sortOrder: {}
            }
        }));
    });

    const mod = require('../dist/functions/getProducts');
    handler = mod.getProductsHandler;
  });

  test('should return 200 and a list of products', async () => {
    const mockRequest = {};
    const mockContext = {};

    const response = await handler(mockRequest, mockContext);

    expect(response.status).toBe(200);
    expect(response.headers['Content-Type']).toBe('application/json');
    expect(Array.isArray(response.jsonBody)).toBe(true);
    expect(response.jsonBody.length).toBeGreaterThan(0);
    expect(response.jsonBody[0]).toHaveProperty('name', 'Veg Burger (Real)');
  });
});
