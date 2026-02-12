const bcrypt = require('bcrypt');

// Test the FIXED credentials
const testPin = '9999';
const commonHash = '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

console.log('Testing FIXED credentials...\n');

// Test bcrypt
bcrypt.compare(testPin, commonHash).then(result => {
  console.log(`PIN '${testPin}' vs hash: ${result ? '✅ MATCH' : '❌ NO MATCH'}`);
});

// Test phone validation regex
const phoneRegex = /^\d{10}$/;
const validPhones = ['9519511108', '9876543210'];
const invalidPhones = ['ufc2026', 'staff'];

console.log('\n📱 Phone Validation:');
validPhones.forEach(phone => {
  console.log(`  ${phone}: ${phoneRegex.test(phone) ? '✅ VALID' : '❌ INVALID'}`);
});

console.log('\n❌ Invalid phones (old):');
invalidPhones.forEach(phone => {
  console.log(`  ${phone}: ${phoneRegex.test(phone) ? '✅ VALID' : '❌ INVALID'}`);
});

// Generate new hash for confirmation
bcrypt.hash('9999', 10).then(hash => {
  console.log(`\n🔐 Fresh hash for PIN '9999':`);
  console.log(hash);
  console.log('\n✅ Use the fixed SQL file: supabase-seed-fixed.sql');
});
