const bcrypt = require('bcrypt');

// Test the hashes from the seed script
const adminHash = '$2b$10$yqypzkziXI3ays9GDukoOujm1J4yRERfeiGMhuEKpRfQcSfaKFKIC';
const staffHash = '$2b$10$kggAj.pmajxsLGt.H6zWoOWJbBfQxY7Evv5EEjZS66JI5Rpehxks6';

const adminPin = '9519511108';
const staffPin = '112233';

console.log('Testing bcrypt hashes...\n');

bcrypt.compare(adminPin, adminHash).then(result => {
  console.log(`Admin PIN (${adminPin}) vs Hash: ${result ? '✅ MATCH' : '❌ NO MATCH'}`);
});

bcrypt.compare(staffPin, staffHash).then(result => {
  console.log(`Staff PIN (${staffPin}) vs Hash: ${result ? '✅ MATCH' : '❌ NO MATCH'}`);
});

// Generate correct hashes
console.log('\nGenerating correct hashes...\n');

bcrypt.hash(adminPin, 10).then(hash => {
  console.log(`Correct hash for admin PIN (${adminPin}):`);
  console.log(hash);
});

bcrypt.hash(staffPin, 10).then(hash => {
  console.log(`\nCorrect hash for staff PIN (${staffPin}):`);
  console.log(hash);
});
