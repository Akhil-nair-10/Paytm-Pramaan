import multer from 'multer'; import path from 'path'; import crypto from 'crypto'; import ApiError from '../utils/ApiError.js';
const storage=multer.diskStorage({destination:'uploads/',filename:(req,file,cb)=>cb(null,`${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)});
const allowed=['application/pdf','image/jpeg','image/png']; export const upload=multer({storage,limits:{fileSize:10*1024*1024},fileFilter:(req,file,cb)=>allowed.includes(file.mimetype)?cb(null,true):cb(new ApiError(400,'Only PDF, JPG, JPEG and PNG files are allowed'))});
