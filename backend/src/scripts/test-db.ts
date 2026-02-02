const { Client } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env.production') });

const config = {
  host: process.env.POSTGRES_HOST,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: 'postgres', // Try default DB
  port: 5432,
  ssl: { rejectUnauthorized: true },
};

console.log('Testing connection to:', config.host);
console.log('User:', config.user);

const client = new Client(config);

client.connect()
  .then(() => {
    console.log('✅ Connection Successful!');
    return client.query('SELECT NOW()');
  })
  .then((res: any) => {
    console.log('Time:', res.rows[0]);
    return client.end();
  })
  .catch((err: any) => {
    console.error('❌ Connection Failed:', err.message);
    if (err.code) console.error('Code:', err.code);
    if (err.routine) console.error('Routine:', err.routine);
    console.error('Full Error:', err);
  });
