import mongoose from 'mongoose';
const schema = new mongoose.Schema({userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',unique:true},summary:mongoose.Schema.Types.Mixed,lastCalculated:Date},{timestamps:true}); export default mongoose.model('FinancialProfile',schema);
