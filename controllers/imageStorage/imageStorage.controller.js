// images.controller.js
import { PrismaClient } from '@prisma/client';
import { formatVN, toISOStringVN } from '../../utils/time.js';

const prisma = new PrismaClient();

/* =========================
   Common helpers & selects
   ========================= */
const DISEASES_SELECT = {
  code: true,
  name: true,
  category: true,
  name_vi: true,
  name_en: true,
  sort_order: true,
  is_active: true,
};

const PATIENTS_SELECT = {
  id_patient: true,
  full_name: true,
  dob: true,
  gender: true,
  phone_number: true,
  address: true,
};

const IMAGE_STORAGE_SELECT_BASE = {
  id: true,
  id_patient: true,
  filename: true,
  uploaded_at: true,
  image_type: true,
  description: true,
  taken_at: true,
  disease_code: true,
};

const parseDateOrNull = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const sendError = (res, message, error, status = 500) => {
  console.error(message, error);
  const payload = { error: message };
  if (process.env.NODE_ENV !== 'production') {
    payload.detail = error?.message ?? String(error);
    payload.code = error?.code;
  }
  return res.status(status).json(payload);
};

/* ================
   GET: /images
   Query:
     - page (>=1), page_size (1..200)
     - id_patient (lọc theo BN)
     - disease_code (lọc theo mã bệnh)
     - from, to (lọc theo uploaded_at - ISO date)
     - include_base64=1 (trả kèm base64)
   ================ */
export const getAllImages = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(req.query.page_size || '50', 10)));
    const { id_patient, disease_code } = req.query;
    const includeBase64 = (req.query.include_base64 || '') === '1';

    const from = parseDateOrNull(req.query.from);
    const to = parseDateOrNull(req.query.to);

    const where = {
      ...(id_patient ? { id_patient } : {}),
      ...(disease_code ? { disease_code } : {}),
      ...(from || to
        ? {
            uploaded_at: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.image_storage.count({ where }),
      prisma.image_storage.findMany({
        where,
        orderBy: { uploaded_at: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          ...IMAGE_STORAGE_SELECT_BASE,
          // Chỉ lấy file_data khi cần base64
          ...(includeBase64 ? { file_data: true } : {}),
          patients: { select: PATIENTS_SELECT },
          diseases: { select: DISEASES_SELECT },
        },
      }),
    ]);

    const data = includeBase64
      ? rows.map((r) => ({
          ...r,
          base64: r.file_data ? Buffer.from(r.file_data).toString('base64') : '',
          file_data: undefined, // ẩn trường nhị phân
          // replace uploaded_at with VN ISO-like string
          uploaded_at: r.uploaded_at ? toISOStringVN(r.uploaded_at) : r.uploaded_at,
          uploaded_at_vn: r.uploaded_at ? formatVN(r.uploaded_at) : null,
        }))
      : rows.map(r => ({ ...r, uploaded_at: r.uploaded_at ? toISOStringVN(r.uploaded_at) : r.uploaded_at, uploaded_at_vn: r.uploaded_at ? formatVN(r.uploaded_at) : null }));

    res.json({ page, page_size: pageSize, total, data });
  } catch (error) {
    return sendError(res, 'Lỗi lấy dữ liệu hình ảnh', error);
  }
};

/* ================
   GET: /images/patient/:id_patient
   Query:
     - include_base64=1
   ================ */
export const getImagesByPatientId = async (req, res) => {
  const { id_patient } = req.params;
  try {
    const includeBase64 = (req.query.include_base64 || '') === '1';

    const images = await prisma.image_storage.findMany({
      where: { id_patient },
      orderBy: { uploaded_at: 'desc' },
      select: {
        ...IMAGE_STORAGE_SELECT_BASE,
        ...(includeBase64 ? { file_data: true } : {}),
        diseases: { select: DISEASES_SELECT },
      },
    });

    if (!images.length) return res.json([]);

    const result = includeBase64
      ? images.map((img) => ({
          ...img,
          disease: img.diseases || null,
          base64: img.file_data ? Buffer.from(img.file_data).toString('base64') : '',
          file_data: undefined,
          uploaded_at: img.uploaded_at ? toISOStringVN(img.uploaded_at) : img.uploaded_at,
          uploaded_at_vn: img.uploaded_at ? formatVN(img.uploaded_at) : null,
        }))
      : images.map((img) => ({
          ...img,
          disease: img.diseases || null,
          uploaded_at: img.uploaded_at ? toISOStringVN(img.uploaded_at) : img.uploaded_at,
          uploaded_at_vn: img.uploaded_at ? formatVN(img.uploaded_at) : null,
        }));

    res.json(result);
  } catch (error) {
    return sendError(res, 'Lỗi khi truy vấn ảnh từ ID bệnh nhân', error);
  }
};

/* ================
   GET: /images/:id
   Query:
     - include_base64=1
   ================ */
