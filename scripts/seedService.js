const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Service = require('../models/Service');
const connectDB = require('../config/db');

dotenv.config();

const seedService = async () => {
  try {
    await connectDB();

    const service = new Service({
      title: 'Test Service',
      description: 'This is a test service for demonstration.',
      category: 'Technology',
      status: 'active',
      image_url: 'https://via.placeholder.com/300x200?text=Test+Service'
    });

    await service.save();
    console.log('Test service added');
    process.exit();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

seedService();