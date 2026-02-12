import { db, staff, outlets } from './src/database/db';
import { eq } from 'drizzle-orm';

async function checkDatabase() {
  try {
    console.log('✅ Connected to database\n');

    // Check outlets
    const allOutlets = await db.select().from(outlets);
    console.log(`📍 Outlets found: ${allOutlets.length}`);
    allOutlets.forEach(o => console.log(`  - ${o.name} (${o.id})`));

    // Check staff
    const allStaff = await db.select().from(staff);
    console.log(`\n👥 Staff found: ${allStaff.length}`);
    allStaff.forEach(s => console.log(`  - ${s.name} | Phone: ${s.phone} | Role: ${s.role} | Outlet: ${s.outletId} | Active: ${s.isActive}`));

    // Check for our specific test users
    const adminUser = await db.select().from(staff).where(eq(staff.phone, 'ufc2026'));
    const staffUser = await db.select().from(staff).where(eq(staff.phone, 'staff'));

    console.log('\n🔍 Specific User Check:');
    console.log(`Admin (ufc2026): ${adminUser.length > 0 ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    if (adminUser.length > 0) {
      console.log(`  - Outlet ID: ${adminUser[0].outletId}`);
      console.log(`  - Active: ${adminUser[0].isActive}`);
      console.log(`  - PIN starts with $2b: ${adminUser[0].pin?.startsWith('$2b')}`);
      console.log(`  - Role: ${adminUser[0].role}`);
    }

    console.log(`Staff (staff): ${staffUser.length > 0 ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    if (staffUser.length > 0) {
      console.log(`  - Outlet ID: ${staffUser[0].outletId}`);
      console.log(`  - Active: ${staffUser[0].isActive}`);
      console.log(`  - PIN starts with $2b: ${staffUser[0].pin?.startsWith('$2b')}`);
      console.log(`  - Role: ${staffUser[0].role}`);
    }

    // Test login logic
    console.log('\n🔐 Testing Login Logic:');
    const testOutletId = '11111111-1111-1111-1111-111111111111';
    const testUser = await db
      .select()
      .from(staff)
      .where(eq(staff.phone, 'ufc2026'))
      .limit(1);

    if (testUser.length > 0) {
      console.log(`Found user: ${testUser[0].name}`);
      console.log(`User outlet ID: ${testUser[0].outletId}`);
      console.log(`Looking for outlet ID: ${testOutletId}`);
      console.log(`Outlet IDs match: ${testUser[0].outletId === testOutletId ? '✅ YES' : '❌ NO'}`);
    }

    process.exit(0);

  } catch (error) {
    console.error('❌ Database Error:', error);
    process.exit(1);
  }
}

checkDatabase();
