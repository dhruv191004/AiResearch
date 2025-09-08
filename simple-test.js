import dotenv from 'dotenv';

dotenv.config();

console.log('Testing environment...');
console.log('Node.js version:', process.version);
console.log('NODE_ENV:', process.env.NODE_ENV || 'development');
console.log('MongoDB URI:', process.env.MONGODB_URI ? '✅ Set' : '❌ Not set');
console.log('Gemini API Key:', process.env.GEMINI_API_KEY ? '✅ Set' : '❌ Not set');
