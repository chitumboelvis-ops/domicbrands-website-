import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import fs from "fs/promises";
import { v4 as uuidv4 } from "uuid";
import multer from "multer";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Configure Multer for local storage
  const uploadDir = path.join(process.cwd(), 'uploads');
  try {
    await fs.mkdir(uploadDir, { recursive: true });
  } catch (err) {}

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${uuidv4()}${ext}`);
    }
  });
  const upload = multer({ storage });

  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(uploadDir));

  // Ensure storage exists
  const storagePath = path.join(process.cwd(), 'designs');
  try {
    await fs.mkdir(storagePath, { recursive: true });
  } catch (err) {
    console.error("Storage error:", err);
  }

  // Design storage endpoints
  app.post("/api/admin/login", (req, res) => {
    const { password } = req.body;
    if (password === process.env.ADMIN_PASSWORD || password === "dominic2024") {
      res.json({ token: "admin-session-token-dominic" });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  app.post("/api/designs", async (req, res) => {
    try {
      const designId = uuidv4();
      const designData = req.body;
      await fs.writeFile(path.join(storagePath, `${designId}.json`), JSON.stringify(designData));
      res.json({ id: designId });
    } catch (error) {
      res.status(500).json({ error: "Failed to save design" });
    }
  });

  app.get("/api/designs/:id", async (req, res) => {
    try {
      const designId = req.params.id;
      const data = await fs.readFile(path.join(storagePath, `${designId}.json`), "utf-8");
      res.json(JSON.parse(data));
    } catch (error) {
      res.status(404).json({ error: "Design not found" });
    }
  });

  // Product management endpoints
  const productsFile = path.join(process.cwd(), 'products.json');
  
  app.get("/api/products", async (req, res) => {
    try {
      const data = await fs.readFile(productsFile, "utf-8");
      res.json(JSON.parse(data));
    } catch (error) {
      res.json([]); // Return empty list if file doesn't exist yet
    }
  });

  app.post("/api/products", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      let currentProducts: any[] = [];
      try {
        const data = await fs.readFile(productsFile, "utf-8");
        currentProducts = JSON.parse(data);
      } catch (e) {}
      
      const newProduct = { ...req.body, id: uuidv4() };
      currentProducts.push(newProduct);
      await fs.writeFile(productsFile, JSON.stringify(currentProducts));
      res.json(newProduct);
    } catch (error) {
      res.status(500).json({ error: "Failed to save product" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      const { id } = req.params;
      const targetId = String(id).trim();
      console.log(`Deleting product. Received ID: "${id}", Normalized: "${targetId}"`);
      
      const data = await fs.readFile(productsFile, "utf-8");
      let products = JSON.parse(data);
      const initialLength = products.length;
      
      products = products.filter((p: any) => {
        const pId = String(p.id).trim();
        return pId !== targetId;
      });
      
      if (products.length === initialLength) {
        console.warn(`No product found with ID: "${targetId}"`);
        return res.status(404).json({ error: `Product ${targetId} not found in inventory` });
      }

      await fs.writeFile(productsFile, JSON.stringify(products, null, 2));
      console.log(`Successfully deleted product ${targetId}`);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete error:", error);
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // Video Management
  const videosFile = path.join(process.cwd(), 'videos.json');

  app.get("/api/videos", async (req, res) => {
    try {
      const data = await fs.readFile(videosFile, "utf-8");
      res.json(JSON.parse(data));
    } catch (error) {
      res.json([]);
    }
  });

  app.post("/api/videos", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      let currentVideos: any[] = [];
      try {
        const data = await fs.readFile(videosFile, "utf-8");
        currentVideos = JSON.parse(data);
      } catch (e) {}

      const newVideo = { ...req.body, id: uuidv4() };
      currentVideos.push(newVideo);
      await fs.writeFile(videosFile, JSON.stringify(currentVideos));
      res.json(newVideo);
    } catch (error) {
      res.status(500).json({ error: "Failed to save video" });
    }
  });

  app.delete("/api/videos/:id", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      const { id } = req.params;
      const targetId = String(id).trim();
      const data = await fs.readFile(videosFile, "utf-8");
      let videos = JSON.parse(data);
      const initialLength = videos.length;
      videos = videos.filter((v: any) => String(v.id).trim() !== targetId);
      
      if (initialLength === videos.length) {
        return res.status(404).json({ error: "Visual not found" });
      }

      await fs.writeFile(videosFile, JSON.stringify(videos, null, 2));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete video" });
    }
  });

  // Staff management endpoints
  const staffFile = path.join(process.cwd(), 'staff.json');

  app.get("/api/staff", async (req, res) => {
    try {
      const data = await fs.readFile(staffFile, "utf-8");
      res.json(JSON.parse(data));
    } catch (error) {
      res.json([]);
    }
  });

  app.post("/api/staff", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      let currentStaff: any[] = [];
      try {
        const data = await fs.readFile(staffFile, "utf-8");
        currentStaff = JSON.parse(data);
      } catch (e) {}

      const newMember = { ...req.body, id: uuidv4() };
      currentStaff.push(newMember);
      await fs.writeFile(staffFile, JSON.stringify(currentStaff));
      res.json(newMember);
    } catch (error) {
      res.status(500).json({ error: "Failed to save staff member" });
    }
  });

  app.delete("/api/staff/:id", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    try {
      const { id } = req.params;
      const targetId = String(id).trim();
      const data = await fs.readFile(staffFile, "utf-8");
      let staff = JSON.parse(data);
      const initialLength = staff.length;
      staff = staff.filter((s: any) => String(s.id).trim() !== targetId);
      
      if (initialLength === staff.length) {
        return res.status(404).json({ error: "Staff member not found" });
      }

      await fs.writeFile(staffFile, JSON.stringify(staff, null, 2));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete staff member" });
    }
  });

  // File Upload Endpoint
  app.post("/api/upload", upload.single('file'), (req: any, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== "Bearer admin-session-token-dominic") {
      return res.status(403).json({ error: "Unauthorized access" });
    }
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    
    // Return the URL to access the file
    const url = `/uploads/${req.file.filename}`;
    res.json({ url });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
