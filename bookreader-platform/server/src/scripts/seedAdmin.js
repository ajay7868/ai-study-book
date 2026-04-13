const { connectForScript, disconnectScript } = require('./scriptMongo');
const Admin = require('../models/Admin');

const seedAdmin = async () => {
  try {
    // Get credentials from env (never hardcode)
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME || 'Super Admin';

    if (!email || !password) {
      console.error('Error: ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment.');
      console.error('Example: ADMIN_EMAIL=admin@yoursite.com ADMIN_PASSWORD=YourSecurePass123 npm run seed:admin');
      process.exit(1);
    }

    if (password.length < 8) {
      console.error('Error: ADMIN_PASSWORD must be at least 8 characters.');
      process.exit(1);
    }

    await connectForScript();

    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      console.log(`Admin with email ${email} already exists.`);
      await disconnectScript();
      process.exit(0);
    }

    await Admin.create({
      email,
      password,
      name,
      role: 'superadmin',
    });

    console.log('Admin created successfully');
    console.log(`Email: ${email}`);
    console.log('Password: [set via ADMIN_PASSWORD env var]');
    await disconnectScript();
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error.message);
    try {
      await disconnectScript();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
};

seedAdmin();
