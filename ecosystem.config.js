/**
 * PM2 Ecosystem Config - Microserviço WhatsApp
 * 
 * Para iniciar com PM2:
 *   npm install -g pm2
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup
 */

module.exports = {
    apps: [
        {
            name: 'whatsapp-service',
            script: 'server.js',
            cwd: __dirname,
            instances: 1, // Apenas 1 instância (WhatsApp não suporta múltiplas)
            autorestart: true,
            watch: false,
            max_memory_restart: '512M',
            env: {
                NODE_ENV: 'production',
                PORT: 3001,
                HOST: '127.0.0.1'
            },
            error_file: './logs/pm2-error.log',
            out_file: './logs/pm2-out.log',
            log_file: './logs/pm2-combined.log',
            time: true,
            // Reiniciar se o processo ficar sem memória
            max_restarts: 10,
            restart_delay: 5000,
            // Graceful shutdown
            kill_timeout: 10000,
            listen_timeout: 10000
        }
    ]
};