export const getImageById = async (req, res) => {
  const { id } = req.params;
  try {
    const includeBase64 = (req.query.include_base64 || '') === '1';

    const image = await prisma.image_storage.findUnique({
      where: { id: Number(id) },
      select: {
        ...IMAGE_STORAGE_SELECT_BASE,
        ...(includeBase64 ? { file_data: true } : {}),
        patients: { select: PATIENTS_SELECT },
        diseases: { select: DISEASES_SELECT },
      },
    });

    if (!image) return res.status(404).json({ error: 'Không tìm thấy ảnh' });

    const result = includeBase64
      ? {
          ...image,
          base64: image.file_data ? Buffer.from(image.file_data).toString('base64') : '',
          file_data: undefined,
          uploaded_at: image.uploaded_at ? toISOStringVN(image.uploaded_at) : image.uploaded_at,
          uploaded_at_vn: image.uploaded_at ? formatVN(image.uploaded_at) : null,
        }
      : { ...image, uploaded_at: image.uploaded_at ? toISOStringVN(image.uploaded_at) : image.uploaded_at, uploaded_at_vn: image.uploaded_at ? formatVN(image.uploaded_at) : null };

    res.json(result);
  } catch (error) {
    return sendError(res, 'Lỗi lấy ảnh', error);
  }
};

/* ================
   POST: /images
   Body:
     { id_patient, filename, file_data(base64), image_type?, description?, taken_at?, disease_code? }
   ================ */
export const createImage = async (req, res) => {
  const {
    id_patient,
    filename,
    file_data, // base64 string
    image_type,
    description,
    taken_at,
    disease_code,
  } = req.body || {};

  try {
    // Validate tối thiểu
    if (!id_patient || !filename || !file_data) {
      return sendError(
        res,
        'Thiếu id_patient, filename hoặc file_data (base64)',
        new Error('VALIDATION'),
        400
      );
    }

    // Kiểm tra bệnh nhân tồn tại
    const patientExists = await prisma.patients.findUnique({ where: { id_patient } });
    if (!patientExists) {
      return sendError(res, `Bệnh nhân không tồn tại: ${id_patient}`, new Error('INVALID_FK'), 400);
    }

    // Nếu có disease_code, kiểm tra tồn tại
    if (disease_code) {
      const diseaseExists = await prisma.diseases.findUnique({ where: { code: disease_code } });
      if (!diseaseExists) {
        return sendError(res, `Mã bệnh không hợp lệ: ${disease_code}`, new Error('INVALID_FK'), 400);
      }
    }

    const created = await prisma.image_storage.create({
      data: {
        id_patient,
        filename,
        file_data: Buffer.from(file_data, 'base64'),
        image_type: image_type ?? null,
        description: description ?? null,
        taken_at: parseDateOrNull(taken_at),
        disease_code: disease_code ?? null,
      },
      include: {
        diseases: { select: DISEASES_SELECT },
        patients: { select: PATIENTS_SELECT },
      },
    });

  res.status(201).json({ ...created, uploaded_at: created.uploaded_at ? toISOStringVN(created.uploaded_at) : created.uploaded_at, uploaded_at_vn: created.uploaded_at ? formatVN(created.uploaded_at) : null });
  } catch (error) {
    return sendError(res, 'Lỗi tạo ảnh', error);
  }
};

/* ================
   PUT: /images/:id
   Body:
     { filename?, image_type?, description?, taken_at?, disease_code? }
   ================ */
export const updateImage = async (req, res) => {
  const { id } = req.params;
  const { filename, image_type, description, taken_at, disease_code } = req.body || {};

  try {
    // Validate disease_code nếu cập nhật
    if (disease_code !== undefined && disease_code !== null && disease_code !== '') {
      const diseaseExists = await prisma.diseases.findUnique({ where: { code: disease_code } });
      if (!diseaseExists) {
        return sendError(res, `Mã bệnh không hợp lệ: ${disease_code}`, new Error('INVALID_FK'), 400);
      }
    }

    const updated = await prisma.image_storage.update({
      where: { id: Number(id) },
      data: {
        filename: filename ?? undefined,
        image_type: image_type ?? undefined,
        description: description ?? undefined,
        taken_at: taken_at !== undefined ? parseDateOrNull(taken_at) : undefined,
        disease_code: disease_code === '' ? null : disease_code ?? undefined,
      },
      include: {
        diseases: { select: DISEASES_SELECT },
        patients: { select: PATIENTS_SELECT },
      },
    });

  res.json({ ...updated, uploaded_at: updated.uploaded_at ? toISOStringVN(updated.uploaded_at) : updated.uploaded_at, uploaded_at_vn: updated.uploaded_at ? formatVN(updated.uploaded_at) : null });
  } catch (error) {
    if (error?.code === 'P2025') {
      return sendError(res, `Không tìm thấy ảnh id ${id}`, error, 404);
    }
    return sendError(res, 'Lỗi cập nhật ảnh', error);
  }
};

/* ================
   DELETE: /images/:id
   ================ */
export const deleteImage = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.image_storage.delete({ where: { id: Number(id) } });
    res.json({ message: 'Đã xóa ảnh' });
  } catch (error) {
    if (error?.code === 'P2025') {
      return sendError(res, `Không tìm thấy ảnh id ${id}`, error, 404);
    }
    return sendError(res, 'Lỗi xóa ảnh', error);
  }
};
