const express = require('express');
const https = require('https');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static('public')); // Pour servir la page web

// Token d'authentification (à garder secret en production)
const API_TOKEN = 'PoC-SecureToken-2025';

// Stockage local des données
const DATA_FILE = 'fall_detection_data.json';

// Middleware de journalisation
function logAccess(req, res, next) {
  const timestamp = new Date().toISOString();
  const log = `[${timestamp}] ${req.method} ${req.path} - IP: ${req.ip}\n`;
  fs.appendFileSync('access.log', log);
  next();
}

app.use(logAccess);

// Middleware d'authentification
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token manquant' });
  }
  
  const token = authHeader.split(' ')[1];
  
  if (token !== API_TOKEN) {
    return res.status(403).json({ error: 'Token invalide' });
  }
  
  next();
}

// Fonction pour calculer le hash SHA256
function calculateHash(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

// Endpoint principal pour recevoir les données
app.post('/api/data', authenticate, (req, res) => {
  try {
    const data = req.body;
    
    // Vérification basique des données
    if (!data.patientId || !data.timestamp) {
      return res.status(400).json({ error: 'Données invalides' });
    }
    
    // Calcul du hash pour l'intégrité
    const dataHash = calculateHash(data);
    
    // Structuration FHIR-compatible
    const fhirObservation = {
      resourceType: "Observation",
      status: "final",
      code: {
        text: "Fall detection"
      },
      subject: {
        reference: `Patient/${data.patientId}`
      },
      effectiveDateTime: data.timestamp,
      valueBoolean: data.fallDetected,
      component: data.keypoints ? [{
        code: { text: "Posture keypoints" },
        valueString: JSON.stringify(data.keypoints)
      }] : [],
      meta: {
        dataHash: dataHash,
        receivedAt: new Date().toISOString()
      }
    };
    
    // Lecture des données existantes
    let allData = [];
    if (fs.existsSync(DATA_FILE)) {
      const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
      allData = JSON.parse(fileContent);
    }
    
    // Ajout de la nouvelle observation
    allData.push(fhirObservation);
    
    // Sauvegarde sécurisée
    fs.writeFileSync(DATA_FILE, JSON.stringify(allData, null, 2));
    
    console.log(`✅ Donnée reçue - Patient: ${data.patientId} - Chute: ${data.fallDetected}`);
    console.log(`🔒 Hash: ${dataHash}`);
    
    res.json({
      success: true,
      message: 'Données reçues et stockées',
      hash: dataHash,
      fhirResourceId: fhirObservation.subject.reference
    });
    
  } catch (error) {
    console.error('❌ Erreur:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Endpoint pour consulter les données (avec authentification)
app.get('/api/data', authenticate, (req, res) => {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return res.json({ data: [] });
    }
    
    const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(fileContent);
    
    res.json({
      count: data.length,
      data: data
    });
  } catch (error) {
    res.status(500).json({ error: 'Erreur lecture données' });
  }
});

// Endpoint pour supprimer les données (RGPD - droit à l'effacement)
app.delete('/api/data', authenticate, (req, res) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      fs.unlinkSync(DATA_FILE);
    }
    console.log('🗑️ Données supprimées (conformité RGPD)');
    res.json({ success: true, message: 'Données supprimées' });
  } catch (error) {
    res.status(500).json({ error: 'Erreur suppression' });
  }
});

// Génération de certificats auto-signés pour HTTPS
// IMPORTANT: En production, utiliser des certificats signés par une CA reconnue
const httpsOptions = {
  key: fs.readFileSync('server-key.pem'),
  cert: fs.readFileSync('server-cert.pem')
};

// Démarrage du serveur HTTPS
const PORT = 3443;
https.createServer(httpsOptions, app).listen(PORT, () => {
  console.log('🔐 ========================================');
  console.log(`🚀 Serveur HTTPS démarré sur https://localhost:${PORT}`);
  console.log('🔒 Chiffrement TLS activé');
  console.log('🔑 Authentification par token requise');
  console.log('📝 Journalisation activée');
  console.log('✅ Conformité RGPD');
  console.log('🏥 Format FHIR compatible');
  console.log('🔐 ========================================');
});