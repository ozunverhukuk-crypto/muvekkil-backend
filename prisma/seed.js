const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // Admin kullanıcı
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.create({
    data: {
      tc: '11111111111',
      name: 'Av. Mehmet Mustafa ÖZÜNVER',
      email: 'admin@ozunverhukuk.com',
      phone: '0422 XXX XX XX',
      password: adminPassword,
      role: 'admin',
    },
  });

  // Müvekkiller
  const clientPassword = await bcrypt.hash('123456', 10);
  
  const client1 = await prisma.user.create({
    data: {
      tc: '12345678901',
      name: 'Ahmet YILMAZ',
      email: 'ahmet@email.com',
      phone: '0533 111 22 33',
      password: clientPassword,
      role: 'client',
    },
  });

  const client2 = await prisma.user.create({
    data: {
      tc: '98765432109',
      name: 'Fatma DEMİR',
      email: 'fatma@email.com',
      phone: '0544 222 33 44',
      password: clientPassword,
      role: 'client',
    },
  });

  // Davalar
  const case1 = await prisma.case.create({
    data: {
      caseNo: '2024/1234 E.',
      court: 'Malatya 2. Asliye Hukuk Mahkemesi',
      subject: 'Tazminat Davası',
      status: 'active',
      clientId: client1.id,
    },
  });

  const case2 = await prisma.case.create({
    data: {
      caseNo: '2024/5678 E.',
      court: 'Malatya 1. İş Mahkemesi',
      subject: 'İşçi Alacağı Davası',
      status: 'active',
      clientId: client1.id,
    },
  });

  const case3 = await prisma.case.create({
    data: {
      caseNo: '2024/9012 E.',
      court: 'Malatya 3. Aile Mahkemesi',
      subject: 'Boşanma Davası',
      status: 'active',
      clientId: client2.id,
    },
  });

  // Duruşmalar
  await prisma.hearing.create({
    data: {
      date: new Date('2025-01-15'),
      time: '10:30',
      description: 'Tanık dinleme',
      caseId: case1.id,
    },
  });

  await prisma.hearing.create({
    data: {
      date: new Date('2025-01-22'),
      time: '09:30',
      description: 'Bilirkişi raporu',
      caseId: case2.id,
    },
  });

  await prisma.hearing.create({
    data: {
      date: new Date('2025-01-28'),
      time: '11:00',
      description: 'Anlaşmalı boşanma',
      caseId: case3.id,
    },
  });

  // Bildirimler
  await prisma.notification.create({
    data: {
      title: 'Duruşma Hatırlatması',
      message: '2024/1234 E. sayılı davanızın duruşması yarın saat 10:30\'da',
      userId: client1.id,
    },
  });

  await prisma.notification.create({
    data: {
      title: 'Yeni Zapt Eklendi',
      message: '2024/1234 E. sayılı davanızın duruşma zaptı yüklendi',
      userId: client1.id,
    },
  });

  console.log('Seed verisi eklendi!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });