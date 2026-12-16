require('dotenv').config();

const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

const PUBLIC_DIR = path.join(__dirname, 'Public');
const HTML_FILE = path.join(PUBLIC_DIR, 'CakraAsk_v14.html');
const ALLOWED_COLLECTIONS = ['users', 'questions', 'answers', 'items'];

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(PUBLIC_DIR));

let db;
let server;

function getCollection(req, res, next) {
  const { collection } = req.params;

  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Collection tidak diizinkan' });
  }

  req.collection = db.collection(collection);
  next();
}

function isValidObjectId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id;
}

app.get('/', (req, res) => {
  res.sendFile(HTML_FILE, (err) => {
    if (err && !res.headersSent) {
      console.error('Gagal mengirim halaman utama:', err.message);
      res.status(404).send(
        'File CakraAsk_v14.html tidak ditemukan. Pastikan file berada di folder Public.'
      );
    }
  });
});

// READ
app.get('/api/:collection', getCollection, async (req, res) => {
  try {
    const data = await req.collection.find().sort({ createdAt: -1 }).toArray();
    res.json(data);
  } catch (err) {
    console.error('Gagal mengambil data:', err);
    res.status(500).json({ error: 'Gagal mengambil data dari database' });
  }
});

// CREATE
app.post('/api/:collection', getCollection, async (req, res) => {
  try {
    const payload = { ...req.body, createdAt: new Date() };
    const result = await req.collection.insertOne(payload);

    res.status(201).json({
      success: true,
      id: result.insertedId,
      data: { _id: result.insertedId, ...payload }
    });
  } catch (err) {
    console.error('Gagal menyimpan data:', err);
    res.status(500).json({ error: 'Gagal menyimpan data ke database' });
  }
});

// UPDATE
app.put('/api/:collection/:id', getCollection, async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'ID tidak valid' });
    }

    const { _id, ...updateData } = req.body;
    const result = await req.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...updateData, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Data tidak ditemukan' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Gagal memperbarui data:', err);
    res.status(500).json({ error: 'Gagal memperbarui data' });
  }
});

// DELETE
app.delete('/api/:collection/:id', getCollection, async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'ID tidak valid' });
    }

    const result = await req.collection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Data tidak ditemukan' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Gagal menghapus data:', err);
    res.status(500).json({ error: 'Gagal menghapus data' });
  }
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint API tidak ditemukan' });
  }
  res.status(404).send('Halaman tidak ditemukan (404 Not Found).');
});

async function startServer() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI belum diatur pada Environment Variables.');
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();

  db = client.db(process.env.MONGODB_DB || 'cakraask_db');
  console.log('Berhasil terhubung ke MongoDB Atlas!');

  server = app.listen(PORT, HOST, () => {
    console.log(`Server berjalan pada port ${PORT}`);
  });

  const shutdown = async () => {
    console.log('Server sedang dihentikan...');
    if (server) server.close();
    await client.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err.message);
  process.exit(1);
});
