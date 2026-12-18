/* ============================================================
   StreamHub Studio — Admin Panel Logic
   ------------------------------------------------------------
   • Create new series or add episodes to existing series
   • Library with search, sort, expandable episode list
   • Update series thumbnail (quick upload)
   • Copy episode link to clipboard
   • Toast notifications + upload progress
   ============================================================ */

/* ---------- Config ---------- */
const SUPABASE_URL = "https://lwrijyzrkrplpnyjoljh.supabase.co";
const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3cmlqeXpya3JwbHBueWpvbGpoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4OTk0NTcsImV4cCI6MjExMjQ3NTQ1N30.NQWq1QrPaE99snPB-miIDw3yAnti6XR_NKEzN-jdLdI";
const IMGBB_KEY = "51003ac5ab998ab8cca3e10be95e90eb";

const headers = {
    "apikey": API_KEY,
    "Authorization": `Bearer ${API_KEY}`
};

/* ---------- State ---------- */
const state = {
    mode: "new",
    seriesList: [],
    videos: [],
    pendingThumbSeries: null,
    busy: false
};

/* ---------- DOM helpers ---------- */
const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
}

function formatNumber(n) {
    return Number(n || 0).toLocaleString();
}

function debounce(fn, delay = 250) {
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
    el.style.borderColor = {
        success: "rgba(34,197,94,0.55)",
        error: "rgba(239,68,68,0.55)",
        info: "rgba(99,91,255,0.55)"
    }[type] || "rgba(34,197,94,0.55)";

    el.classList.remove("opacity-0", "translate-y-4");
    el.classList.add("opacity-100", "translate-y-0");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        el.classList.remove("opacity-100", "translate-y-0");
        el.classList.add("opacity-0", "translate-y-4");
    }, 3200);
}

/* ---------- Hidden quick-thumbnail input ---------- */
const quickThumbInput = document.createElement("input");
quickThumbInput.type = "file";
quickThumbInput.accept = "image/*";
quickThumbInput.className = "hidden";
document.body.appendChild(quickThumbInput);

/* ---------- Mode switching ---------- */
function setMode(mode) {
    state.mode = mode;

    const newBtn = $("modeNewBtn");
    const existBtn = $("modeExistingBtn");
    const thumbnailSection = $("thumbnailSection");
    const uploadBtn = $("upload");
    const newFields = $("newSeriesFields");
    const existFields = $("existingSeriesFields");
    const pill = $("seriesPreviewPill");

    const active = ["bg-primary", "text-white", "shadow-[0_4px_16px_rgba(99,91,255,0.4)]"];
    const inactive = ["bg-transparent", "text-slate-400", "hover:text-white"];

    if (mode === "new") {
        newBtn.classList.add(...active); newBtn.classList.remove(...inactive);
        existBtn.classList.remove(...active); existBtn.classList.add(...inactive);
        uploadBtn.textContent = "UPLOAD NEW SERIES";
        newFields.classList.remove("hidden");
        existFields.classList.add("hidden");
        thumbnailSection.classList.remove("hidden");
        pill.classList.add("hidden");
        pill.classList.remove("flex");
    } else {
        existBtn.classList.add(...active); existBtn.classList.remove(...inactive);
        newBtn.classList.remove(...active); newBtn.classList.add(...inactive);
        uploadBtn.textContent = "ADD EPISODES TO SERIES";
        newFields.classList.add("hidden");
        existFields.classList.remove("hidden");
        thumbnailSection.classList.add("hidden");
        updateSeriesPreview();
    }
}

$("modeNewBtn").addEventListener("click", () => setMode("new"));
$("modeExistingBtn").addEventListener("click", () => setMode("existing"));

