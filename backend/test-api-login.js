const https = require('https');

const testLogin = (phone, pin) => {
  const data = JSON.stringify({
    phone: phone,
    pin: pin,
    outletId: '11111111-1111-1111-1111-111111111111'
  });

  const options = {
    hostname: 'maapos.azurewebsites.net',
    port: 443,
    path: '/api/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': data.length
    }
  };

  console.log(`\n🔐 Testing login for: ${phone}`);
  console.log(`PIN: ${pin}`);
  console.log(`Outlet ID: 11111111-1111-1111-1111-111111111111`);
  console.log(`URL: https://${options.hostname}${options.path}\n`);

  const req = https.request(options, (res) => {
    let responseData = '';

    res.on('data', (chunk) => {
      responseData += chunk;
    });

    res.on('end', () => {
      console.log(`Status Code: ${res.statusCode}`);
      console.log(`Response:`, responseData);
      try {
        const json = JSON.parse(responseData);
        console.log(`Parsed:`, JSON.stringify(json, null, 2));
      } catch (e) {
        // Not JSON
      }
      console.log('\n' + '='.repeat(60) + '\n');
    });
  });

  req.on('error', (error) => {
    console.error(`❌ Error:`, error.message);
  });

  req.write(data);
  req.end();
};

// Test admin login
testLogin('ufc2026', '9519511108');

// Wait a bit, then test staff login
setTimeout(() => {
  testLogin('staff', '112233');
}, 2000);
