require('dotenv').config();
const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'Public')));

const client = new MongoClient(process.env.MONGODB_URI);
const ALLOWED_COLLECTIONS = ['users', 'questions', 'answers', 'items'];
let db;

async function startServer() {
  await client.connect();
  db = client.db('cakraask_db');
  console.log('Berhasil terhubung ke MongoDB Atlas!');

  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'Public', 'CakraAsk_v14.html'));
  });

  // 1. READ: Ambil semua data dari collection (urutan terbaru di atas)
  app.get('/api/:collection', async (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.includes(collection)) {
      return res.status(400).json({ error: 'Collection tidak diizinkan' });
    }
    const data = await db.collection(collection).find().sort({ createdAt: -1 }).toArray();
    res.json(data);
  });

  // 2. CREATE: Simpan data baru ke collection
  app.post('/api/:collection', async (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.includes(collection)) {
      return res.status(400).json({ error: 'Collection tidak diizinkan' });
    }
    const payload = { ...req.body, createdAt: new Date() };
    const result = await db.collection(collection).insertOne(payload);
    res.json({ success: true, id: result.insertedId, data: { _id: result.insertedId, ...payload } });
  });

  // 3. UPDATE: Perbarui data berdasarkan ID
  app.put('/api/:collection/:id', async (req, res) => {
    const { collection, id } = req.params;
    if (!ALLOWED_COLLECTIONS.includes(collection)) {
      return res.status(400).json({ error: 'Collection tidak diizinkan' });
    }
    const { _id, ...updateData } = req.body;
    await db.collection(collection).updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...updateData, updatedAt: new Date() } }
    );
    res.json({ success: true });
  });

  // 4. DELETE: Hapus data berdasarkan ID
  app.delete('/api/:collection/:id', async (req, res) => {
    const { collection, id } = req.params;
    if (!ALLOWED_COLLECTIONS.includes(collection)) {
      return res.status(400).json({ error: 'Collection tidak diizinkan' });
    }
    await db.collection(collection).deleteOne({ _id: new ObjectId(id) });
    res.json({ success: true });
  });

  app.listen(process.env.PORT, () => {
    console.log(`Server berjalan di http://localhost:${process.env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menghubungkan ke MongoDB:', err.message);
});