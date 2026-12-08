import mongoose from "mongoose";

const connectDB = async () => {
  console.log("Database connected successfully")
  return mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
};

export default connectDB;
