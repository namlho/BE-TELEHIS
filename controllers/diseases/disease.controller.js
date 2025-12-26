import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// Lấy tất cả bệnh
export const getAllDiseases = async (req, res) => {
    try {
        const diseases = await prisma.diseases.findMany({
            include: {
                patients: {
                    select: {
                        id_patient: true,
                        full_name: true,
                        dob: true,
                        gender: true
                    }
                }
            }
        });
        res.json(diseases);
    } catch (error) {
        res.status(500).json({ error: 'Lỗi lấy danh sách bệnh' });
    }
};

// Lấy bệnh theo code
export const getDiseaseByCode = async (req, res) => {
    const { code } = req.params;
    try {
        const disease = await prisma.diseases.findUnique({
            where: { code },
            include: {
                patients: {
                    select: {
                        id_patient: true,
                        full_name: true,
                        dob: true,
                        gender: true
                    }
                }
            }
        });
        if (!disease) return res.status(404).json({ error: 'Không tìm thấy bệnh' });
        res.json(disease);
    } catch (error) {
        res.status(500).json({ error: 'Lỗi lấy thông tin bệnh' });
    }
};

// Tạo mới bệnh
export const createDisease = async (req, res) => {
    const { code, name, category } = req.body;
    try {
        const newDisease = await prisma.diseases.create({
            data: { code, name, category }
        });
        res.status(201).json(newDisease);
    } catch (error) {
        res.status(500).json({ error: 'Lỗi tạo bệnh mới' });
    }
};

// Cập nhật bệnh
export const updateDisease = async (req, res) => {
    const { code } = req.params;
    const { name, category } = req.body;
    try {
        const updated = await prisma.diseases.update({
            where: { code },
            data: { name, category }
        });
        res.json(updated);
    } catch (error) {
        res.status(500).json({ error: 'Lỗi cập nhật bệnh' });
    }
};

// Xóa bệnh
export const deleteDisease = async (req, res) => {
    const { code } = req.params;
    try {
        await prisma.diseases.delete({ where: { code } });
        res.json({ message: 'Đã xóa bệnh' });
    } catch (error) {
        res.status(500).json({ error: 'Lỗi xóa bệnh' });
    }
};