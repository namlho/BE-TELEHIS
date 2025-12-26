import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export default async function authMiddleware(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.status(401).json({ message: 'Chưa đăng nhập' });

    const token = authHeader.split(' ')[1]; // Lấy phần sau "Bearer "
    if (!token) return res.status(401).json({ message: 'Chưa đăng nhập' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key');
        const user = await prisma.users.findUnique({
            where: { id: decoded.id },
            include: { roles: true }
        });
        if (!user) return res.status(401).json({ message: 'Chưa đăng nhập' });
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Chưa đăng nhập' });
    }
}