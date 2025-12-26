import fs from 'fs';
import request from 'supertest';
import app from './index.js';

const logFile = 'api-test.log';
const latestLogFile = 'api-latest.log';

let latestLogs = '';

function logResult(api, res) {
    const nowVN = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    const log = `
Thời gian VN: ${nowVN}
API: ${api}
Status: ${res.status}
${JSON.stringify(res.body, null, 2)}
---------------------------
`;
    fs.appendFileSync(logFile, log);
    latestLogs += log;
}

afterAll(() => {
    fs.writeFileSync(latestLogFile, latestLogs);
});

describe('API Test', () => {
    it('GET /telemed/patients', async () => {
        const res = await request(app).get('/telemed/patients');
        logResult('GET /telemed/patients', res);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /telemed/patients/:id_patient', async () => {
        const id_patient = '13254'; // Thay bằng id_patient có thật trong DB
        const res = await request(app).get(`/telemed/patients/${id_patient}`);
        logResult('GET /telemed/patients/:id_patient', res);
        expect([200, 404]).toContain(res.status);
    });

    it('GET /telemed/images/patient/:id_patient', async () => {
        const id_patient = '13254'; // Thay bằng id_patient có thật trong DB
        const res = await request(app).get(`/telemed/images/patient/${id_patient}`);
        logResult('GET /telemed/images/patient/:id_patient', res);
        expect([200, 404]).toContain(res.status);
        if (res.status === 200) {
            expect(Array.isArray(res.body)).toBe(true);
        }
    });
});