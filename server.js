import express from "express";
import multer from "multer";
import cors from "cors";

const app = express();

// ✅ CORS — frontend kisi bhi origin se call kar sake
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"]
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 32 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|png|webp|gif)$/i.test(file.mimetype);
    if (!ok) return cb(new Error("Only image files allowed (jpg/png/webp/gif)"));
    cb(null, true);
  }
});

const {
  DROPBOX_APP_KEY,
  DROPBOX_APP_SECRET,
  DROPBOX_REFRESH_TOKEN,
  PORT = 3000
} = process.env;

if (!DROPBOX_APP_KEY || !DROPBOX_APP_SECRET || !DROPBOX_REFRESH_TOKEN) {
  console.error("❌ Missing Dropbox env vars. Set DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN.");
  process.exit(1);
}

let cachedToken = null;
let tokenExpiresAt = 0;

async function getDropboxAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const basicAuth = Buffer
    .from(`${DROPBOX_APP_KEY}:${DROPBOX_APP_SECRET}`)
    .toString("base64");

  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: DROPBOX_REFRESH_TOKEN
    })
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || "Failed to refresh Dropbox token");
  }

  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + (Number(data.expires_in || 14400) * 1000);
  return cachedToken;
}

function toDirectRawUrl(sharedUrl) {
  const u = new URL(sharedUrl);
  // ✅ Change to dl.dropboxusercontent.com so <img> renders directly
  if (u.hostname === "www.dropbox.com" || u.hostname === "dropbox.com") {
    u.hostname = "dl.dropboxusercontent.com";
  }
  u.searchParams.delete("dl");
  u.searchParams.set("raw", "1");
  return u.toString();
}

/* ---------- Upload endpoint ---------- */
app.post("/api/upload-thumb", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }

    const token = await getDropboxAccessToken();

    const isGif = req.file.mimetype === "image/gif" ||
                  /\.gif$/i.test(req.file.originalname || "");
    const folder = isGif ? "/StreamHub/GIFs" : "/StreamHub/Thumbs";

    const safeName = (req.file.originalname || "file")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const dropboxPath = `${folder}/${Date.now()}-${safeName}`;

    // 1) Upload
    const upRes = await fetch("https://content.dropboxapi.com/2/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Dropbox-API-Arg": JSON.stringify({
          path: dropboxPath,
          mode: "add",
          autorename: true
        }),
        "Content-Type": "application/octet-stream"
      },
      body: req.file.buffer
    });

    const upData = await upRes.json();
    if (!upRes.ok) {
      console.error("Dropbox upload error:", upData);
      return res.status(502).json({
        error: upData.error_summary || "Dropbox upload failed"
      });
    }

    // 2) Create shared link (or fetch existing)
    let shareUrl = "";
    const createLinkRes = await fetch(
      "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          path: upData.path_lower,
          settings: { requested_visibility: "public" }
        })
      }
    );

    if (createLinkRes.ok) {
      const linkData = await createLinkRes.json();
      shareUrl = linkData.url;
    } else {
      const errText = await createLinkRes.text();
      if (errText.includes("shared_link_already_exists")) {
        const listRes = await fetch(
          "https://api.dropboxapi.com/2/sharing/list_shared_links",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              path: upData.path_lower,
              direct_only: true
            })
          }
        );
        const listData = await listRes.json();
        shareUrl = listData.links?.[0]?.url || "";
      }
      if (!shareUrl) {
        console.error("Share link error:", errText);
        return res.status(502).json({ error: "Could not create shared link" });
      }
    }

    const url = toDirectRawUrl(shareUrl);
    res.json({ url, path_display: upData.path_display });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message || "Upload error" });
  }
});

/* ---------- Health check ---------- */
app.get("/health", (req, res) => {
  res.json({ ok: true, service: "streamhub-upload-proxy" });
});

app.listen(PORT, () => {
  console.log(`✅ Upload proxy running on :${PORT}`);
});
