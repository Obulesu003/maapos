const { app } = require('@azure/functions');

app.http('rootTest', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: async (request, context) => {
        return { body: 'Root Test Success' };
    }
});
