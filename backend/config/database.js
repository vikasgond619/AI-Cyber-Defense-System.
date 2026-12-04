// const mongoose = require('mongoose');
// const logger = require('./logger');

// const connectDB = async () => {
//   try {
//     const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ai-cyber-defense', {
//       useNewUrlParser: true,
//       useUnifiedTopology: true,
//     });

//     logger.info(`✅ MongoDB Connected: ${conn.connection.host}`);

//     mongoose.connection.on('error', (err) => {
//       logger.error(`MongoDB connection error: ${err}`);
//     });

//     mongoose.connection.on('disconnected', () => {
//       logger.warn('MongoDB disconnected. Attempting to reconnect...');
//     });

//   } catch (error) {
//     logger.error(`MongoDB connection failed: ${error.message}`);
//     if (require.main === module || (!process.env.VERCEL && !process.env.NOW_REGION)) {
//       process.exit(1);
//     }
//   }
// };

// module.exports = connectDB;





const mongoose = require('mongoose');
const logger = require('./logger');
const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error('MONGODB_URI not found in .env file');
    }

    const conn = await mongoose.connect(mongoURI);

    logger.info(`MongoDB Connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
      logger.error(`MongoDB connection error: ${err}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

  } catch (error) {
    logger.error(`MongoDB connection failed: ${error.message}`);

    if (require.main === module || 
        (!process.env.VERCEL && !process.env.NOW_REGION)) {
      process.exit(1);
    }
  }
};

module.exports = connectDB;