/**
 * Microserviço WhatsApp - Servidor Principal
 * Rede Social - Integração WhatsApp via Baileys
 * 
 * Responsável por:
 * - Gerar QR Code real do WhatsApp Web
 * - Gerenciar múltiplas sessões WhatsApp
 * - Manter conexões ativas
 * - Expor API REST para comunicação com PHP
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs-extra');

// Importar módulos internos
const WhatsAppManager = require('./src/WhatsAppManager');
const logger = require('./src/logger');
const { validateToken } = require('./src/middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '127.0.0.1';

// ============================================================
// MIDDLEWARES DE SEGURANÇA
// ============================================================

// Helmet para headers de segurança
app.use(helmet({
    contentSecurityPolicy: false // Desabilitar CSP para QR Code inline
}));

// CORS - apenas para localhost (comunicação PHP <-> Node)
app.use(cors({
    origin: ['http://localhost', 'http://127.0.0.1', 'http://localhost:80', 'http://127.0.0.1:80'],
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Token']
}));

// Rate limiting para proteção
const limiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minuto
    max: 100, // máximo 100 requests por minuto
    message: { success: false, error: 'Muitas requisições. Aguarde um momento.' }
});
app.use(limiter);

// Parser JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ============================================================
// GARANTIR DIRETÓRIOS NECESSÁRIOS
// ============================================================
const sessionsPath = path.resolve(process.env.SESSIONS_PATH || './sessions');
const logsPath = path.resolve(process.env.LOGS_PATH || './logs');

fs.ensureDirSync(sessionsPath);
fs.ensureDirSync(logsPath);

// ============================================================
// INICIALIZAR GERENCIADOR DE SESSÕES WHATSAPP
// ============================================================
const whatsappManager = new WhatsAppManager(sessionsPath, logsPath);

// ============================================================
// ROTAS DA API
// ============================================================

/**
 * GET /health
 * Verificar saúde do serviço (sem autenticação)
 */
app.get('/health', (req, res) => {
    res.json({
        success: true,
        status: 'online',
        service: 'WhatsApp Microservice',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        activeSessions: whatsappManager.getActiveSessionCount()
    });
});

/**
 * POST /generate-qr
 * Gerar QR Code para nova sessão WhatsApp
 * Body: { session_id, user_id, device_name }
 */
app.post('/generate-qr', validateToken, async (req, res) => {
    try {
        const { session_id, user_id, device_name } = req.body;

        if (!session_id || !user_id) {
            return res.status(400).json({
                success: false,
                error: 'session_id e user_id são obrigatórios'
            });
        }

        logger.info(`Gerando QR Code para sessão: ${session_id} (usuário: ${user_id})`);

        const result = await whatsappManager.createSession(session_id, user_id, device_name || 'Dispositivo');

        if (result.success) {
            return res.json({
                success: true,
                session_id: session_id,
                qr_code: result.qr_code,
                qr_base64: result.qr_base64,
                status: 'waiting_qr',
                message: 'QR Code gerado. Escaneie com seu WhatsApp.'
            });
        } else {
            return res.status(500).json({
                success: false,
                error: result.error || 'Erro ao gerar QR Code'
            });
        }
    } catch (error) {
        logger.error('Erro em /generate-qr:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro interno ao gerar QR Code'
        });
    }
});

/**
 * GET /qr-status/:session_id
 * Obter QR Code atualizado e status da sessão
 */
app.get('/qr-status/:session_id', validateToken, async (req, res) => {
    try {
        const { session_id } = req.params;
        const sessionInfo = whatsappManager.getSessionInfo(session_id);

        if (!sessionInfo) {
            return res.status(404).json({
                success: false,
                error: 'Sessão não encontrada',
                status: 'not_found'
            });
        }

        return res.json({
            success: true,
            session_id: session_id,
            status: sessionInfo.status,
            qr_code: sessionInfo.qr_code || null,
            qr_base64: sessionInfo.qr_base64 || null,
            phone_number: sessionInfo.phone_number || null,
            device_name: sessionInfo.device_name || null,
            connected_at: sessionInfo.connected_at || null,
            last_seen: sessionInfo.last_seen || null
        });
    } catch (error) {
        logger.error('Erro em /qr-status:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao obter status da sessão'
        });
    }
});

/**
 * GET /session-status/:session_id
 * Obter status detalhado de uma sessão
 */
app.get('/session-status/:session_id', validateToken, async (req, res) => {
    try {
        const { session_id } = req.params;
        const sessionInfo = whatsappManager.getSessionInfo(session_id);

        if (!sessionInfo) {
            return res.json({
                success: true,
                session_id: session_id,
                status: 'disconnected',
                exists: false
            });
        }

        return res.json({
            success: true,
            session_id: session_id,
            status: sessionInfo.status,
            exists: true,
            phone_number: sessionInfo.phone_number || null,
            device_name: sessionInfo.device_name || null,
            connected_at: sessionInfo.connected_at || null,
            last_seen: sessionInfo.last_seen || null,
            reconnect_attempts: sessionInfo.reconnect_attempts || 0
        });
    } catch (error) {
        logger.error('Erro em /session-status:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao obter status'
        });
    }
});

