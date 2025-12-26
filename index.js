import express from 'express';
import { PrismaClient } from '@prisma/client';
import https from 'https';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import telemed from './routes/telemed.js';
// import '../BE-DX/controllers/MQTT/mqtt-client.js'; // Add this line to import MQTT client

import { configureSSL } from './config/ssl.js';


dotenv.config();

// Ensure server uses Vietnam timezone for date operations and logs.
// Note: on some platforms setting TZ affects process-wide timezone for
// functions that respect the environment. For consistent formatting use
// the helper in utils/time.js which uses Intl with the Asia/Ho_Chi_Minh zone.
process.env.TZ = process.env.TZ || 'Asia/Ho_Chi_Minh';

const app = express();
const prisma = new PrismaClient();
// In your index.js
const port = process.env.PORT || 4001; // Change from 3002 to 4001
const httpPort = process.env.HTTP_PORT || 4040;

// Middleware
// Configure CORS first so error responses (e.g. payload-too-large) still include CORS headers
const allowedOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: allowedOrigin, credentials: true }));
// Increase default body size to allow base64 image uploads. Configure with env BODY_LIMIT (e.g. '20mb').
const bodyLimit = process.env.BODY_LIMIT || '20mb';
app.use(express.json({ limit: bodyLimit }));
app.use(express.urlencoded({ limit: bodyLimit, extended: true }));
// Handle preflight for all routes
app.options('*', cors({ origin: allowedOrigin, credentials: true }));

// Error handler for oversized payloads from body-parser / raw-body
app.use((err, req, res, next) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
        // Ensure CORS headers are present on error responses
        res.header('Access-Control-Allow-Origin', allowedOrigin === '*' ? '*' : allowedOrigin);
        res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
        res.header('Access-Control-Allow-Credentials', 'true');
        return res.status(413).json({ error: 'PayloadTooLarge', message: 'Request entity too large' });
    }
    return next(err);
});

// Replace the existing test route with this HTML version that includes auto-redirect

// Routes
app.get('/', (req, res) => {
    res.send(`
        <html>
            <head>
                <title>Telemed Server</title>
                <meta http-equiv="refresh" content="0; url=/telemed">
            </head>
            <body>
                <h1>Redirecting to Telemed...</h1>
            </body>
        </html>
    `);
});
app.use('/telemed', telemed);

// SSL Configuration
const { options, useHttps } = configureSSL();

// Start server
if (process.env.NODE_ENV !== 'test') {
    if (useHttps) {
        https.createServer(options, app).listen(port, "0.0.0.0", () => {
            console.log(`🔒 Server HTTPS chạy tại: https://192.168.0.252:${port}`);
        });

        try {
            http.createServer((req, res) => {
                res.writeHead(301, { "Location": `https://${req.headers.host}${req.url}` });
                res.end();
            }).listen(httpPort, () => {
                console.log(`🌍 HTTP Server chạy trên cổng ${httpPort} và tự động chuyển sang HTTPS`);
            });
        } catch (error) {
            console.error("❌ Không thể khởi động HTTP server:", error.message);
        }
    } else {
        app.listen(port, () => {
            console.log(`Server đang chạy tại http://localhost:${port}`);
        });
    }
}

export default app;