import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// 1. Load Environment Variables BEFORE importing DB
// Prioritize .env.production if explicitly requested or if .env is missing
const envProdPath = path.join(__dirname, '../../.env.production');
if (fs.existsSync(envProdPath)) {
    dotenv.config({ path: envProdPath });
    console.log(`✅ Loaded .env.production`);
} else {
    dotenv.config(); // Try default
}

// Try loading local.settings.json if .env didn't provide enough (Azure Functions style)
const localSettingsPath = path.join(__dirname, '../../local.settings.json');
if (fs.existsSync(localSettingsPath)) {
  try {
    const settings = JSON.parse(fs.readFileSync(localSettingsPath, 'utf8'));
    if (settings.Values) {
      Object.assign(process.env, settings.Values);
    }
  } catch (e) {
    console.warn('⚠️ Could not parse local.settings.json', e);
  }
}

const OUTLET_ID = '11111111-1111-1111-1111-111111111111';

async function seed() {
  console.log('🌱 Starting seed...');
  console.log(`🔌 DB Config: Host=${process.env.POSTGRES_HOST}, User=${process.env.POSTGRES_USER}`);

  // 2. Load DB (using require to ensure headers are loaded)
  const { db, outlets, staff, products, categories, ingredients, recipes } = require('../database/db');


  // 1. Create Outlet
  console.log('Creating Outlet...');
  await db.insert(outlets).values({
    id: OUTLET_ID,
    name: 'Maa Restaurant Main',
    address: '123 Main St',
    phone: '9999999999',
  }).onConflictDoNothing();

  // 2. Create Users
  const saltRounds = 10;
  
  // Staff (Waiter)
  const staffPass = await bcrypt.hash('@12345678Ab', saltRounds);
  await db.insert(staff).values({
    name: 'Staff Member',
    phone: '7995474572',
    pin: staffPass,
    role: 'waiter',
    outletId: OUTLET_ID,
    isActive: true,
  }).onConflictDoUpdate({
    target: staff.phone,
    set: { pin: staffPass, isActive: true } 
  });
  console.log('✅ Staff user seeded: 7995474572');

  // Admin
  const adminPass = await bcrypt.hash('@ccesseR831', saltRounds);
  await db.insert(staff).values({
    name: 'Admin User',
    phone: '9606309213',
    pin: adminPass, 
    role: 'admin',
    outletId: OUTLET_ID,
    isActive: true,
  }).onConflictDoUpdate({
    target: staff.phone,
    set: { pin: adminPass, isActive: true }
  });
  console.log('✅ Admin user seeded: 9606309213');

  // 3. Create Sample Categories
  const catId = '22222222-2222-2222-2222-222222222222';
  await db.insert(categories).values({
    id: catId,
    outletId: OUTLET_ID,
    name: 'Burgers',
  }).onConflictDoNothing();

  // 4. Create Sample Product
  const prodId = '33333333-3333-3333-3333-333333333333';
  await db.insert(products).values({
    id: prodId,
    outletId: OUTLET_ID,
    categoryId: catId,
    name: 'Veg Burger (Real)',
    price: '150.00',
    isVeg: true,
  }).onConflictDoNothing();

  // 5. Create Sample Ingredient
  const ingId = '44444444-4444-4444-4444-444444444444';
  await db.insert(ingredients).values({
    id: ingId,
    outletId: OUTLET_ID,
    name: 'Burger Bun',
    unit: 'pieces',
    currentStock: '100.000',
  }).onConflictDoNothing();

  console.log('🌱 Seed completed successfully.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
