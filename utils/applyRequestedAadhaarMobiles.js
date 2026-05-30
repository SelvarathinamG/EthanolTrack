require('dotenv').config();
const mongoose = require('mongoose');
const Aadhaar = require('../models/Aadhaar');

const targetMobiles = [
  '9025624338',
  '9025624338',
  '9025624338',
  '9025624338',
  '9025624338',
  '9363332124',
  '9363332124',
  '8300914404',
  '8300914404',
  '8300914404'
];

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const records = await Aadhaar.find({}).sort({ aadhaar_no: 1 }).limit(10);

    if (records.length < 10) {
      throw new Error('Need at least 10 Aadhaar records to apply mapping');
    }

    for (let i = 0; i < 10; i++) {
      await Aadhaar.updateOne(
        { _id: records[i]._id },
        { $set: { mobile_number: targetMobiles[i] } }
      );
      console.log(`${i + 1}. ${records[i].aadhaar_no} -> ${targetMobiles[i]}`);
    }

    console.log('Updated first 10 Aadhaar records with requested mobile mapping.');
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
};

run();
