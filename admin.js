/* ============================================================
   StreamHub Studio — Admin Dashboard + GIF Manager Logic
   (Fixed: EP1 GIF safe, EP2+ static, no GIF spread)
   (Updated: ImgBB → Dropbox upload server)
   ============================================================ */

const SUPABASE_URL = "https://lwrijyzrkrplpnyjoljh.supabase.co";
const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3cmlqeXpya3JwbHBueWpvbGpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4OTk0NTcsImV4cCI6MjExMjQ3NTQ1N30.NQWq1QrPaE99snPB-miIDw3yAnti6XR_NKEzN-jdLdI";
const DROPBOX_TOKEN = "sl.u.AG9ial_QWnR55GN9-q5XGOvdkdTfqjao7KASiOuJpPyC5PZ64qqy4UnBxgB0PbXGnH9NOG2LMdFstLiqrMofBG0iyOhhZWjiY7HQIp-AosXVojeFsYgMtucmOrmVWJpZ5c5m6oSLpLxOBEyrljOeZfTtRH_T4eVM6RDLy_llYMgABhUcFG1xBRYGJ7fG5piQftfz87hT5mbuFZVABKhViUtefueFUH6z4RWZU_jmg_-MoyEciyA4Ie73KOiUoShNjUJhRFbjCbGzJZyd05wLOikj_iIvmoaRZMc8LbxvrAL5pFjD7DuBkv4yBAIAd-DOiV2txU6eatR87gZeUL3L8r_v4Gh74mYoYAD3FEl-fE3l1aQgFV6AYV6ecn4ovtYCMDVLTVtV1Jhqpr2j6x_wuESnlDqsSzqf8OATwTmDAFnHz3FJIeqtcKbtSr3tGMhbMqGlsWphET23U2DlZaws2HhR8lwpHQJbi4_ffzNAtHNtF570Dk-qeQ_pBMYMNXbv-VT6pRLfuOB6ejMt1qftsa769B5ohMKIm6rlcR1GSbHzHYEVYGzdUCzqUjWtJhgWz9d_J4LjC48G3vB3MVEnj8QdhHRMi4C__cnUYtIwIMGO8JiyqMWIG_Z3558hCELwNiYPZuRnjuDxPdTP64663eLOGFcFyrz28iH7OVJYNkN3l-VRbriTMHsFB3cVzNVHrZV1wT_8IgaD1NRedwP_whaQGbDUjpYhqb3r6U5ONQtAUU8ptga3n2ej3McF5c9B9YrVItEK3TGm2R4ODpeSIKHUaIXv5Zgmed1y1QwgncyUkK2QPdRqhCKq8YvKVEBzrRs1SBjR9dG9jvAHm4LwRJyupu5UG1mso-Xeuyzn5AAgN3eUyqUivqPKcL72TaY3YwZdgAWXOQlwYV9GR1YHE2zzAmK_o6ysvZVynGXl5jyX06AyTDm0Rbix_ZAyDTPmZ1rRHJzL4u8fHx-61K5OXFINeo8Vymlk39YIro10dnXP2mpnta9jllplucOqYZh-DVnorwXeHMp1Sf_E0PEbyM0h0EyE9RJ-f6t7nal_aCT07s1W4lC_YYcQeBGil2lTvJtfD_8EcxF35JF6InnBRwLS7QYWhLeZ5M_9C8pGO_DlloiyyYmjCl8SSEIWK4PMY0GauxU870y_tYz3CafxFeYE8AFkSeKyFXDXfG5t_HwN5jslsVpFBETYj-9ZYZt0gc1_-yAVYZYn-AS8NcRFOAdP4epMWTwGPlfKPBAHIv2wPxQBaLZUkrGp_R1xDmN5fg6_0IIL1oG-fU3-InuXFX4iGbUNchcNNEjZyML7OBU2onyeMaGo9xF2Aq6RjY-O_eJakPHwomUK14fIzxr-hMcD8AsL0bqDazuf1h8j4DtDdwY0oZu9hQjQseI2Fb-4JfytSSRCURw4_dEivth_O8y_5a2QslZxLP9dyXJ15_ZollyQhK3jsxwyIgAtsq2N5bNPn1tYTl2VyO65Uk3CeLqR";
const FALLBACK_THUMB = "https://placehold.co/600x400/141923/f4b41a?text=Anime+Hub";

const headers = {
    "apikey": API_KEY,
    "Authorization": `Bearer ${API_KEY}`
};

const state = {
    mode: "new",
    seriesList: [],
    videos: [],
    groupedSeries: [],
    pendingThumbSeries: null,
    pendingGifSeries: null,
    busy: false
};

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
}

function formatNumber(n) {
    return Number(n || 0).toLocaleString();
}

function formatCompact(n) {
    n = Number(n || 0);
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return String(n);
}

/* ---------- Improved GIF detection ---------- */
function isGifUrl(url) {
    const s = String(url || "").toLowerCase();
    if (/\.gif($|\?|#)/.test(s)) return true;
    if (/[?&](format|type|ext)=gif(&|$)/.test(s)) return true;
    if (s.includes("giphy.com") || s.includes("tenor.com")) return true;
    return false;
}

function isFileGif(file) {
    if (!file) return false;
    return file.type === "image/gif" || /\.gif$/i.test(file.name || "");
}

/* localStorage markers to survive non-.gif GIF URLs */
function setSeriesGifMarker(seriesName, isGif) {
    try {
        const key = `animehub_is_gif_${seriesName}`;
        if (isGif) localStorage.setItem(key, "1");
        else localStorage.removeItem(key);
    } catch {}
}

function hasSeriesGifMarker(seriesName) {
    try {
        return localStorage.getItem(`animehub_is_gif_${seriesName}`) === "1";
    } catch {
        return false;
    }
}

function isSeriesEp1Gif(seriesName, ep1) {
    if (ep1 && isGifUrl(ep1.thumbnail)) return true;
    return hasSeriesGifMarker(seriesName);
}

function debounce(fn, delay = 220) {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), delay);
    };
}

/* ---------- Toast ---------- */
let toastTimer = null;
function showToast(message, type = "success") {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.style.background = {
        success: "#166534",
        error: "#991b1b",
        info: "#475569"
    }[type] || "#166534";
    el.classList.remove("opacity-0", "translate-y-4");
    el.classList.add("opacity-100", "translate-y-0");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        el.classList.remove("opacity-100", "translate-y-0");
        el.classList.add("opacity-0", "translate-y-4");
    }, 3200);
}

