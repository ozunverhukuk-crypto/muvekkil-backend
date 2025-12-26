const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'ozunver-hukuk-gizli-anahtar-2025';

app.use(cors());
app.use(express.json());

// Auth Middleware
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token gerekli' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Geçersiz token' });
  }
};

// Admin Middleware
const adminAuth = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Yetki yok' });
  next();
};

// ============ AUTH ============
app.post('/api/login', async (req, res) => {
  const { tc, password } = req.body;
  const user = await prisma.user.findUnique({ where: { tc } });
  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({ error: 'Hatalı TC veya şifre' });
  }
  const token = jwt.sign({ id: user.id, tc: user.tc, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, tc: user.tc, email: user.email, phone: user.phone, role: user.role } });
});

app.get('/api/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  res.json({ id: user.id, name: user.name, tc: user.tc, email: user.email, phone: user.phone, role: user.role });
});

// ============ CLIENTS (Admin) ============
app.get('/api/clients', auth, adminAuth, async (req, res) => {
  const clients = await prisma.user.findMany({ where: { role: 'client' }, orderBy: { createdAt: 'desc' } });
  res.json(clients.map(c => ({ id: c.id, tc: c.tc, name: c.name, email: c.email, phone: c.phone, active: c.active })));
});

app.post('/api/clients', auth, adminAuth, async (req, res) => {
  const { tc, name, email, phone, password } = req.body;
  const hashedPassword = await bcrypt.hash(password || '123456', 10);
  const client = await prisma.user.create({
    data: { tc, name, email, phone, password: hashedPassword, role: 'client' }
  });
  res.json({ id: client.id, tc: client.tc, name: client.name, email: client.email, phone: client.phone, active: client.active });
});

app.put('/api/clients/:id', auth, adminAuth, async (req, res) => {
  const { name, email, phone, active } = req.body;
  const client = await prisma.user.update({
    where: { id: parseInt(req.params.id) },
    data: { name, email, phone, active }
  });
  res.json(client);
});

app.delete('/api/clients/:id', auth, adminAuth, async (req, res) => {
  await prisma.user.delete({ where: { id: parseInt(req.params.id) } });
  res.json({ success: true });
});

// ============ CASES ============
app.get('/api/cases', auth, async (req, res) => {
  const where = req.user.role === 'admin' ? {} : { clientId: req.user.id };
  const cases = await prisma.case.findMany({ where, include: { client: true, hearings: true }, orderBy: { createdAt: 'desc' } });
  res.json(cases);
});

app.post('/api/cases', auth, adminAuth, async (req, res) => {
  const { clientId, caseNo, court, subject } = req.body;
  const newCase = await prisma.case.create({ data: { clientId: parseInt(clientId), caseNo, court, subject } });
  res.json(newCase);
});

app.put('/api/cases/:id', auth, adminAuth, async (req, res) => {
  const { caseNo, court, subject, status } = req.body;
  const updated = await prisma.case.update({ where: { id: parseInt(req.params.id) }, data: { caseNo, court, subject, status } });
  res.json(updated);
});

app.delete('/api/cases/:id', auth, adminAuth, async (req, res) => {
  await prisma.hearing.deleteMany({ where: { caseId: parseInt(req.params.id) } });
  await prisma.case.delete({ where: { id: parseInt(req.params.id) } });
  res.json({ success: true });
});

// ============ HEARINGS ============
app.get('/api/hearings', auth, async (req, res) => {
  let hearings;
  if (req.user.role === 'admin') {
    hearings = await prisma.hearing.findMany({ include: { case: { include: { client: true } } }, orderBy: { date: 'asc' } });
  } else {
    hearings = await prisma.hearing.findMany({
      where: { case: { clientId: req.user.id } },
      include: { case: true },
      orderBy: { date: 'asc' }
    });
  }
  res.json(hearings);
});

app.post('/api/hearings', auth, adminAuth, async (req, res) => {
  const { caseId, date, time, description } = req.body;
  const hearing = await prisma.hearing.create({ data: { caseId: parseInt(caseId), date: new Date(date), time, description } });
  res.json(hearing);
});

app.delete('/api/hearings/:id', auth, adminAuth, async (req, res) => {
  await prisma.hearing.delete({ where: { id: parseInt(req.params.id) } });
  res.json({ success: true });
});

// ============ NOTIFICATIONS ============
app.get('/api/notifications', auth, async (req, res) => {
  const where = req.user.role === 'admin' ? {} : { userId: req.user.id };
  const notifications = await prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' } });
  res.json(notifications);
});

app.post('/api/notifications', auth, adminAuth, async (req, res) => {
  const { userId, title, message } = req.body;
  if (userId === 'all') {
    const clients = await prisma.user.findMany({ where: { role: 'client' } });
    for (const client of clients) {
      await prisma.notification.create({ data: { userId: client.id, title, message } });
    }
    res.json({ success: true, count: clients.length });
  } else {
    const notification = await prisma.notification.create({ data: { userId: parseInt(userId), title, message } });
    res.json(notification);
  }
});

app.put('/api/notifications/:id/read', auth, async (req, res) => {
  const notification = await prisma.notification.update({ where: { id: parseInt(req.params.id) }, data: { read: true } });
  res.json(notification);
});

// ============ STATS (Admin) ============
app.get('/api/stats', auth, adminAuth, async (req, res) => {
  const totalClients = await prisma.user.count({ where: { role: 'client' } });
  const activeCases = await prisma.case.count({ where: { status: 'active' } });
  const totalCases = await prisma.case.count();
  const upcomingHearings = await prisma.hearing.count({ where: { date: { gte: new Date() } } });
  res.json({ totalClients, activeCases, totalCases, upcomingHearings });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server çalışıyor: http://localhost:${PORT}`));