const { drizzle } = require('drizzle-orm/postgres-js');
const postgres = require('postgres');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;

console.log('Database URL:', connectionString?.substring(0, 50) + '...\n');

async function checkDatabase() {
  try {
    const client = postgres(connectionString);
    const db = drizzle(client);

    console.log('✅ Connected to database\n');

    // Check outlets
    const outlets = await client`SELECT id, name FROM outlets`;
    console.log(`📍 Outlets found: ${outlets.length}`);
    outlets.forEach(o => console.log(`  - ${o.name} (${o.id})`));

    // Check staff
    const staff = await client`SELECT id, name, phone, outlet_id, role, is_active FROM staff`;
    console.log(`\n👥 Staff found: ${staff.length}`);
    staff.forEach(s => console.log(`  - ${s.name} | Phone: ${s.phone} | Role: ${s.role} | Outlet: ${s.outlet_id} | Active: ${s.is_active}`));

    // Check for our specific test users
    const adminUser = await client`SELECT * FROM staff WHERE phone = 'ufc2026'`;
    const staffUser = await client`SELECT * FROM staff WHERE phone = 'staff'`;

    console.log('\n🔍 Specific User Check:');
    console.log(`Admin (ufc2026): ${adminUser.length > 0 ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    if (adminUser.length > 0) {
      console.log(`  - Outlet ID: ${adminUser[0].outlet_id}`);
      console.log(`  - Active: ${adminUser[0].is_active}`);
      console.log(`  - PIN starts with $2b: ${adminUser[0].pin?.startsWith('$2b')}`);
    }

    console.log(`Staff (staff): ${staffUser.length > 0 ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    if (staffUser.length > 0) {
      console.log(`  - Outlet ID: ${staffUser[0].outlet_id}`);
      console.log(`  - Active: ${staffUser[0].is_active}`);
      console.log(`  - PIN starts with $2b: ${staffUser[0].pin?.startsWith('$2b')}`);
    }

    await client.end();

  } catch (error) {
    console.error('❌ Database Error:', error.message);
    process.exit(1);
  }
}

checkDatabase();