/* ---------- Tabs ---------- */
function switchTab(tab) {
    document.querySelectorAll(".dash-view").forEach(v => v.classList.add("hidden"));
    const target = $(`view-${tab}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-tab").forEach(btn => {
        const active = btn.dataset.tab === tab;
        btn.classList.toggle("bg-white/10", active);
        btn.classList.toggle("text-white", active);
        btn.classList.toggle("text-white/85", !active);
    });
}

document.querySelectorAll(".nav-tab").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

/* ---------- Hidden file inputs ---------- */
const quickThumbInput = document.createElement("input");
quickThumbInput.type = "file";
quickThumbInput.accept = "image/*";
quickThumbInput.className = "hidden";
document.body.appendChild(quickThumbInput);

/* ============================================================
   DROPBOX UPLOAD (replaces ImgBB)
   ============================================================ */
async function uploadFileToDropbox(file) {
    // 1) Build unique path
    const extMap = { "image/gif": ".gif", "image/png": ".png", "image/webp": ".webp", "image/jpeg": ".jpg" };
    let ext = extMap[file.type] || "";
    if (!ext && file.name && file.name.includes(".")) {
        ext = "." + file.name.split(".").pop().toLowerCase();
    }
    if (!ext) ext = ".jpg";

    const isGif = file.type === "image/gif" || /\.gif$/i.test(file.name || "");
    const folder = isGif ? "/StreamHub/GIFs" : "/StreamHub/Thumbs";
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}${ext}`;
    const path = `${folder}/${fileName}`;

    // 2) Upload binary content
    const uploadRes = await fetch("https://content.dropboxapi.com/2/files/upload", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${DROPBOX_TOKEN}`,
            "Dropbox-API-Arg": JSON.stringify({
                path,
                mode: "add",
                autorename: true,
                mute: false
            }),
            "Content-Type": "application/octet-stream"
        },
        body: file
    });

    if (!uploadRes.ok) {
        throw new Error("Dropbox upload failed: " + await uploadRes.text());
    }
    const uploaded = await uploadRes.json();

    // 3) Create public shared link
    let shareUrl = null;
    const linkRes = await fetch("https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${DROPBOX_TOKEN}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            path: uploaded.path_display,
            settings: { requested_visibility: "public" }
        })
    });

    if (linkRes.ok) {
        const data = await linkRes.json();
        shareUrl = data.url;
    } else {
        const errText = await linkRes.text();
        if (errText.includes("shared_link_already_exists")) {
            const listRes = await fetch("https://api.dropboxapi.com/2/sharing/list_shared_links", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${DROPBOX_TOKEN}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ path: uploaded.path_display, direct_only: true })
            });
            if (listRes.ok) {
                const listData = await listRes.json();
                shareUrl = listData.links?.[0]?.url;
            }
        }
        if (!shareUrl) throw new Error("Share link failed: " + errText);
    }

    // 4) Convert to direct-render URL (works in <img>, CSS bg, etc.)
    try {
        const u = new URL(shareUrl);
        if (u.hostname === "www.dropbox.com" || u.hostname === "dropbox.com") {
            u.hostname = "dl.dropboxusercontent.com";
        }
        u.searchParams.delete("dl");
        u.searchParams.set("raw", "1");
        return u.toString();
    } catch {
        return shareUrl
            .replace(/www\.dropbox\.com/i, "dl.dropboxusercontent.com")
            .replace(/([?&])dl=0(&|$)/, "$1raw=1$2");
    }
}

/* Backwards-compatible alias — sab existing call sites isi naam ko call karte hain */
const uploadFileToImgBB = uploadFileToDropbox;

/* ---------- Mode Switch ---------- */
function setMode(mode) {
    state.mode = mode;
    const newBtn = $("modeNewBtn");
    const existBtn = $("modeExistingBtn");
    const thumbnailSection = $("thumbnailSection");
    const uploadBtn = $("upload");
    const newFields = $("newSeriesFields");
    const existFields = $("existingSeriesFields");
    const pill = $("seriesPreviewPill");

    if (mode === "new") {
        newBtn.className = "border-0 bg-[#557199] text-white shadow py-2.5 px-3.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-all";
        existBtn.className = "border-0 bg-transparent text-slate-500 hover:text-slate-800 py-2.5 px-3.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-all";
        uploadBtn.textContent = "UPLOAD NEW SERIES";
        newFields.classList.remove("hidden");
        existFields.classList.add("hidden");
        thumbnailSection.classList.remove("hidden");
        pill.classList.add("hidden");
        pill.classList.remove("flex");
    } else {
        existBtn.className = "border-0 bg-[#557199] text-white shadow py-2.5 px-3.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-all";
        newBtn.className = "border-0 bg-transparent text-slate-500 hover:text-slate-800 py-2.5 px-3.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-all";
        uploadBtn.textContent = "ADD EPISODES TO SERIES";
        newFields.classList.add("hidden");
        existFields.classList.remove("hidden");
        thumbnailSection.classList.add("hidden");
        updateSeriesPreview();
    }
}

$("modeNewBtn").addEventListener("click", () => setMode("new"));
$("modeExistingBtn").addEventListener("click", () => setMode("existing"));

/* ---------- Thumbnail Upload ---------- */
$("imageUpload").addEventListener("change", async () => {
    const file = $("imageUpload").files[0];
    if (!file) return;
    const result = $("result");
    result.className = "text-[11px] mt-1.5 min-h-[16px] text-emerald-600 font-medium";
    result.textContent = "Uploading thumbnail to Dropbox...";
    try {
        const url = await uploadFileToDropbox(file);
        $("thumb").value = url;
        result.textContent = "✔ Static thumbnail uploaded";
    } catch (err) {
        result.className = "text-[11px] mt-1.5 min-h-[16px] text-red-600 font-medium";
        result.textContent = "❌ Upload failed";
        console.error(err);
    }
});

/* ---------- Optional GIF Upload (Upload Studio) ---------- */
let uploadedGifUrlInForm = "";
$("gifUpload").addEventListener("change", async () => {
    const file = $("gifUpload").files[0];
    const result = $("gifUploadResult");
    if (!file) return;
    result.textContent = "Uploading GIF to Dropbox...";
    try {
        const url = await uploadFileToDropbox(file);
        uploadedGifUrlInForm = url;
        $("gifUrlInput").value = url;
        result.textContent = "✔ GIF uploaded (Ep 1 only)";
    } catch (err) {
        result.textContent = "❌ GIF upload failed";
        console.error(err);
    }
});

$("gifUrlInput").addEventListener("input", () => {
    uploadedGifUrlInForm = $("gifUrlInput").value.trim();
});

/* ============================================================
   EPISODE HELPERS
   ============================================================ */
async function getSeriesEpisodes(seriesName) {
    const res = await fetch(
        `${SUPABASE_URL}/rest/v1/videos?series_title=eq.${encodeURIComponent(seriesName)}&select=id,episode_number,thumbnail,title&order=episode_number.asc`,
        { headers }
    );
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
}

async function patchEpisodeThumbnail(episodeId, newThumbUrl) {
    const res = await fetch(
        `${SUPABASE_URL}/rest/v1/videos?id=eq.${encodeURIComponent(episodeId)}`,
        {
            method: "PATCH",
            headers: {
                ...headers,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ thumbnail: newThumbUrl })
        }
    );
    if (!res.ok) throw new Error(await res.text());
}

/* Static thumbnail finder (Ep 2 preferred, then any non-GIF) */
async function getSeriesStaticThumbnail(seriesName) {
    const eps = await getSeriesEpisodes(seriesName);
    const ep2 = eps.find(e => Number(e.episode_number) === 2 && e.thumbnail && !isGifUrl(e.thumbnail));
    if (ep2) return ep2.thumbnail;

    const anyStatic = eps.find(e => e.thumbnail && !isGifUrl(e.thumbnail));
    if (anyStatic) return anyStatic.thumbnail;

    try {
        const prev = localStorage.getItem(`animehub_prev_static_${seriesName}`);
        if (prev) return prev;
    } catch {}

    return FALLBACK_THUMB;
}

/* ============================================================
   UPDATE STATIC THUMBNAIL (SAFE — EP1 GIF preserved)
   ============================================================ */
async function updateSeriesStaticThumbnailInDB(seriesName, newThumbUrl) {
    const eps = await getSeriesEpisodes(seriesName);
    if (!eps.length) throw new Error("No episodes found for this series");

    const ep1 = eps.find(e => Number(e.episode_number) === 1) || eps[0];
    const ep1IsGif = isSeriesEp1Gif(seriesName, ep1);

    // Agar user ne GIF upload kiya "Update Static IMG" me, to sirf EP1 ko GIF banao
    if (isGifUrl(newThumbUrl)) {
        if (ep1.thumbnail && !isGifUrl(ep1.thumbnail)) {
            try { localStorage.setItem(`animehub_prev_static_${seriesName}`, ep1.thumbnail); } catch {}
        }
        await patchEpisodeThumbnail(ep1.id, newThumbUrl);
        setSeriesGifMarker(seriesName, true);
        return;
    }

    // Static image: EP1 ko chhodo agar wo GIF hai; baaki sabko update karo
    const otherEps = eps.filter(ep => ep.id !== ep1.id);
    if (otherEps.length) {
        for (const ep of otherEps) {
            await patchEpisodeThumbnail(ep.id, newThumbUrl);
        }
    }

    // Agar EP1 static tha (ya koi GIF nahi), to EP1 bhi update karo
    if (!ep1IsGif) {
        await patchEpisodeThumbnail(ep1.id, newThumbUrl);
    }

    try { localStorage.setItem(`animehub_prev_static_${seriesName}`, newThumbUrl); } catch {}
}

/* ---------- Quick Update Series Static Thumbnail ---------- */
quickThumbInput.addEventListener("change", async () => {
    const file = quickThumbInput.files[0];
    const seriesName = state.pendingThumbSeries;
    quickThumbInput.value = "";
    state.pendingThumbSeries = null;
    if (!file || !seriesName) return;

    try {
        showToast(`Uploading new static thumbnail for "${seriesName}"…`, "info");
        const url = await uploadFileToDropbox(file);
        await updateSeriesStaticThumbnailInDB(seriesName, url);
        showToast(`✔ Static thumbnail updated for "${seriesName}"`);
        await refreshAll();
    } catch (err) {
        console.error(err);
        showToast("Thumbnail update failed: " + err.message, "error");
    }
});

/* ============================================================
   GIF ADD / DELETE (ONLY EPISODE 1 THUMBNAIL)
   ============================================================ */
async function updateEpisode1Thumbnail(seriesName, newThumbUrl) {
    const eps = await getSeriesEpisodes(seriesName);
    if (!eps.length) throw new Error("No episodes found for this series");

    const ep1 = eps.find(e => Number(e.episode_number) === 1) || eps[0];
    const prevKey = `animehub_prev_static_${seriesName}`;

    // Save previous static thumbnail before replacing with GIF
    if (newThumbUrl && ep1.thumbnail && !isGifUrl(ep1.thumbnail) && !isSeriesEp1Gif(seriesName, ep1)) {
        try { localStorage.setItem(prevKey, ep1.thumbnail); } catch {}
    }

    await patchEpisodeThumbnail(ep1.id, newThumbUrl);
    setSeriesGifMarker(seriesName, true);
    return ep1.id;
}

async function restoreEpisode1StaticThumbnail(seriesName) {
    const eps = await getSeriesEpisodes(seriesName);
    if (!eps.length) throw new Error("No episodes found");

    const ep1 = eps.find(e => Number(e.episode_number) === 1) || eps[0];
    const prevKey = `animehub_prev_static_${seriesName}`;
    let staticUrl = "";

    try { staticUrl = localStorage.getItem(prevKey) || ""; } catch {}

    // Fallback 1: Episode 2 / next episode static thumbnail
    if (!staticUrl) {
        const other = eps.find(e => e.id !== ep1.id && e.thumbnail && !isGifUrl(e.thumbnail));
        if (other) staticUrl = other.thumbnail;
    }
    // Fallback 2: placeholder
    if (!staticUrl) staticUrl = FALLBACK_THUMB;

    await patchEpisodeThumbnail(ep1.id, staticUrl);
    setSeriesGifMarker(seriesName, false);
    return staticUrl;
}

/* ---------- GIF Modal ---------- */
let gifModalMode = "add"; // "add" | "delete"

function openGifModal(seriesName) {
    state.pendingGifSeries = seriesName;
    gifModalMode = "add";
    $("gifModalTitle").textContent = "Add GIF to Episode 1";
    $("gifModalSeries").textContent = `Series: ${seriesName}`;
    $("gifFileInput").value = "";
    $("gifUrlInputModal").value = "";
    $("gifModalStatus").textContent = "";
    $("gifModalPreviewWrap").classList.add("hidden");
    $("gifModalConfirm").textContent = "Apply GIF to EP 1";
    $("gifModal").classList.remove("hidden");
    $("gifModal").classList.add("flex");
}

function closeGifModal() {
    $("gifModal").classList.add("hidden");
    $("gifModal").classList.remove("flex");
    state.pendingGifSeries = null;
}

$("gifModalClose").onclick = closeGifModal;
$("gifModalCancel").onclick = closeGifModal;

$("gifUrlInputModal").addEventListener("input", () => {
    const val = $("gifUrlInputModal").value.trim();
    if (val) {
        $("gifModalPreviewImg").src = val;
        $("gifModalPreviewWrap").classList.remove("hidden");
    } else {
        $("gifModalPreviewWrap").classList.add("hidden");
    }
});

$("gifFileInput").addEventListener("change", () => {
    const file = $("gifFileInput").files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    $("gifModalPreviewImg").src = url;
    $("gifModalPreviewWrap").classList.remove("hidden");
});

$("gifModalConfirm").onclick = async () => {
    const seriesName = state.pendingGifSeries;
    if (!seriesName) return;

    const file = $("gifFileInput").files[0];
    let gifUrl = $("gifUrlInputModal").value.trim();

    if (!file && !gifUrl) {
        $("gifModalStatus").textContent = "❌ GIF file select karo ya GIF URL paste karo";
        return;
    }

    $("gifModalConfirm").disabled = true;
    $("gifModalStatus").textContent = "Applying...";

    try {
        if (file) {
            $("gifModalStatus").textContent = "Uploading GIF to Dropbox...";
            gifUrl = await uploadFileToDropbox(file);
        }

        await updateEpisode1Thumbnail(seriesName, gifUrl);
        $("gifModalStatus").textContent = "✔ Done!";
        showToast(`✔ GIF added to Episode 1 of "${seriesName}" (other episodes unchanged)`);
        closeGifModal();
        await refreshAll();
    } catch (err) {
        console.error(err);
        $("gifModalStatus").textContent = "❌ Failed: " + err.message;
        showToast("GIF add failed: " + err.message, "error");
    } finally {
        $("gifModalConfirm").disabled = false;
    }
};

/* ---------- Delete GIF (Restore Static Thumb on EP 1) ---------- */
async function handleDeleteGif(seriesName) {
    if (!seriesName) return;
    try {
        showToast(`Removing GIF from Episode 1 of "${seriesName}"…`, "info");
        await restoreEpisode1StaticThumbnail(seriesName);
        showToast(`✔ GIF removed — Episode 1 restored to static thumbnail`);
        await refreshAll();
    } catch (err) {
        console.error(err);
        showToast("Delete GIF failed: " + err.message, "error");
    }
}

/* ---------- URL Detection / Converters ---------- */
function convertDropboxURL(url) {
    try {
        if (url.includes("dropbox.com")) {
            const u = new URL(url);
            u.searchParams.set("raw", "1");
            u.searchParams.delete("dl");
            return u.toString();
        }
    } catch {}
    return url;
}

function convertTeraBoxURL(url) {
    try {
        const m = url.match(/\/s\/([a-zA-Z0-9_-]+)/);
        if (m) return `https://terabox.beer/watch/${m[1]}`;
    } catch {}
    return url;
}

function extractIframeSrc(iframe) {
    const m = iframe.match(/src\s*=\s*["']([^"']+)["']/i);
    return m ? m[1] : null;
}

function makeSafeIframe(url) {
    const safeURL = new URL(url);
    if (!["http:", "https:"].includes(safeURL.protocol)) {
        throw new Error("Invalid iframe URL");
    }
    return `<iframe src="${safeURL.href}" width="100%" height="100%" frameborder="0" scrolling="no" sandbox="allow-scripts allow-same-origin" allowfullscreen></iframe>`;
}

function detectType(input) {
    input = input.trim();
    if (input.startsWith("<iframe")) {
        const src = extractIframeSrc(input);
        if (!src) throw new Error("Invalid iframe");
        return { type: "iframe", url: makeSafeIframe(src) };
    }
    if (input.includes("terabox.com") || input.includes("1024terabox.com")) {
        return { type: "iframe", url: makeSafeIframe(convertTeraBoxURL(input)) };
    }
    if (input.includes("dropbox.com")) {
        return { type: "video", url: convertDropboxURL(input) };
    }
    const parsed = new URL(input);
    if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Invalid video URL");
    }
    return { type: "video", url: input };
}