/* ---------- ImgBB upload ---------- */
async function uploadFileToImgBB(file) {
    const form = new FormData();
    form.append("image", file);
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_KEY}`, {
        method: "POST",
        body: form
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.data?.url) {
        throw new Error("ImgBB upload failed");
    }
    return data.data.url;
}

async function uploadThumbnail() {
    const file = $("imageUpload").files[0];
    if (!file) return;

    const result = $("result");
    result.classList.remove("text-red-400");
    result.classList.add("text-accent");
    result.textContent = "Uploading thumbnail...";

    try {
        const url = await uploadFileToImgBB(file);
        $("thumb").value = url;
        result.textContent = "✔ Thumbnail uploaded";
    } catch (err) {
        result.classList.remove("text-accent");
        result.classList.add("text-red-400");
        result.textContent = "❌ Thumbnail upload failed";
        console.error(err);
    }
}

$("imageUpload").addEventListener("change", uploadThumbnail);

/* ---------- Update series thumbnail ---------- */
async function updateSeriesThumbnailInDB(seriesName, newThumbUrl) {
    const res = await fetch(
        `${SUPABASE_URL}/rest/v1/videos?series_title=eq.${encodeURIComponent(seriesName)}`,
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

quickThumbInput.addEventListener("change", async () => {
    const file = quickThumbInput.files[0];
    const seriesName = state.pendingThumbSeries;
    quickThumbInput.value = "";
    state.pendingThumbSeries = null;

    if (!file || !seriesName) return;

    try {
        showToast(`Uploading new thumbnail for "${seriesName}"…`, "info");
        const url = await uploadFileToImgBB(file);

        showToast(`Updating database…`, "info");
        await updateSeriesThumbnailInDB(seriesName, url);

        showToast(`✔ Thumbnail updated for "${seriesName}"`);
        await Promise.all([loadLibrary(), loadSeriesDropdown()]);
    } catch (err) {
        console.error(err);
        showToast("Thumbnail update failed: " + err.message, "error");
    }
});

/* ---------- URL detection / conversion ---------- */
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

/* ---------- Series dropdown ---------- */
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
    $("previewSeriesImg").src = found.thumbnail || "https://placehold.co/80x60/161c2b/94a3b8?text=No+Img";
    $("previewSeriesName").textContent = found.series_title;
    $("previewSeriesStats").textContent =
        `${found.episode_count} episodes • Next: EP ${nextEp}`;

    pill.classList.remove("hidden");
    pill.classList.add("flex");
}

$("existingSeriesSelect").addEventListener("change", updateSeriesPreview);

/* ---------- Live video link preview ---------- */
function updateVideoLinkPreview() {
    const preview = $("videoPreview");
    if (!preview) return;

    const text = $("videos").value;
    const links = text.split(/\r?\n/).map(v => v.trim()).filter(Boolean);

    if (!links.length) {
        preview.textContent = "";
        preview.className = "mt-1.5 text-[11.5px] font-medium";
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
    preview.className = `mt-1.5 text-[11.5px] font-medium ${invalid ? "text-amber-400" : "text-emerald-400"}`;
}

$("videos").addEventListener("input", updateVideoLinkPreview);

/* ---------- Validation ---------- */
function validateUploadInputs() {
    document.querySelectorAll(".field-error").forEach(el => el.remove());

    const links = $("videos").value.split(/\r?\n/).map(v => v.trim()).filter(Boolean);

    if (!links.length) {
        showToast("Please paste at least one video link", "error");
        $("videos").focus();
        return null;
    }

    // Validate each link
    const invalidLines = [];
    links.forEach((link, i) => {
        try { detectType(link); } catch { invalidLines.push(i + 1); }
    });
    if (invalidLines.length) {
        showToast(
            `Invalid link${invalidLines.length > 1 ? "s" : ""} on line${invalidLines.length > 1 ? "s" : ""}: ${invalidLines.join(", ")}`,
            "error"
        );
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
            showToast("Please add a thumbnail (upload or paste URL)", "error");
            $("thumb").focus();
            return null;
        }
        return { seriesName, thumb, links };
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

/* ---------- Upload ---------- */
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

            const uploadData = links.map((link, i) => {
                const detected = detectType(link);
                const ep = startEp + i;
                return {
                    title: `${seriesName} EP ${ep}`,
                    series_title: seriesName,
                    episode_number: ep,
                    thumbnail: validated.thumb,
                    video_link: detected.url,
                    type: detected.type,
                    views: 0
                };
            });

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
            showToast(`Uploaded ${uploaded.length} episode${uploaded.length > 1 ? "s" : ""} to "${seriesName}"`);

            // Reset new-series fields
            $("series").value = "";
            $("thumb").value = "";
            $("imageUpload").value = "";
            $("result").textContent = "";
        } else {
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
                        p_thumbnail: null,
                        p_type: detected.type
                    })
                });
                if (!rpc.ok) throw new Error(await rpc.text());
                added++;
                progressBar.style.width = `${Math.round(((i + 1) / links.length) * 100)}%`;
            }
            status.textContent = `✔ ${added} episode${added > 1 ? "s" : ""} added to "${seriesName}"`;
            showToast(`Added ${added} episode${added > 1 ? "s" : ""} to "${seriesName}"`);
        }

        $("videos").value = "";
        updateVideoLinkPreview();
        await Promise.all([loadLibrary(), loadSeriesDropdown()]);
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

/* ---------- Library loading ---------- */
async function loadLibrary() {
    const list = $("list");
    list.innerHTML = `
        <div class="space-y-3">
            ${[1, 2, 3].map(() => `
                <div class="animate-pulse bg-panel border border-white/10 rounded-2xl p-4">
                    <div class="flex gap-4">
                        <div class="w-28 h-20 rounded-xl bg-panel2"></div>
                        <div class="flex-1 space-y-2">
                            <div class="h-4 bg-panel2 rounded w-2/3"></div>
                            <div class="h-3 bg-panel2 rounded w-1/2"></div>
                        </div>
                    </div>
                </div>
            `).join("")}
        </div>`;

    try {
        const res = await fetch(
            `${SUPABASE_URL}/rest/v1/videos?select=id,title,series_title,episode_number,thumbnail,views,type,video_link,created_at&order=created_at.desc`,
            { headers }
        );
        if (!res.ok) throw new Error(await res.text());
        state.videos = await res.json();
        renderLibrary();
        updateStatsBar();
    } catch (err) {
        console.error(err);
        list.innerHTML = `<p class="text-center text-red-300 py-8 text-[13px]">Failed to load library.</p>`;
    }
}

function updateStatsBar() {
    const seriesSet = new Set();
    state.videos.forEach(v => {
        const name = (v.series_title || v.title || "Untitled").trim();
        seriesSet.add(name);
    });
    const totalViews = state.videos.reduce((s, v) => s + Number(v.views || 0), 0);

    $("statSeries").textContent = formatNumber(seriesSet.size);
    $("statEpisodes").textContent = formatNumber(state.videos.length);
    $("statViews").textContent = formatNumber(totalViews);
}

/* ---------- Library rendering ---------- */
function renderLibrary() {
    const list = $("list");
    const query = ($("filterInput").value || "").trim().toLowerCase();
    const sortBy = $("sortSelect")?.value || "recent";

    // Group by series
    const groups = {};
    state.videos.forEach(v => {
        const name = (v.series_title || v.title || "Untitled").trim();
        if (!groups[name]) groups[name] = [];
        groups[name].push(v);
    });

    let entries = Object.entries(groups).map(([name, eps]) => ({
        name,
        episodes: eps.sort((a, b) =>
            Number(a.episode_number || 999999) - Number(b.episode_number || 999999)
        ),
        totalViews: eps.reduce((s, e) => s + Number(e.views || 0), 0),
        thumbnail: eps.find(e => e.thumbnail)?.thumbnail || "",
        latest: Math.max(...eps.map(e => new Date(e.created_at || 0).getTime()))
    }));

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
                <div class="text-4xl mb-3 opacity-60">📭</div>
                <p class="text-slate-400 text-[13px]">
                    ${query ? "No matching series found." : "No series uploaded yet."}
                </p>
            </div>`;
        return;
    }

    list.innerHTML = entries.map((entry, idx) => {
        const { name, episodes, totalViews, thumbnail } = entry;

        const epRows = episodes.map(ep => `
            <div class="flex justify-between items-center gap-3 px-3.5 py-2.5 bg-panel2 border border-white/10 rounded-xl mt-2 text-xs">
                <div class="min-w-0 flex-1">
                    <strong class="text-white block truncate">${escapeHTML(ep.title)}</strong>
                    <div class="text-[11px] text-slate-400 mt-0.5">
                        ${formatNumber(ep.views)} views • ${escapeHTML(ep.type || "video")}
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button"
                            data-action="copy-link"
                            data-link="${escapeHTML(ep.video_link || "")}"
                            title="Copy episode link"
                            class="border border-white/10 bg-panel hover:bg-[#1d2538] text-slate-300 px-2 py-1 rounded-lg text-[11px] cursor-pointer transition">
                        🔗
                    </button>
                    <span class="bg-gold/15 border border-gold/25 text-gold px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap">
                        EP ${ep.episode_number ?? "-"}
                    </span>
                </div>
            </div>
        `).join("");

        return `
            <div class="bg-[#121723]/95 hover:bg-[#151b29] border border-white/10 hover:border-primary/30 rounded-2xl overflow-hidden transition-all duration-200 shadow-[0_12px_30px_rgba(0,0,0,0.4)]">
                <div class="p-4 flex items-center gap-4">
                    <div class="flex-1 min-w-0">
                        <div class="relative inline-block">
                            <img src="${escapeHTML(thumbnail || "https://placehold.co/112x76/161c2b/94a3b8?text=No+Img")}"
                                 onerror="this.src='https://placehold.co/112x76/161c2b/94a3b8?text=No+Img'"
                                 alt="Cover"
                                 class="w-28 h-20 object-cover rounded-xl bg-black border border-white/15 shadow-md block">
                        </div>
                        <div class="mt-2.5 text-left">
                            <h3 class="m-0 font-bold text-[13.5px] sm:text-[14px] text-white leading-snug break-words">
                                ${escapeHTML(name)}
                            </h3>
                            <p class="m-0 mt-1 text-[11.5px] text-slate-400 font-medium tracking-tight">
                                ${episodes.length} Episodes • ${formatNumber(totalViews)} Total Views
                            </p>
                        </div>
                    </div>

                    <div class="flex flex-col justify-center gap-2 shrink-0 w-[124px] sm:w-[134px]">
                        <button type="button" data-action="toggle" data-idx="${idx}"
                                class="w-full border border-white/10 bg-panel hover:bg-[#1d2538] text-slate-200 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center shadow-sm">
                            Episodes
                        </button>
                        <button type="button" data-action="quick-add" data-series="${escapeHTML(name)}"
                                class="w-full border border-primary/50 bg-primary/20 hover:bg-primary/35 text-indigo-200 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center shadow-[0_4px_14px_rgba(99,91,255,0.2)]">
                            + Add Episodes
                        </button>
                        <button type="button" data-action="update-img" data-series="${escapeHTML(name)}"
                                class="w-full border border-white/10 bg-panel hover:bg-[#1d2538] text-slate-200 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold cursor-pointer transition text-center shadow-sm">
                            Update IMG
                        </button>
                        <a href="delete.html?series=${encodeURIComponent(name)}"
                           class="w-full no-underline border border-white/10 bg-panel hover:bg-red-500/15 hover:border-red-500/35 text-slate-200 hover:text-red-200 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition text-center shadow-sm">
                            Manage / Delete
                        </a>
                    </div>
                </div>

                <div id="ep-box-${idx}" class="hidden px-4 pb-4 pt-2 border-t border-white/10 bg-bg/55">
                    ${episodes.length ? epRows : '<p class="text-center text-slate-400 py-4 text-xs">No episodes yet.</p>'}
                </div>
            </div>
        `;
    }).join("");
}

/* ---------- Library event delegation ---------- */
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
    } else if (action === "copy-link") {
        const link = btn.dataset.link;
        if (!link) return showToast("No link available", "error");
        navigator.clipboard.writeText(link)
            .then(() => showToast("Link copied to clipboard"))
            .catch(() => showToast("Failed to copy link", "error"));
    }
});

function quickSelectSeries(seriesName) {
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
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => $("videos").focus(), 350);
}

/* ---------- Search / Sort ---------- */
const debouncedRender = debounce(renderLibrary, 200);
$("filterInput").addEventListener("input", debouncedRender);
$("sortSelect").addEventListener("change", renderLibrary);

/* ---------- Keyboard shortcut ---------- */
document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        $("upload").click();
    }
});

/* ---------- Initial load ---------- */
setMode("new");
loadLibrary();
loadSeriesDropdown();
