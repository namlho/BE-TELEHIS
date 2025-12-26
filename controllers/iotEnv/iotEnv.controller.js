import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Get all iot_environment_status records
export const getAllIotEnv = async (req, res) => {
    try {
        const iotEnvData = await prisma.iot_environment_status.findMany({
            orderBy: {
                id: 'desc'
            },
            select: {
                id: true,
                leak_current_ma: true,
                temperature_c: true,
                humidity_percent: true,
                over_temperature: true,
                over_humidity: true,
                soft_warning: true,
                strong_warning: true,
                shutdown_warning: true,
                timestamp: true
            }
        });

        // Format timestamps for each record
        const formattedData = iotEnvData.map(record => ({
            ...record,
            formatted_time: record.timestamp ?
                new Date(record.timestamp).toISOString().slice(0, 19).replace('T', ' ') :
                null
        }));

        return res.status(200).json({
            success: true,
            data: formattedData,
            message: 'Successfully retrieved all IoT environment data'
        });
    } catch (error) {
        console.error('Error fetching IoT environment data:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve IoT environment data',
            error: error.message
        });
    }
};

// Get the latest iot_environment_status record
export const getLatestIotEnv = async (req, res) => {
    try {
        const latestIotEnv = await prisma.iot_environment_status.findFirst({
            orderBy: {
                id: 'desc'
            },
            select: {
                id: true,
                leak_current_ma: true,
                temperature_c: true,
                humidity_percent: true,
                over_temperature: true,
                over_humidity: true,
                soft_warning: true,
                strong_warning: true,
                shutdown_warning: true,
                timestamp: true
            }
        });

        if (!latestIotEnv) {
            return res.status(404).json({
                success: false,
                message: 'No IoT environment records found'
            });
        }

        // Format timestamp
        const formattedData = {
            ...latestIotEnv,
            formatted_time: latestIotEnv.timestamp ?
                new Date(latestIotEnv.timestamp).toISOString().slice(0, 19).replace('T', ' ') :
                null
        };

        return res.status(200).json({
            success: true,
            data: formattedData,
            message: 'Successfully retrieved latest IoT environment data'
        });
    } catch (error) {
        console.error('Error fetching latest IoT environment data:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve latest IoT environment data',
            error: error.message
        });
    }
};

// Add a new iot_environment_status record
export const addIotEnv = async (req, res) => {
    try {
        const {
            leak_current_ma,
            temperature_c,
            humidity_percent,
            over_temperature,
            over_humidity,
            soft_warning,
            strong_warning,
            shutdown_warning
        } = req.body;

        // Validate required fields
        if (leak_current_ma === undefined || temperature_c === undefined || humidity_percent === undefined) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: leak_current_ma, temperature_c, or humidity_percent'
            });
        }

        // Create new record using Prisma create
        const result = await prisma.iot_environment_status.create({
            data: {
                leak_current_ma: parseFloat(leak_current_ma),
                temperature_c: parseFloat(temperature_c),
                humidity_percent: parseFloat(humidity_percent),
                over_temperature: over_temperature || false,
                over_humidity: over_humidity || false,
                soft_warning: soft_warning || false,
                strong_warning: strong_warning || false,
                shutdown_warning: shutdown_warning || false
            },
            select: {
                id: true,
                timestamp: true
            }
        });

        return res.status(201).json({
            success: true,
            message: 'IoT environment data added successfully',
            data: {
                id: result.id,
                timestamp: result.timestamp,
                formatted_time: result.timestamp ?
                    new Date(result.timestamp).toISOString().slice(0, 19).replace('T', ' ') :
                    null
            }
        });
    } catch (error) {
        console.error('Error adding IoT environment data:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to add IoT environment data',
            error: error.message
        });
    }
};