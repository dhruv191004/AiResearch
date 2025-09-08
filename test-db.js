import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

async function testConnection() {
    try {
        console.log('Attempting to connect to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('✅ Successfully connected to MongoDB!');
        
        // Test the Paper model
        const Paper = (await import('./models/Paper.js')).default;
        const count = await Paper.countDocuments();
        console.log(`📊 Total papers in database: ${count}`);
        
        process.exit(0);
    } catch (error) {
        console.error('❌ MongoDB connection error:', error.message);
        process.exit(1);
    }
}

testConnection();
