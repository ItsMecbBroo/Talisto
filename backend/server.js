// Backend básico para recuperación de contraseña Talisto
const express = require('express');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Configura aquí tu email y contraseña de app (Gmail, Outlook, etc.)
const EMAIL_FROM = process.env.EMAIL_FROM || 'TUCORREO@ejemplo.com';
const EMAIL_PASS = process.env.EMAIL_PASS || 'CONTRASEÑA_O_APP_PASSWORD';
const EMAIL_SERVICE = process.env.EMAIL_SERVICE || 'gmail'; // o 'outlook', etc.

const transporter = nodemailer.createTransport({
  service: EMAIL_SERVICE,
  auth: {
    user: EMAIL_FROM,
    pass: EMAIL_PASS
  }
});

// Códigos de recuperación en memoria (idealmente usar Redis o DB en producción)
const recoveryCodes = {};

// Ruta al archivo de usuarios
const USERS_PATH = path.join(__dirname, '../data/users.json');

function loadUsers() {
  if (!fs.existsSync(USERS_PATH)) return [];
  return JSON.parse(fs.readFileSync(USERS_PATH, 'utf8'));
}
function saveUsers(users) {
  fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2), 'utf8');
}

// Endpoint para solicitar recuperación
app.post('/api/recuperar', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email requerido' });
  const users = loadUsers();
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(404).json({ error: 'No existe usuario con ese correo' });
  // Generar código de 6 dígitos
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  recoveryCodes[email.toLowerCase()] = code;
  // Enviar email
  transporter.sendMail({
    from: `Talisto <${EMAIL_FROM}>`,
    to: email,
    subject: 'Recuperación de contraseña Talisto',
    text: `Tu código de recuperación es: ${code}\n\nIngresa este código en la plataforma para restablecer tu contraseña.\nSi no solicitaste esto, ignora este mensaje.`
  }, (err, info) => {
    if (err) {
      console.error('Error enviando email:', err);
      return res.status(500).json({ error: 'No se pudo enviar el correo' });
    }
    res.json({ ok: true, message: 'Código enviado al correo' });
  });
});

// Endpoint para resetear contraseña
app.post('/api/reset', (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) return res.status(400).json({ error: 'Faltan datos' });
  const valid = recoveryCodes[email.toLowerCase()] === code;
  if (!valid) return res.status(400).json({ error: 'Código incorrecto o expirado' });
  let users = loadUsers();
  const idx = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  if (idx === -1) return res.status(404).json({ error: 'Usuario no encontrado' });
  users[idx].password = newPassword;
  saveUsers(users);
  delete recoveryCodes[email.toLowerCase()];
  res.json({ ok: true, message: 'Contraseña actualizada' });
});

app.listen(PORT, () => {
  console.log(`Servidor de recuperación de contraseña escuchando en puerto ${PORT}`);
  console.log('Recuerda configurar EMAIL_FROM, EMAIL_PASS y EMAIL_SERVICE en variables de entorno.');
});

// Instrucciones:
// 1. Instala dependencias: npm install express nodemailer cors
// 2. Crea un archivo .env con EMAIL_FROM, EMAIL_PASS y EMAIL_SERVICE
// 3. Ejecuta: node backend/server.js
// 4. El frontend debe hacer POST a /api/recuperar y /api/reset 