import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();
const imagesDir = path.join(process.cwd(), 'public', 'images');

// Hàm tạo thông tin bệnh nhân ngẫu nhiên
function randomPatientInfo(id_patient) {
    const names = ['Nguyễn Văn A', 'Trần Thị B', 'Lê Văn C', 'Phạm Thị D'];
    const genders = ['Nam', 'Nữ'];
    return {
        id_patient,
        full_name: names[Math.floor(Math.random() * names.length)],
        dob: new Date(1980 + Math.floor(Math.random() * 30), 0, 1),
        gender: genders[Math.floor(Math.random() * genders.length)],
        phone_number: '09' + Math.floor(10000000 + Math.random() * 89999999),
        address: 'TP Hồ Chí Minh'
    };
}

async function storeImages() {
    const files = fs.readdirSync(imagesDir);

    for (const file of files) {
        const id_patient = file.split('_')[0];
        const filePath = path.join(imagesDir, file);
        const fileData = fs.readFileSync(filePath);

        // Kiểm tra và tạo bệnh nhân nếu chưa có
        let patient = await prisma.patients.findUnique({ where: { id_patient } });
        if (!patient) {
            const info = randomPatientInfo(id_patient);
            patient = await prisma.patients.create({ data: info });
        }

        // Lưu từng ảnh là một bản ghi
        await prisma.image_storage.create({
            data: {
                id_patient,
                filename: file,
                file_data: fileData,
                image_type: 'jpg',
                description: 'Ảnh bệnh nhân',
                taken_at: new Date()
            },
        });
    }

    console.log('Đã lưu tất cả ảnh và bệnh nhân vào database!');
    await prisma.$disconnect();
}

storeImages();