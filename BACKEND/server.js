import dotenv from 'dotenv'; dotenv.config();
import app from './src/app.js'; import connectDB from './src/config/db.js';
const port = process.env.PORT || 5000;
connectDB().then(() => app.listen(port, () => console.log(`Pramaan API listening on ${port}`))).catch(err => { console.error('Database connection failed'); process.exit(1); });