/* ---------- Series Dropdown ---------- */
async function loadSeriesDropdown() {
    const select = $("existingSeriesSelect");
    const pill = $("seriesPreviewPill");

    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_series_list`, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({})
        });
        if (!res.ok) throw new Error(await res.text());
        state.seriesList = await res.json();

        if (!state.seriesList.length) {
            select.innerHTML = `<option value="">No series yet — create one first</option>`;
            pill.classList.add("hidden");
            pill.classList.remove("flex");
            return;
        }

        const current = select.value;
        select.innerHTML = `<option value="">— Choose a series —</option>` +
            state.seriesList.map(s => `
                <option value="${escapeHTML(s.series_title)}">
                    ${escapeHTML(s.series_title)} (${s.episode_count} eps)
                </option>
            `).join("");

        if (current && state.seriesList.some(s => s.series_title === current)) {
            select.value = current;
        }
        if (state.mode === "existing") updateSeriesPreview();
    } catch (err) {
        console.error("Series dropdown error:", err);
        select.innerHTML = `<option value="">Failed to load series</option>`;
    }
}

function updateSeriesPreview() {
    const name = $("existingSeriesSelect").value;
    const pill = $("seriesPreviewPill");
    const found = state.seriesList.find(s => s.series_title === name);
    if (!found) {
        pill.classList.add("hidden");
        pill.classList.remove("flex");
        return;
    }
    const nextEp = Number(found.max_episode || found.episode_count || 0) + 1;
    $("previewSeriesImg").src = found.thumbnail || FALLBACK_THUMB;
    $("previewSeriesName").textContent = found.series_title;
    $("previewSeriesStats").textContent = `${found.episode_count} episodes • Next: EP ${nextEp}`;
    pill.classList.remove("hidden");
    pill.classList.add("flex");
}

$("existingSeriesSelect").addEventListener("change", updateSeriesPreview);

/* ---------- Video Link Live Preview ---------- */
function updateVideoLinkPreview() {
    const preview = $("videoPreview");
    if (!preview) return;
    const text = $("videos").value;
    const links = text.split(/\r?\n/).map(v => v.trim()).filter(Boolean);

    if (!links.length) {
        preview.textContent = "";
        return;
    }

    let valid = 0, invalid = 0;
    const types = { video: 0, iframe: 0 };
    links.forEach(link => {
        try {
            const d = detectType(link);
            valid++;
            types[d.type] = (types[d.type] || 0) + 1;
        } catch {
            invalid++;
        }
    });

    const parts = [];
    if (types.video) parts.push(`${types.video} video`);
    if (types.iframe) parts.push(`${types.iframe} iframe`);

    let msg = `${valid} valid link${valid !== 1 ? "s" : ""}`;
    if (parts.length) msg += ` (${parts.join(", ")})`;
    if (invalid) msg += ` • ${invalid} invalid`;

    preview.textContent = msg;
    preview.className = `mt-1.5 text-[11px] font-medium ${invalid ? "text-amber-600" : "text-emerald-600"}`;
}

$("videos").addEventListener("input", updateVideoLinkPreview);

/* ---------- Validation ---------- */
function validateUploadInputs() {
    const links = $("videos").value.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
    if (!links.length) {
        showToast("Please paste at least one video link", "error");
        $("videos").focus();
        return null;
    }

    const invalidLines = [];
    links.forEach((link, i) => {
        try { detectType(link); } catch { invalidLines.push(i + 1); }
    });
    if (invalidLines.length) {
        showToast(`Invalid link(s) on line: ${invalidLines.join(", ")}`, "error");
        return null;
    }

    if (state.mode === "new") {
        const seriesName = $("series").value.trim();
        const thumb = $("thumb").value.trim();
        if (!seriesName) {
            showToast("Please enter a series name", "error");
            $("series").focus();
            return null;
        }
        if (!thumb) {
            showToast("Please add a static thumbnail", "error");
            $("thumb").focus();
            return null;
        }
        let gifUrl = ($("gifUrlInput").value || uploadedGifUrlInForm || "").trim();
        return { seriesName, thumb, gifUrl, links };
    } else {
        const seriesName = $("existingSeriesSelect").value.trim();
        if (!seriesName) {
            showToast("Please select a series first", "error");
            $("existingSeriesSelect").focus();
            return null;
        }
        return { seriesName, links };
    }
}

/* ---------- Upload Episodes ---------- */
$("upload").addEventListener("click", uploadSeriesOrEpisodes);

async function uploadSeriesOrEpisodes() {
    if (state.busy) return;
    const validated = validateUploadInputs();
    if (!validated) return;

    const { seriesName, links } = validated;
    const button = $("upload");
    const status = $("status");
    const progressWrap = $("uploadProgressWrapper");
    const progressBar = $("uploadProgress");

    state.busy = true;
    button.disabled = true;
    progressWrap.classList.remove("hidden");
    progressBar.style.width = "0%";

    try {
        if (state.mode === "new") {
            status.textContent = "Preparing episodes…";

            const check = await fetch(
                `${SUPABASE_URL}/rest/v1/videos?series_title=eq.${encodeURIComponent(seriesName)}&select=episode_number&order=episode_number.desc&limit=1`,
                { headers }
            );
            if (!check.ok) throw new Error(await check.text());
            const existing = await check.json();
            const startEp = (existing[0]?.episode_number || 0) + 1;

            let gifUrl = (validated.gifUrl || "").trim();
            const gifFile = $("gifUpload").files[0];
            if (!gifUrl && gifFile) {
                status.textContent = "Uploading Episode 1 GIF to Dropbox…";
                gifUrl = await uploadFileToDropbox(gifFile);
            }

            if (gifUrl && !isGifUrl(validated.thumb)) {
                try { localStorage.setItem(`animehub_prev_static_${seriesName}`, validated.thumb); } catch {}
            }

            const uploadData = links.map((link, i) => {
                const detected = detectType(link);
                const ep = startEp + i;
                const isEpisodeOne = ep === 1;
                return {
                    title: `${seriesName} EP ${ep}`,
                    series_title: seriesName,
                    episode_number: ep,
                    // Only Episode 1 gets GIF if provided; others get static thumb
                    thumbnail: (isEpisodeOne && gifUrl) ? gifUrl : validated.thumb,
                    video_link: detected.url,
                    type: detected.type,
                    views: 0
                };
            });

            if (gifUrl) setSeriesGifMarker(seriesName, true);

            status.textContent = `Uploading ${uploadData.length} episode${uploadData.length > 1 ? "s" : ""}…`;
            progressBar.style.width = "50%";

            const res = await fetch(`${SUPABASE_URL}/rest/v1/videos`, {
                method: "POST",
                headers: {
                    ...headers,
                    "Content-Type": "application/json",
                    "Prefer": "return=representation"
                },
                body: JSON.stringify(uploadData)
            });
            if (!res.ok) throw new Error(await res.text());
            const uploaded = await res.json();

            progressBar.style.width = "100%";
            status.textContent = `✔ ${uploaded.length} episode${uploaded.length > 1 ? "s" : ""} uploaded`;
            showToast(`Uploaded ${uploaded.length} episode(s) to "${seriesName}"`);

            $("series").value = "";
            $("thumb").value = "";
            $("imageUpload").value = "";
            $("result").textContent = "";
            $("gifUpload").value = "";
            $("gifUrlInput").value = "";
            $("gifUploadResult").textContent = "";
            uploadedGifUrlInForm = "";
        } else {
            // Existing series: har naye episode ko STATIC thumbnail do (Ep 1 GIF copy na ho)
            const staticThumb = await getSeriesStaticThumbnail(seriesName);
            let added = 0;

            for (let i = 0; i < links.length; i++) {
                status.textContent = `Adding episode ${i + 1} of ${links.length}…`;
                const detected = detectType(links[i]);

                const rpc = await fetch(`${SUPABASE_URL}/rest/v1/rpc/add_series_episode`, {
                    method: "POST",
                    headers: { ...headers, "Content-Type": "application/json" },
                    body: JSON.stringify({
                        p_series_title: seriesName,
                        p_video_link: detected.url,
                        p_title: null,
                        p_episode_number: null,
                        p_thumbnail: staticThumb,  // <-- IMPORTANT: static thumb, not null
                        p_type: detected.type
                    })
                });
                if (!rpc.ok) throw new Error(await rpc.text());
                added++;
                progressBar.style.width = `${Math.round(((i + 1) / links.length) * 100)}%`;
            }
            status.textContent = `✔ ${added} episode(s) added to "${seriesName}"`;
            showToast(`Added ${added} episode(s) to "${seriesName}"`);
        }

        $("videos").value = "";
        updateVideoLinkPreview();
        await refreshAll();
    } catch (err) {
        console.error(err);
        status.textContent = "❌ Upload failed";
        showToast("Upload failed: " + err.message, "error");
    } finally {
        state.busy = false;
        button.disabled = false;
        setTimeout(() => {
            progressWrap.classList.add("hidden");
            progressBar.style.width = "0%";
        }, 800);
    }
}

/* ---------- Load Data / Grouping ---------- */
async function loadLibrary() {
    try {
        const res = await fetch(
            `${SUPABASE_URL}/rest/v1/videos?select=id,title,series_title,episode_number,thumbnail,views,type,video_link,created_at&order=created_at.desc`,
            { headers }
        );
        if (!res.ok) throw new Error(await res.text());
        state.videos = await res.json();
        buildGroupedSeries();
        renderDashboard();
        renderLibrary();
        renderGifManager();
        renderQuickDelete();
    } catch (err) {
        console.error(err);
        $("list").innerHTML = `<p class="text-center text-red-600 py-8 text-[13px]">Failed to load library.</p>`;
    }
}

function buildGroupedSeries() {
    const groups = {};
    state.videos.forEach(v => {
        const name = (v.series_title || v.title || "Untitled").trim();
        if (!groups[name]) groups[name] = [];
        groups[name].push(v);
    });

    state.groupedSeries = Object.entries(groups).map(([name, eps]) => {
        eps.sort((a, b) => Number(a.episode_number || 999999) - Number(b.episode_number || 999999));
        const ep1 = eps.find(e => Number(e.episode_number) === 1) || eps[0];
        const totalViews = eps.reduce((s, e) => s + Number(e.views || 0), 0);
        const latest = Math.max(...eps.map(e => new Date(e.created_at || 0).getTime()));

        const ep1IsGif = isSeriesEp1Gif(name, ep1);

        // Series cover ke liye static thumbnail: Ep 2 pehle, phir koi non-GIF, phir prev static
        let staticThumb =
            eps.find(e => Number(e.episode_number) === 2 && e.thumbnail && !isGifUrl(e.thumbnail))?.thumbnail ||
            eps.find(e => e.thumbnail && !isGifUrl(e.thumbnail))?.thumbnail ||
            "";

        if (!staticThumb) {
            try { staticThumb = localStorage.getItem(`animehub_prev_static_${name}`) || ""; } catch {}
        }
        if (!staticThumb) staticThumb = ep1?.thumbnail || "";

        return {
            name,
            episodes: eps,
            ep1,
            totalViews,
            latest,
            ep1IsGif,
            thumbnail: staticThumb
        };
    });
}

/* ---------- Dashboard Render (Photo Layout) ---------- */
function renderDashboard() {
    const seriesList = state.groupedSeries;
    const totalSeries = seriesList.length;
    const totalEpisodes = state.videos.length;
    const totalViews = state.videos.reduce((s, v) => s + Number(v.views || 0), 0);
    const gifCount = seriesList.filter(s => s.ep1IsGif).length;

    $("statSeries").textContent = formatNumber(totalSeries);
    $("statEpisodes").textContent = formatNumber(totalEpisodes);
    $("statViews").textContent = formatCompact(totalViews);
    $("statGifSeries").textContent = `GIF Hero Active: ${gifCount} series`;

    const top = [...seriesList].sort((a, b) => b.totalViews - a.totalViews).slice(0, 5);
    $("topSeriesList").innerHTML = top.length
        ? top.map((s, i) => `
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-0 last:pb-0">
                <div class="min-w-0">
                    <div class="text-[12px] font-bold text-slate-700 truncate">${i + 1}. ${escapeHTML(s.name)}</div>
                    <div class="text-[10.5px] text-slate-400">${s.episodes.length} eps • ${s.ep1IsGif ? "🎞️ GIF" : "Static"}</div>
                </div>
                <div class="text-[11px] font-extrabold text-[#557199] tabular-nums shrink-0">${formatCompact(s.totalViews)}</div>
            </div>
        `).join("")
        : `<p class="text-xs text-slate-400 text-center py-6">No series yet</p>`;

    renderWaveChart(top);

    const bars = [
        { label: "GIF Hero Series", val: gifCount, max: totalSeries, color: "#557199" },
        { label: "Static Only Series", val: totalSeries - gifCount, max: totalSeries, color: "#6ee0cd" },
        { label: "Video Format Episodes", val: state.videos.filter(v => v.type !== "iframe").length, max: Math.max(1, totalEpisodes), color: "#a35bd6" }
    ];
    $("dubBars").innerHTML = bars.map(b => {
        const pct = b.max ? Math.round((b.val / b.max) * 100) : 0;
        return `
            <div>
                <div class="flex justify-between text-[10.5px] font-semibold text-slate-600 mb-1">
                    <span>${b.label}</span>
                    <span>${b.val} (${pct}%)</span>
                </div>
                <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full rounded-full transition-all" style="width:${pct}%;background:${b.color}"></div>
                </div>
            </div>
        `;
    }).join("");

    const videoEp = state.videos.filter(v => (v.type || "video") !== "iframe").length;
    const iframeEp = totalEpisodes - videoEp;
    const formatBars = [
        { label: "Direct Video (MP4/Dropbox)", val: videoEp, max: Math.max(1, totalEpisodes), color: "#f97316" },
        { label: "Iframe / TeraBox", val: iframeEp, max: Math.max(1, totalEpisodes), color: "#7d94d4" }
    ];
    $("formatBars").innerHTML = formatBars.map(b => {
        const pct = Math.round((b.val / b.max) * 100);
        return `
            <div>
                <div class="flex justify-between text-[10.5px] font-semibold text-slate-600 mb-1">
                    <span>${b.label}</span>
                    <span>${b.val} (${pct}%)</span>
                </div>
                <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full rounded-full" style="width:${pct}%;background:${b.color}"></div>
                </div>
            </div>
        `;
    }).join("");

    const gifPct = totalSeries ? Math.round((gifCount / totalSeries) * 100) : 0;
    $("gifDonutPct").textContent = `${gifPct}%`;
    const circumference = 2 * Math.PI * 46;
    $("gifDonutRing").setAttribute("stroke-dasharray", circumference.toFixed(1));
    $("gifDonutRing").setAttribute("stroke-dashoffset", (circumference * (1 - gifPct / 100)).toFixed(1));
}

function renderWaveChart(topSeries) {
    const g = $("wavePaths");
    if (!g) return;

    const vals = topSeries.length
        ? topSeries.map(s => Math.max(10, s.totalViews))
        : [120, 80, 180, 90, 150, 200, 110, 170, 130, 190];

    const w = 600, h = 220, padX = 15, baseY = 205;

    function makeWave(data, color, gradId, yScale) {
        const max = Math.max(...data, 1);
        const pts = data.map((v, i) => {
            const x = padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2);
            const y = baseY - (v / max) * (yScale || 130) - 15;
            return [x, y];
        });

        if (pts.length === 1) pts.push([w - padX, pts[0][1]]);

        let d = `M ${pts[0][0]} ${pts[0][1]}`;
        for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1];
            const curr = pts[i];
            const cx = (prev[0] + curr[0]) / 2;
            d += ` Q ${cx} ${prev[1]}, ${curr[0]} ${curr[1]}`;
        }
        const areaD = `${d} L ${pts[pts.length - 1][0]} ${baseY} L ${pts[0][0]} ${baseY} Z`;
        return `
            <path d="${areaD}" fill="url(#${gradId})" opacity="0.9"/>
            <path d="${d}" fill="none" stroke="${color}" stroke-width="3" class="wave-line"/>
        `;
    }

    const wave1 = makeWave(vals, "#f97316", "gradOrange", 130);
    const wave2 = makeWave(vals.map(v => v * 0.65).reverse(), "#fbbf24", "gradYellow", 110);
    const wave3 = makeWave(vals.map(v => v * 0.85).slice(1), "#e879f9", "gradPink", 90);

    g.innerHTML = wave1 + wave2 + wave3;
}

/* ---------- Library Rendering ---------- */
function renderLibrary() {
    const list = $("list");
    const query = ($("filterInput").value || "").trim().toLowerCase();
    const sortBy = $("sortSelect")?.value || "recent";

    let entries = [...state.groupedSeries];

    if (query) {
        entries = entries.filter(e =>
            e.name.toLowerCase().includes(query) ||
            e.episodes.some(ep => (ep.title || "").toLowerCase().includes(query))
        );
    }

    entries.sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "views") return b.totalViews - a.totalViews;
        if (sortBy === "episodes") return b.episodes.length - a.episodes.length;
        return b.latest - a.latest;
    });

    if (!entries.length) {
        list.innerHTML = `
            <div class="text-center py-12">
                <div class="text-4xl mb-2 opacity-50">📭</div>
                <p class="text-slate-400 text-[13px]">${query ? "No matching series found." : "No series uploaded yet."}</p>
            </div>`;
        return;
    }

    list.innerHTML = entries.map((entry, idx) => {
        const { name, episodes, totalViews, thumbnail, ep1IsGif } = entry;

        const epRows = episodes.map(ep => `
            <div class="flex justify-between items-center gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl mt-2 text-xs">
                <div class="min-w-0 flex-1 flex items-center gap-2.5">
                    <img src="${escapeHTML(ep.thumbnail || FALLBACK_THUMB)}" onerror="this.src='${FALLBACK_THUMB}'" class="w-10 h-10 rounded-lg object-cover bg-black border border-slate-200 shrink-0" alt="">
                    <div class="min-w-0">
                        <strong class="text-slate-800 block truncate">${escapeHTML(ep.title)} ${isGifUrl(ep.thumbnail) ? '<span class="text-[9.5px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold">GIF</span>' : ''}</strong>
                        <div class="text-[10.5px] text-slate-500">
                            ${formatNumber(ep.views)} views • ${escapeHTML(ep.type || "video")}
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" data-action="copy-link" data-link="${escapeHTML(ep.video_link || "")}"
                            title="Copy episode link"
                            class="border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 px-2 py-1 rounded-lg text-[11px] cursor-pointer">
                        🔗
                    </button>
                    <span class="bg-[#557199]/10 border border-[#557199]/20 text-[#557199] px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap">
                        EP ${ep.episode_number ?? "-"}
                    </span>
                </div>
            </div>
        `).join("");

        return `
            <div class="bg-white border border-slate-200 hover:border-[#557199]/40 rounded-2xl overflow-hidden transition shadow-sm">
                <div class="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div class="flex items-center gap-3.5 flex-1 min-w-0">
                        <img src="${escapeHTML(thumbnail || FALLBACK_THUMB)}"
                             onerror="this.src='${FALLBACK_THUMB}'"
                             class="w-24 h-20 object-cover rounded-xl bg-black border border-slate-200 shadow shrink-0" alt="Cover">
                        <div class="min-w-0">
                            <h3 class="font-bold text-[13.5px] text-slate-800 leading-snug break-words">${escapeHTML(name)}</h3>
                            <p class="mt-1 text-[11.5px] text-slate-500">
                                ${episodes.length} Episodes • ${formatNumber(totalViews)} Views
                            </p>
                            <div class="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                ${ep1IsGif
                                    ? `<span class="text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">🎞️ EP 1 GIF Active</span>`
                                    : `<span class="text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200 px-2 py-0.5 rounded-full">Static EP 1</span>`
                                }
                            </div>
                        </div>
                    </div>

                    <div class="flex flex-wrap sm:flex-col gap-2 shrink-0 sm:w-[150px]">
                        <button type="button" data-action="toggle" data-idx="${idx}"
                                class="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center">
                            Episodes (${episodes.length})
                        </button>
                        <button type="button" data-action="quick-add" data-series="${escapeHTML(name)}"
                                class="border border-[#557199]/40 bg-[#557199]/10 hover:bg-[#557199]/20 text-[#40587c] px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center">
                            + Add Episodes
                        </button>
                        <button type="button" data-action="update-img" data-series="${escapeHTML(name)}"
                                class="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center">
                            Update Static IMG
                        </button>
                        <button type="button" data-action="add-gif" data-series="${escapeHTML(name)}"
                                class="border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 px-3 py-1.5 rounded-xl text-[11.5px] font-bold cursor-pointer transition text-center">
                            🎞️ Add GIF (EP 1)
                        </button>
                        <button type="button" data-action="delete-gif" data-series="${escapeHTML(name)}"
                                class="border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center">
                            🗑 Delete GIF
                        </button>
                        <a href="delete.html?series=${encodeURIComponent(name)}"
                           class="no-underline border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-600 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition text-center">
                            Manage / Delete
                        </a>
                    </div>
                </div>

                <div id="ep-box-${idx}" class="hidden px-4 pb-4 pt-2 border-t border-slate-200 bg-slate-50/60">
                    ${episodes.length ? epRows : '<p class="text-center text-slate-400 py-4 text-xs">No episodes yet.</p>'}
                </div>
            </div>
        `;
    }).join("");
}

$("list").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "toggle") {
        const el = $(`ep-box-${btn.dataset.idx}`);
        if (el) el.classList.toggle("hidden");
    } else if (action === "quick-add") {
        quickSelectSeries(btn.dataset.series);
    } else if (action === "update-img") {
        state.pendingThumbSeries = btn.dataset.series;
        quickThumbInput.click();
    } else if (action === "add-gif") {
        openGifModal(btn.dataset.series);
    } else if (action === "delete-gif") {
        handleDeleteGif(btn.dataset.series);
    } else if (action === "copy-link") {
        const link = btn.dataset.link;
        if (!link) return showToast("No link available", "error");
        navigator.clipboard.writeText(link)
            .then(() => showToast("Link copied to clipboard"))
            .catch(() => showToast("Failed to copy link", "error"));
    }
});

function quickSelectSeries(seriesName) {
    switchTab("upload");
    setMode("existing");
    const select = $("existingSeriesSelect");
    const exists = Array.from(select.options).some(o => o.value === seriesName);
    if (!exists && seriesName) {
        const opt = document.createElement("option");
        opt.value = seriesName;
        opt.textContent = seriesName;
        select.appendChild(opt);
    }
    select.value = seriesName;
    updateSeriesPreview();
    setTimeout(() => $("videos").focus(), 250);
}

/* ---------- GIF Manager View ---------- */
function renderGifManager() {
    const wrap = $("gifManagerList");
    const list = [...state.groupedSeries];

    if (!list.length) {
        wrap.innerHTML = `<p class="text-center text-slate-400 py-8 text-[13px] col-span-2">No series available.</p>`;
        return;
    }

    wrap.innerHTML = list.map(s => `
        <div class="border border-slate-200 rounded-2xl p-3.5 bg-slate-50 flex items-center gap-3.5">
            <img src="${escapeHTML(s.ep1?.thumbnail || FALLBACK_THUMB)}"
                 onerror="this.src='${FALLBACK_THUMB}'"
                 class="w-20 h-24 object-cover rounded-xl bg-black border border-slate-200 shrink-0" alt="">
            <div class="min-w-0 flex-1">
                <div class="text-[13px] font-bold text-slate-800 truncate">${escapeHTML(s.name)}</div>
                <div class="text-[11px] text-slate-500 mt-0.5">${s.episodes.length} eps • ${formatCompact(s.totalViews)} views</div>
                <div class="mt-1.5">
                    ${s.ep1IsGif
                        ? `<span class="text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">🎞️ Episode 1 GIF Active</span>`
                        : `<span class="text-[10px] font-bold bg-white text-slate-500 border border-slate-200 px-2 py-0.5 rounded-full">Episode 1 Static</span>`
                    }
                </div>
                <div class="flex gap-2 mt-2.5 flex-wrap">
                    <button type="button" data-gif-action="add" data-series="${escapeHTML(s.name)}"
                            class="border border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition">
                        ${s.ep1IsGif ? "🔄 Change GIF" : "➕ Add GIF"}
                    </button>
                    <button type="button" data-gif-action="delete" data-series="${escapeHTML(s.name)}"
                            ${!s.ep1IsGif ? "disabled" : ""}
                            class="border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition">
                        🗑 Delete GIF
                    </button>
                </div>
            </div>
        </div>
    `).join("");
}

$("gifManagerList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-gif-action]");
    if (!btn) return;
    const { gifAction, series } = btn.dataset;
    if (gifAction === "add") openGifModal(series);
    if (gifAction === "delete") handleDeleteGif(series);
});

/* ---------- Quick Delete View ---------- */
function renderQuickDelete() {
    const wrap = $("quickDeleteList");
    const list = [...state.groupedSeries].sort((a, b) => b.latest - a.latest);

    if (!list.length) {
        wrap.innerHTML = `<p class="text-center text-slate-400 py-8 text-[13px]">No series found.</p>`;
        return;
    }

    wrap.innerHTML = list.map(s => `
        <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
            <div class="flex items-center gap-3 min-w-0">
                <img src="${escapeHTML(s.thumbnail || FALLBACK_THUMB)}" onerror="this.src='${FALLBACK_THUMB}'" class="w-14 h-11 object-cover rounded-lg bg-black border border-slate-200 shrink-0" alt="">
                <div class="min-w-0">
                    <div class="text-[12.5px] font-bold text-slate-800 truncate">${escapeHTML(s.name)}</div>
                    <div class="text-[10.5px] text-slate-500">${s.episodes.length} eps • ${formatNumber(s.totalViews)} views</div>
                </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <a href="delete.html?series=${encodeURIComponent(s.name)}"
                   class="no-underline px-3 py-1.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-[11px] font-bold transition">
                    Delete / Manage
                </a>
            </div>
        </div>
    `).join("");
}

/* ---------- Search / Sort ---------- */
$("filterInput").addEventListener("input", debounce(renderLibrary, 180));
$("sortSelect").addEventListener("change", renderLibrary);

$("globalSearch").addEventListener("input", () => {
    const val = $("globalSearch").value.trim();
    $("filterInput").value = val;
    switchTab("library");
    renderLibrary();
});

/* ---------- Refresh All ---------- */
async function refreshAll() {
    await Promise.all([loadLibrary(), loadSeriesDropdown()]);
}

$("refreshDashBtn").addEventListener("click", async () => {
    showToast("Refreshing data…", "info");
    await refreshAll();
    showToast("✔ Data refreshed");
});

/* ---------- Keyboard Shortcut ---------- */
document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (!$("view-upload").classList.contains("hidden")) {
            e.preventDefault();
            $("upload").click();
        }
    }
});

/* ---------- Boot ---------- */
setMode("new");
refreshAll();
