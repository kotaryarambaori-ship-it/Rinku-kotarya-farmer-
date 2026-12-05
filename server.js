const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const DATABASE_URL = process.env.DATABASE_URL;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const pool = DATABASE_URL
  ? new Pool({
      connectionString: DATABASE_URL,
      ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false }
    })
  : null;

const sampleGallery = [
  { id: "sample-1", title: "हरी-भरी खेती", imageUrl: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80", sample: true },
  { id: "sample-2", title: "फसल का खेत", imageUrl: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80", sample: true },
  { id: "sample-3", title: "किसानी और प्रकृति", imageUrl: "https://images.unsplash.com/photo-1499529112087-3e9b7e5e8f4b?auto=format&fit=crop&w=1200&q=80", sample: true }
];
let memoryGallery = [...sampleGallery];
const tokens = new Set();

async function initializeDatabase() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gallery (
      id BIGSERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token || !tokens.has(token)) {
    return res.status(401).json({ error: "Admin login required" });
  }
  next();
}

app.get("/api/health", async (req, res) => {
  let database = "memory";
  if (pool) {
    try {
      await pool.query("SELECT 1");
      database = "connected";
    } catch (error) {
      return res.status(503).json({ status: "error", database: "unavailable" });
    }
  }
  res.json({ status: "ok", app: "Rinku Kotarya Farmer", database });
});

app.get("/api/gallery", async (req, res) => {
  try {
    if (!pool) return res.json(memoryGallery);
    const result = await pool.query("SELECT id, title, image_url AS \"imageUrl\" FROM gallery ORDER BY created_at DESC");
    const custom = result.rows.map(row => ({ ...row, sample: false }));
    res.json([...custom, ...sampleGallery]);
  } catch (error) {
    res.status(500).json({ error: "Gallery load nahi ho payi" });
  }
});

app.post("/api/admin/login", (req, res) => {
  if (!ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Admin login ke liye Render par ADMIN_PASSWORD set karein." });
  }
  const supplied = String(req.body.password || "");
  const expected = Buffer.from(ADMIN_PASSWORD);
  const actual = Buffer.from(supplied);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return res.status(401).json({ error: "Password galat hai" });
  }
  const token = crypto.randomBytes(32).toString("hex");
  tokens.add(token);
  res.json({ token });
});

app.post("/api/gallery", requireAdmin, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const imageUrl = String(req.body.imageUrl || "").trim();
  if (!title || !/^https:\/\//i.test(imageUrl)) {
    return res.status(400).json({ error: "Title aur https image URL zaroori hai" });
  }
  try {
    if (!pool) {
      const item = { id: crypto.randomUUID(), title, imageUrl, sample: false };
      memoryGallery.unshift(item);
      return res.status(201).json(item);
    }
    const result = await pool.query(
      "INSERT INTO gallery (title, image_url) VALUES ($1, $2) RETURNING id, title, image_url AS \"imageUrl\"",
      [title, imageUrl]
    );
    res.status(201).json({ ...result.rows[0], sample: false });
  } catch (error) {
    res.status(500).json({ error: "Photo save nahi ho paya" });
  }
});

app.delete("/api/gallery/:id", requireAdmin, async (req, res) => {
  try {
    if (!pool) {
      memoryGallery = memoryGallery.filter(item => item.id !== req.params.id || item.sample);
      return res.json({ success: true });
    }
    await pool.query("DELETE FROM gallery WHERE id = $1", [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Photo delete nahi ho paya" });
  }
});


app.post("/api/search", async (req, res) => {
  const query = String(req.body.query || "").trim().slice(0, 300);
  if (query.length < 2) return res.status(400).json({ error: "Kam se kam 2 akshar likhein." });
  if (!process.env.LANGSEARCH_API_KEY) {
    return res.status(503).json({ error: "Website admin ne abhi LANGSEARCH_API_KEY set nahi ki hai." });
  }
  try {
    const response = await fetch("https://api.langsearch.com/v1/web-search", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.LANGSEARCH_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query,
        count: 8,
        contents: { text: { max_characters: 1800 } }
      }),
      signal: AbortSignal.timeout(25000)
    });
    if (!response.ok) {
      console.error("LangSearch HTTP error:", response.status);
      return res.status(502).json({ error: "Internet search abhi uplabdh nahi hai. Thodi der baad koshish karein." });
    }
    const payload = await response.json();
    if (String(payload.code) !== "200") {
      console.error("LangSearch API error:", payload.message || "unknown");
      return res.status(502).json({ error: "Search service se jawab nahi mila." });
    }
    const results = (payload.data?.webPages?.value || []).map(item => ({
      title: String(item.name || "Search result").slice(0, 250),
      url: item.url,
      snippet: String(item.text || item.snippet || "").slice(0, 1800),
      date: item.datePublished || ""
    })).filter(item => /^https?:\/\//i.test(item.url || ""));
    res.json({ query, results });
  } catch (error) {
    console.error("LangSearch request failed:", error.message);
    res.status(502).json({ error: "Internet search mein dikkat aayi. Dobara koshish karein." });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

initializeDatabase()
  .then(() => app.listen(PORT, () => console.log(`Rinku Kotarya Farmer running on port ${PORT}`)))
  .catch(error => {
    console.error("Database initialization failed:", error);
    process.exit(1);
  });
