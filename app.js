import express from 'express';
import { PrismaClient } from './generated/prisma/index.js';

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', './views');

const VALID_CATEGORIES = ['sale', 'service', 'job', 'other'];
const PER_PAGE = 10;

app.get('/', async (req, res) => {
  const { search = '', sort = 'newest', page = '1' } = req.query;

  const where = {};
  if (search) {
    where.title = { contains: search };
  }

  const orderBy = { createdAt: sort === 'oldest' ? 'asc' : 'desc' };
  const pageNum = Math.max(1, Number(page) || 1);
  const skip = (pageNum - 1) * PER_PAGE;

  const [announcements, total] = await Promise.all([
    prisma.announcement.findMany({ where, orderBy, skip, take: PER_PAGE }),
    prisma.announcement.count({ where }),
  ]);

  const totalPages = Math.ceil(total / PER_PAGE);

  res.render('index', {
    announcements,
    total,
    totalPages,
    currentPage: pageNum,
    search,
    sort,
  });
});

app.get('/announcements', (req, res) => {
  res.render('new', { errors: {}, data: null });
});

app.post('/announcements', async (req, res) => {
  const { title, description, price, category, contactInfo } = req.body;
  const errors = {};

  if (!VALID_CATEGORIES.includes(category)) {
    errors.category = 'Оберіть категорію';
  }
  if (!title || title.trim().length < 5) {
    errors.title = 'Назва має бути не менше 5 символів';
  }
  if (!description || description.trim().length < 10) {
    errors.description = 'Опис має бути не менше 10 символів';
  }
  if (!price || isNaN(price) || Number(price) <= 0) {
    errors.price = 'Ціна має бути додатним числом';
  }
  if (!contactInfo || contactInfo.trim().length < 5) {
    errors.contactInfo = 'Контакти мають бути не менше 5 символів';
  }

  if (Object.keys(errors).length > 0) {
    return res.render('new', { errors, data: req.body });
  }

  const announcement = await prisma.announcement.create({
    data: {
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      category,
      contactInfo: contactInfo.trim(),
    },
  });

  res.redirect(`/announcements/${announcement.id}`);
});

app.get('/announcements/:id', async (req, res) => {
  const id = Number(req.params.id);
  const announcement = await prisma.announcement.findUnique({ where: { id } });

  if (!announcement) {
    return res.status(404).render('404');
  }

  res.render('announcement', { announcement });
});

app.delete('/announcements/:id', async (req, res) => {
  await prisma.announcement.delete({ where: { id: Number(req.params.id) } });
  res.status(204).end();
});

app.use((req, res) => {
  res.status(404).render('404');
});

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).render('error');
});

app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
});
