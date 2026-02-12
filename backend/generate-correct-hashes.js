const bcrypt = require('bcrypt');

const adminPin = '9999';
const staffPin = '1234';

console.log('Generating correct bcrypt hashes...\n');

Promise.all([
  bcrypt.hash(adminPin, 10),
  bcrypt.hash(staffPin, 10)
]).then(([adminHash, staffHash]) => {
  console.log(`✅ Admin PIN: ${adminPin}`);
  console.log(`   Hash: ${adminHash}\n`);

  console.log(`✅ Staff PIN: ${staffPin}`);
  console.log(`   Hash: ${staffHash}\n`);

  // Verify they work
  return Promise.all([
    bcrypt.compare(adminPin, adminHash),
    bcrypt.compare(staffPin, staffHash)
  ]).then(([adminMatch, staffMatch]) => {
    console.log('Verification:');
    console.log(`  Admin: ${adminMatch ? '✅ MATCH' : '❌ NO MATCH'}`);
    console.log(`  Staff: ${staffMatch ? '✅ MATCH' : '❌ NO MATCH'}`);
  });
});
