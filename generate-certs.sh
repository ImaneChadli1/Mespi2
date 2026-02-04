#!/bin/bash

# Script de génération de certificats auto-signés pour le PoC
# Usage: bash generate-certs.sh

echo "🔐 Génération des certificats SSL auto-signés..."

# Génération de la clé privée
openssl genrsa -out server-key.pem 2048

# Génération du certificat auto-signé (valide 365 jours)
openssl req -new -x509 -key server-key.pem -out server-cert.pem -days 365 \
  -subj "/C=FR/ST=Normandie/L=Rouen/O=PoC-Cybersecurite/CN=localhost"

echo "✅ Certificats générés:"
echo "  - server-key.pem  (clé privée)"
echo "  - server-cert.pem (certificat)"
echo ""
echo "⚠️  Certificat auto-signé - Valide uniquement pour PoC/développement"
echo "⚠️  Le navigateur affichera un avertissement de sécurité - c'est normal"
echo ""
echo "Pour contourner l'avertissement dans Chrome:"
echo "  1. Aller sur https://localhost:3443"
echo "  2. Cliquer sur 'Paramètres avancés'"
echo "  3. Cliquer sur 'Continuer vers localhost (dangereux)'"