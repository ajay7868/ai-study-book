require('dotenv').config();
const mongoose = require('mongoose');
const Admin = require('../models/Admin');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const existingAdmin = await Admin.findOne({ email: 'admin@bookreader.com' });

    if (existingAdmin) {
      console.log('Admin already exists');
      process.exit(0);
    }

    await Admin.create({
      email: 'admin@bookreader.com',
      password: 'admin123456',
      name: 'Super Admin',
      role: 'superadmin',
    });

    console.log('Admin created successfully');
    console.log('Email: admin@bookreader.com');
    console.log('Password: admin123456');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error.message);
    process.exit(1);
  }
};

seedAdmin();
