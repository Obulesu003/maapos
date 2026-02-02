import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import expressApp from '../server';
const { azureFunctionHandler } = require('@codegenie/serverless-express');

/**
 * Azure Functions V4 to Express Bridge
 * Uses @codegenie/serverless-express for robust V4 support
 */
app.http('api', {
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    authLevel: 'anonymous',
    route: '{*segments}',
    handler: azureFunctionHandler(expressApp)
});
