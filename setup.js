/**
 * Script de Setup Inicial
 * Configura o token de segurança e verifica o ambiente
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

console.log('\n╔════════════════════════════════════════════╗');
console.log('║   WhatsApp Service - Setup Inicial         ║');
console.log('╚════════════════════════════════════════════╝\n');

// Verificar Node.js version
const nodeVersion = process.versions.node.split('.')[0];
if (parseInt(nodeVersion) < 18) {
    console.error('❌ ERRO: Node.js 18+ é necessário. Versão atual: ' + process.version);
    process.exit(1);
}
console.log('✓ Node.js: ' + process.version);

// Verificar se .env existe
const envFile = path.join(__dirname, '.env');
const envExampleFile = path.join(__dirname, '.env.example');

if (!fs.existsSync(envFile)) {
    // Gerar token aleatório seguro
    const token = crypto.randomBytes(32).toString('hex');
    
    const envContent = `# Configurações do Microserviço WhatsApp
PORT=3001
HOST=127.0.0.1

# Token de segurança gerado automaticamente
# COPIE este token para includes/whatsapp-init.php no PHP!
API_SECRET_TOKEN=${token}

# Caminhos
SESSIONS_PATH=./sessions
LOGS_PATH=./logs

# Configurações
QR_TIMEOUT=120
MAX_RECONNECT_ATTEMPTS=5
RECONNECT_INTERVAL=5000
DEBUG=false
LOG_LEVEL=info
`;
    
    fs.writeFileSync(envFile, envContent);
    
    console.log('\n✓ Arquivo .env criado com token seguro!');
    console.log('\n⚠️  IMPORTANTE: Copie o token abaixo para o PHP:');
    console.log('   Token: ' + token);
    console.log('\n   Em includes/whatsapp-init.php, altere:');
    console.log("   define('WA_API_TOKEN', '" + token + "');");
} else {
    console.log('✓ Arquivo .env já existe');
    
    // Ler token atual
    const envContent = fs.readFileSync(envFile, 'utf8');
    const tokenMatch = envContent.match(/API_SECRET_TOKEN=(.+)/);
    if (tokenMatch) {
        console.log('\n📋 Token atual: ' + tokenMatch[1].trim());
        console.log('   Certifique-se que este token está em includes/whatsapp-init.php');
    }
}

// Criar diretórios necessários
const dirs = ['sessions', 'logs'];
dirs.forEach(dir => {
    const dirPath = path.join(__dirname, dir);
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
        console.log('✓ Diretório criado: ' + dir + '/');
    } else {
        console.log('✓ Diretório existe: ' + dir + '/');
    }
});

// Verificar dependências
const packageJson = require('./package.json');
const nodeModulesExists = fs.existsSync(path.join(__dirname, 'node_modules'));

if (!nodeModulesExists) {
    console.log('\n⚠️  Dependências não instaladas!');
    console.log('   Execute: npm install --legacy-peer-deps');
} else {
    console.log('✓ Dependências instaladas');
}

console.log('\n╔════════════════════════════════════════════╗');
console.log('║   Setup concluído!                         ║');
console.log('║   Inicie com: node server.js               ║');
console.log('╚════════════════════════════════════════════╝\n');
