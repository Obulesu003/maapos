try {
    const mod = require('./dist/functions/checkPaymentStatus');
    console.log('Exports:', mod);
    console.log('Keys:', Object.keys(mod));
    
    // Check if we can find the handler
    const { app } = require('@azure/functions'); // This usually requires install.
    // If running in node directly, @azure/functions might fail if not mocked or not available in this context 
    // BUT we are just checking require.
    
} catch (e) {
    console.error('Error requiring:', e);
}
