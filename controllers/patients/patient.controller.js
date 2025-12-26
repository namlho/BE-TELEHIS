// patients.controller.js
// Controller cho Patients + Prisma (PostgreSQL)
// Yêu cầu: npm i @prisma/client
// Gợi ý: dùng kèm express-validator hoặc zod nếu muốn validate nâng cao.

import { PrismaClient } from '@prisma/client';
import { formatVN, toISOStringVN } from '../../utils/time.js';

const globalForPrisma = globalThis;
const prisma = globalForPrisma.__prisma || new PrismaClient();
if (!globalForPrisma.__prisma) globalForPrisma.__prisma = prisma;

/** Helper: trả lỗi chi tiết khi không phải production */
const sendError = (res, httpMsg, error, status = 500) => {
  // log server-side
  console.error(httpMsg, error);
  const payload = { error: httpMsg };
  if (process.env.NODE_ENV !== 'production') {
    payload.detail = error?.message ?? String(error);
    payload.code = error?.code;
  }
  return res.status(status).json(payload);
};

/** Constants: select cho diseases & image_storage (khớp schema hiện tại) */
const DISEASES_SELECT = {
  code: true,
  name: true,
  category: true,
  name_vi: true,
  name_en: true,
  sort_order: true,
  is_active: true
};

const IMAGE_STORAGE_SELECT = {
  id: true,
  filename: true,
  uploaded_at: true,
  image_type: true,
  description: true,
  disease_code: true,
  diseases: { select: DISEASES_SELECT }
};

/** Parse date an toàn */
const parseDateOrNull = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/** GET /patients
 *  Query optional: page (>=1), page_size (1..200), search (full_name contains)
 */
export const getAllPatients = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page ?? '1', 10) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(req.query.page_size ?? '50', 10) || 50));
    const search = (req.query.search ?? '').trim();

    const where = search
      ? { full_name: { contains: search, mode: 'insensitive' } }
      : undefined;

    const [total, patients] = await Promise.all([
      prisma.patients.count({ where }),
      prisma.patients.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          image_storage: { select: IMAGE_STORAGE_SELECT },
          diseases: { select: DISEASES_SELECT } // bệnh chính (nếu có) ở bảng patients
        }
      })
    ]);

    // Bỏ trường diseases nếu null
    const cleanPatients = patients.map(p => {
      const { diseases, ...rest } = p;
      const base = diseases == null ? rest : p;
      // add VN formatted timestamps
      const withTime = {
        ...base,
        // replace created_at with VN ISO-like string so clients see VN time in the same field
        created_at: base.created_at ? toISOStringVN(base.created_at) : base.created_at,
        created_at_vn: base.created_at ? formatVN(base.created_at) : null,
      };
      // format image dates if present
      if (withTime.image_storage && Array.isArray(withTime.image_storage)) {
        withTime.image_storage = withTime.image_storage.map(img => ({
          ...img,
          // replace uploaded_at with VN ISO-like string
          uploaded_at: img.uploaded_at ? toISOStringVN(img.uploaded_at) : img.uploaded_at,
          uploaded_at_vn: img.uploaded_at ? formatVN(img.uploaded_at) : null,
        }));
      }
      return withTime;
    });
    res.json({
      page,
      page_size: pageSize,
      total,
      data: cleanPatients
    });
  } catch (error) {
    return sendError(res, 'Lỗi lấy danh sách bệnh nhân', error);
  }
};

/** GET /patients/:id_patient */
export const getPatientById = async (req, res) => {
  const { id_patient } = req.params;
  try {
    const patient = await prisma.patients.findUnique({
      where: { id_patient },
      include: {
        image_storage: { select: IMAGE_STORAGE_SELECT },
        diseases: { select: DISEASES_SELECT }
      }
    });
    if (!patient) return res.status(404).json({ error: 'Không tìm thấy bệnh nhân' });
    res.json(patient);
  } catch (error) {
    return sendError(res, 'Lỗi lấy thông tin bệnh nhân', error);
  }
};