/**
 * POST /disconnect
 * Desconectar uma sessão WhatsApp
 * Body: { session_id }
 */
app.post('/disconnect', validateToken, async (req, res) => {
    try {
        const { session_id } = req.body;

        if (!session_id) {
            return res.status(400).json({
                success: false,
                error: 'session_id é obrigatório'
            });
        }

        logger.info(`Desconectando sessão: ${session_id}`);
        const result = await whatsappManager.disconnectSession(session_id);

        return res.json({
            success: result.success,
            message: result.success ? 'Sessão desconectada com sucesso' : result.error
        });
    } catch (error) {
        logger.error('Erro em /disconnect:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao desconectar sessão'
        });
    }
});

/**
 * POST /reconnect
 * Reconectar uma sessão WhatsApp existente
 * Body: { session_id }
 */
app.post('/reconnect', validateToken, async (req, res) => {
    try {
        const { session_id } = req.body;

        if (!session_id) {
            return res.status(400).json({
                success: false,
                error: 'session_id é obrigatório'
            });
        }

        logger.info(`Reconectando sessão: ${session_id}`);
        const result = await whatsappManager.reconnectSession(session_id);

        return res.json({
            success: result.success,
            status: result.status || 'reconnecting',
            qr_code: result.qr_code || null,
            qr_base64: result.qr_base64 || null,
            message: result.message || 'Reconexão iniciada'
        });
    } catch (error) {
        logger.error('Erro em /reconnect:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao reconectar sessão'
        });
    }
});

/**
 * DELETE /session/:session_id
 * Deletar completamente uma sessão (remover arquivos)
 */
app.delete('/session/:session_id', validateToken, async (req, res) => {
    try {
        const { session_id } = req.params;

        logger.info(`Deletando sessão: ${session_id}`);
        const result = await whatsappManager.deleteSession(session_id);

        return res.json({
            success: result.success,
            message: result.success ? 'Sessão deletada com sucesso' : result.error
        });
    } catch (error) {
        logger.error('Erro em DELETE /session:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao deletar sessão'
        });
    }
});

/**
 * GET /sessions
 * Listar todas as sessões ativas
 */
app.get('/sessions', validateToken, (req, res) => {
    try {
        const sessions = whatsappManager.getAllSessions();
        return res.json({
            success: true,
            count: sessions.length,
            sessions: sessions
        });
    } catch (error) {
        logger.error('Erro em /sessions:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao listar sessões'
        });
    }
});

/**
 * GET /sessions/user/:user_id
 * Listar sessões de um usuário específico
 */
app.get('/sessions/user/:user_id', validateToken, (req, res) => {
    try {
        const { user_id } = req.params;
        const sessions = whatsappManager.getSessionsByUser(user_id);
        return res.json({
            success: true,
            user_id: user_id,
            count: sessions.length,
            sessions: sessions
        });
    } catch (error) {
        logger.error('Erro em /sessions/user:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao listar sessões do usuário'
        });
    }
});

/**
 * GET /stats
 * Estatísticas gerais do serviço
 */
app.get('/stats', validateToken, (req, res) => {
    try {
        const stats = whatsappManager.getStats();
        return res.json({
            success: true,
            stats: stats
        });
    } catch (error) {
        logger.error('Erro em /stats:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao obter estatísticas'
        });
    }
});

/**
 * GET /logs
 * Obter logs recentes do serviço
 */
app.get('/logs', validateToken, (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = whatsappManager.getRecentLogs(limit);
        return res.json({
            success: true,
            count: logs.length,
            logs: logs
        });
    } catch (error) {
        logger.error('Erro em /logs:', error);
        return res.status(500).json({
            success: false,
            error: 'Erro ao obter logs'
        });
    }
});

// ============================================================
// TRATAMENTO DE ERROS
// ============================================================

// Rota não encontrada
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint não encontrado'
    });
});

// Erro genérico
app.use((err, req, res, next) => {
    logger.error('Erro não tratado:', err);
    res.status(500).json({
        success: false,
        error: 'Erro interno do servidor'
    });
});

// ============================================================
// INICIAR SERVIDOR
// ============================================================
const server = app.listen(PORT, HOST, async () => {
    logger.info(`╔════════════════════════════════════════╗`);
    logger.info(`║   WhatsApp Microservice - Iniciado     ║`);
    logger.info(`║   Porta: ${PORT}                           ║`);
    logger.info(`║   Host: ${HOST}                    ║`);
    logger.info(`╚════════════════════════════════════════╝`);

    // Restaurar sessões salvas ao iniciar
    try {
        await whatsappManager.restorePersistedSessions();
        logger.info('Sessões persistidas restauradas com sucesso');
    } catch (error) {
        logger.warn('Aviso ao restaurar sessões:', error.message);
    }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('Recebido SIGTERM. Encerrando graciosamente...');
    await whatsappManager.disconnectAll();
    server.close(() => {
        logger.info('Servidor encerrado.');
        process.exit(0);
    });
});

process.on('SIGINT', async () => {
    logger.info('Recebido SIGINT. Encerrando graciosamente...');
    await whatsappManager.disconnectAll();
    server.close(() => {
        logger.info('Servidor encerrado.');
        process.exit(0);
    });
});

module.exports = app;
