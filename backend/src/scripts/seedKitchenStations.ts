import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load Environment Variables
const envProdPath = path.join(__dirname, '../../.env.production');
if (fs.existsSync(envProdPath)) {
    dotenv.config({ path: envProdPath });
    console.log(`✅ Loaded .env.production`);
} else {
    dotenv.config();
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

async function seedKitchenStations() {
  console.log('🍳 Starting kitchen stations seed...');
  console.log(`🔌 DB Config: Host=${process.env.POSTGRES_HOST}, User=${process.env.POSTGRES_USER}`);

  // Load DB
  const { db, kitchenStations } = require('../database/db');

  // Define default kitchen stations
  const defaultStations = [
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      outletId: OUTLET_ID,
      name: 'Grill',
      emoji: '🔥',
      displayOrder: 1,
      targetTatMinutes: 15,
      isActive: true,
    },
    {
      id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      outletId: OUTLET_ID,
      name: 'Fryer',
      emoji: '🍟',
      displayOrder: 2,
      targetTatMinutes: 10,
      isActive: true,
    },
    {
      id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      outletId: OUTLET_ID,
      name: 'Salad',
      emoji: '🥗',
      displayOrder: 3,
      targetTatMinutes: 5,
      isActive: true,
    },
    {
      id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
      outletId: OUTLET_ID,
      name: 'Drinks',
      emoji: '🍹',
      displayOrder: 4,
      targetTatMinutes: 3,
      isActive: true,
    },
    {
      id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
      outletId: OUTLET_ID,
      name: 'Expo',
      emoji: '✅',
      displayOrder: 5,
      targetTatMinutes: 2,
      isActive: true,
    },
  ];

  console.log('Creating default kitchen stations...');

  for (const station of defaultStations) {
    await db.insert(kitchenStations).values(station).onConflictDoNothing();
    console.log(`✅ Station created: ${station.emoji} ${station.name}`);
  }

  console.log('🍳 Kitchen stations seed completed successfully.');
  process.exit(0);
}

seedKitchenStations().catch((err) => {
  console.error('❌ Kitchen stations seed failed:', err);
  process.exit(1);
});
