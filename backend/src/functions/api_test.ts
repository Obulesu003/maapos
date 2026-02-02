import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';

app.http('api', {
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    authLevel: 'anonymous',
    route: '{*segments}',
    handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
        context.log(`[Test] ${request.method} ${request.url}`);
        return {
            status: 200,
            jsonBody: {
                status: 'ready',
                message: 'Minimal registration test working',
                url: request.url
            }
        };
    }
});