/** POST /patients
 *  Body: { id_patient, full_name, dob?, gender?, phone_number?, address?, primary_disease_code? }
 */
export const createPatient = async (req, res) => {
  const {
    id_patient,
    full_name,
    dob,
    gender,
    phone_number,
    address,
    primary_disease_code
  } = req.body || {};

  try {
    // Kiểm tra bắt buộc
    if (!id_patient || !full_name) {
      return sendError(res, 'Thiếu id_patient hoặc full_name', new Error('VALIDATION'), 400);
    }

    // Nếu có primary_disease_code thì đảm bảo tồn tại trong bảng diseases
    if (primary_disease_code) {
      const exists = await prisma.diseases.findUnique({ where: { code: primary_disease_code } });
      if (!exists) {
        return sendError(
          res,
          `Mã bệnh không hợp lệ: ${primary_disease_code}`,
          new Error('INVALID_FK'),
          400
        );
      }
    }

    const newPatient = await prisma.patients.create({
      data: {
        id_patient,
        full_name,
        dob: parseDateOrNull(dob),
        gender: gender ?? null,
        phone_number: phone_number ?? null,
        address: address ?? null,
        primary_disease_code: primary_disease_code ?? null
      },
      include: {
        diseases: { select: DISEASES_SELECT } // bệnh chính
      }
    });

    res.status(201).json(newPatient);
  } catch (error) {
    // Trường hợp trùng khoá chính
    if (error?.code === 'P2002') {
      return sendError(res, `Bệnh nhân ${id_patient} đã tồn tại`, error, 409);
    }
    return sendError(res, 'Lỗi tạo bệnh nhân', error);
  }
};

/** PUT /patients/:id_patient
 *  Body: { full_name?, dob?, gender?, phone_number?, address?, primary_disease_code? }
 */
export const updatePatient = async (req, res) => {
  const { id_patient } = req.params;
  const {
    full_name,
    dob,
    gender,
    phone_number,
    address,
    primary_disease_code
  } = req.body || {};

  try {
    // Nếu cập nhật primary_disease_code, kiểm tra tồn tại
    if (primary_disease_code !== undefined && primary_disease_code !== null) {
      if (primary_disease_code !== '') {
        const exists = await prisma.diseases.findUnique({ where: { code: primary_disease_code } });
        if (!exists) {
          return sendError(
            res,
            `Mã bệnh không hợp lệ: ${primary_disease_code}`,
            new Error('INVALID_FK'),
            400
          );
        }
      }
    }

    const updated = await prisma.patients.update({
      where: { id_patient },
      data: {
        full_name: full_name ?? undefined,
        dob: dob !== undefined ? parseDateOrNull(dob) : undefined,
        gender: gender ?? undefined,
        phone_number: phone_number ?? undefined,
        address: address ?? undefined,
        primary_disease_code:
          primary_disease_code === '' ? null : primary_disease_code ?? undefined
      },
      include: {
        diseases: { select: DISEASES_SELECT },
        image_storage: { select: IMAGE_STORAGE_SELECT }
      }
    });

    res.json(updated);
  } catch (error) {
    if (error?.code === 'P2025') {
      return sendError(res, `Không tìm thấy bệnh nhân ${id_patient}`, error, 404);
    }
    return sendError(res, 'Lỗi cập nhật bệnh nhân', error);
  }
};

/** DELETE /patients/:id_patient */
export const deletePatient = async (req, res) => {
  const { id_patient } = req.params;
  try {
    await prisma.patients.delete({ where: { id_patient } });
    res.json({ message: 'Đã xóa bệnh nhân' });
  } catch (error) {
    if (error?.code === 'P2025') {
      return sendError(res, `Không tìm thấy bệnh nhân ${id_patient}`, error, 404);
    }
    return sendError(res, 'Lỗi xóa bệnh nhân', error);
  }
};
