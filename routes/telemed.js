import express from 'express';
import { getAllImages, getImageById, createImage, updateImage, deleteImage, getImagesByPatientId } from '../controllers/imageStorage/imageStorage.controller.js';

import { getAllPatients, getPatientById, createPatient, updatePatient,deletePatient } from '../controllers/patients/patient.controller.js';

import { getAllDiseases, getDiseaseByCode, createDisease, updateDisease, deleteDisease } from '../controllers/diseases/disease.controller.js';

const router = express.Router();
router.get('/images', getAllImages);
router.get('/images/:id', getImageById);   // Lấy ảnh theo id
router.get('/images/patient/:id_patient', getImagesByPatientId); // Thêm dòng này
router.post('/images', createImage);               // Tạo mới ảnh
router.put('/images/:id', updateImage);            // Cập nhật ảnh
router.delete('/images/:id', deleteImage);         // Xóa ảnh
// Bệnh nhân
router.get('/patients', getAllPatients);                     // Lấy tất cả bệnh nhân
router.get('/patients/:id_patient', getPatientById);         // Lấy thông tin
router.post('/patients', createPatient);                     // Tạo mới bệnh nhân
router.put('/patients/:id_patient', updatePatient);         // Cập nhật thông tin bệnh nhân
router.delete('/patients/:id_patient', deletePatient);         // Xóa ảnh


// Bệnh tật
router.get('/diseases', getAllDiseases);                     // Lấy tất cả bệnh
router.get('/diseases/:code', getDiseaseByCode);            // Lấy bệnh theo code
router.post('/diseases', createDisease);                    // Tạo mới bệnh
router.put('/diseases/:code', updateDisease);               // Cập nhật bệnh
router.delete('/diseases/:code', deleteDisease);            // Xóa bệnh

export default router;