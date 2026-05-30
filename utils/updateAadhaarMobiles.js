/**
 * Update Aadhaar Mobile Numbers
 * Bulk-updates mobile_number for all Aadhaar records in MongoDB.
 *
 * Usage:
 *   node utils/updateAadhaarMobiles.js --single=9876543210
 *   node utils/updateAadhaarMobiles.js --start=9000000000
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Aadhaar = require('../models/Aadhaar');

const VALID_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

const getArgValue = (key) => {
  const arg = process.argv.find((item) => item.startsWith(`--${key}=`));
  return arg ? arg.split('=')[1]?.trim() : undefined;
};

const singleMobile = getArgValue('single');
const startMobile = getArgValue('start') || '9000000000';

if (singleMobile && !VALID_MOBILE_REGEX.test(singleMobile)) {
  console.error('❌ Invalid --single mobile number. Use a valid 10-digit Indian mobile starting from 6-9.');
  process.exit(1);
}

if (!singleMobile && !VALID_MOBILE_REGEX.test(startMobile)) {
  console.error('❌ Invalid --start mobile number. Use a valid 10-digit Indian mobile starting from 6-9.');
  process.exit(1);
}

const updateMobiles = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const records = await Aadhaar.find({}).sort({ aadhaar_no: 1 });

    if (!records.length) {
      console.log('⚠️  No Aadhaar records found to update.');
      await mongoose.connection.close();
      process.exit(0);
    }

    let updated = 0;
    let nextMobile = BigInt(startMobile);

    for (const record of records) {
      const mobileToSet = singleMobile || nextMobile.toString();

      if (!VALID_MOBILE_REGEX.test(mobileToSet)) {
        throw new Error(`Generated invalid mobile number: ${mobileToSet}`);
      }

      await Aadhaar.updateOne(
        { _id: record._id },
        { $set: { mobile_number: mobileToSet } }
      );

      console.log(`✅ ${record.aadhaar_no}: ${record.mobile_number} → ${mobileToSet}`);
      updated++;

      if (!singleMobile) {
        nextMobile += 1n;
      }
    }

    console.log(`\n✅ Successfully updated ${updated} Aadhaar records.`);
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating Aadhaar mobile numbers:', error.message);
    process.exit(1);
  }
};

updateMobiles();
