#!/bin/bash
# ============================================================
# Script de Inicialização do Microserviço WhatsApp
# Rede Social - Sistema de Integração WhatsApp
# ============================================================

echo "╔════════════════════════════════════════════╗"
echo "║   WhatsApp Microservice - Iniciando...     ║"
echo "╚════════════════════════════════════════════╝"

# Diretório do script
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Verificar se Node.js está instalado
if ! command -v node &> /dev/null; then
    echo "❌ ERRO: Node.js não está instalado!"
    echo "   Instale com: curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash - && sudo apt-get install -y nodejs"
    exit 1
fi

echo "✓ Node.js: $(node --version)"

# Verificar se as dependências estão instaladas
if [ ! -d "node_modules" ]; then
    echo "📦 Instalando dependências..."
    npm install --legacy-peer-deps
    if [ $? -ne 0 ]; then
        echo "❌ ERRO: Falha ao instalar dependências!"
        exit 1
    fi
fi

echo "✓ Dependências instaladas"

# Criar diretórios necessários
mkdir -p sessions logs

echo "✓ Diretórios criados"

# Verificar arquivo .env
if [ ! -f ".env" ]; then
    echo "⚠️  Arquivo .env não encontrado. Usando configurações padrão."
fi

# Iniciar o serviço
echo ""
echo "🚀 Iniciando microserviço na porta 3001..."
echo "   Para parar: Ctrl+C"
echo ""

node server.js
