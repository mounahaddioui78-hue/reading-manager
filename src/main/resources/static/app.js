const form = document.getElementById("reading-form");
const formMsg = document.getElementById("form-msg");
const listEl = document.getElementById("readings-list");
const refreshBtn = document.getElementById("btn-refresh");

const courseForm = document.getElementById("course-form");
const courseNameInput = document.getElementById("courseName");
const courseCodeInput = document.getElementById("courseCode");
const courseMsg = document.getElementById("course-msg");
const coursesListEl = document.getElementById("courses-list");
const coursesCountEl = document.getElementById("courses-count");
const readingCourseSelect = document.getElementById("readingCourseSelect");
const filterCourseSelect = document.getElementById("filterCourseSelect");

const globalSearchInput = document.getElementById("globalSearchInput");
let activityRange = "30d";

const btnScanCourseQr = document.getElementById("btn-scan-course-qr");
const courseQrFile = document.getElementById("course-qr-file");
const qrCameraBox = document.getElementById("qr-camera-box");
const qrVideo = document.getElementById("qr-video");
const btnStopQr = document.getElementById("btn-stop-qr");

const qrPreview = document.getElementById("qr-preview");
const qrTitle = document.getElementById("qr-title");
const qrImg = document.getElementById("qr-img");
const qrUrlInput = document.getElementById("qr-url-input");
const qrCopyMsg = document.getElementById("qr-copy-msg");
const closeQrBtn = document.getElementById("btn-close-qr");
const copyQrBtn = document.getElementById("btn-copy-qr-url");
const qrHostInput = document.getElementById("qrHostInput");

const preguntasBuilder = document.getElementById("preguntas-builder");
const btnAddPregunta = document.getElementById("btn-add-pregunta");

const entregasList = document.getElementById("entregas-list");
const refreshEntregasBtn = document.getElementById("btn-refresh-entregas");

const kpiTotal = document.getElementById("kpi-total");
const kpiPublished = document.getElementById("kpi-published");
const readingsCount = document.getElementById("readings-count");
const resumenLecturas = document.getElementById("resumen-lecturas");
const resumenPublicadas = document.getElementById("resumen-publicadas");
const resumenBorradores = document.getElementById("resumen-borradores");
const resumenEntregas = document.getElementById("resumen-entregas");

const COURSES_STORAGE_KEY = "rm_courses_cache";
const READING_COURSE_MAP_KEY = "rm_reading_course_map";
const QR_HOST_STORAGE_KEY = "rm_qr_host";

let coursesCache = [];
let readingsCache = [];
let readingCourseMap = JSON.parse(localStorage.getItem(READING_COURSE_MAP_KEY) || "{}");
const expandedReadingIds = new Set();
const expandedCourseIds = new Set();
let qrStream = null;
let qrRafId = null;

// --- Rich text (Quill) ---
const QUILL_TOOLBAR = [
  [{ header: [1, 2, 3, false] }],
  ["bold", "italic", "underline", "strike"],
  [{ color: [] }, { background: [] }],
  [{ list: "ordered" }, { list: "bullet" }],
  [{ align: [] }],
  ["link", "image", "blockquote"],
  ["clean"],
];

function createQuill(selector) {
  if (typeof Quill !== "function") return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  return new Quill(el, {
    theme: "snow",
    placeholder: "Write the reading text...",
    modules: { toolbar: QUILL_TOOLBAR },
  });
}

const createQuillEditor = createQuill("#reading-editor");
let editQuillEditor = null;

function sanitizeRichHtml(html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = String(html ?? "");
  tpl.content.querySelectorAll("script, iframe, object, embed, style, link, meta").forEach((el) => el.remove());
  tpl.content.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      if ((name === "href" || name === "src") && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return tpl.innerHTML;
}

function getEditorHtml(quillInstance, fallbackInputId) {
  if (quillInstance) {
    const plain = quillInstance.getText().trim();
    const hasMedia = Boolean(quillInstance.root.querySelector("img, video, iframe"));
    if (!plain && !hasMedia) return "";
    return quillInstance.root.innerHTML.trim();
  }
  return document.getElementById(fallbackInputId)?.value.trim() || "";
}

function setEditorHtml(quillInstance, html) {
  if (!quillInstance) return;
  const clean = sanitizeRichHtml(html || "");
  if (!clean) {
    quillInstance.setContents([]);
    return;
  }
  const delta = quillInstance.clipboard.convert({ html: clean });
  quillInstance.setContents(delta, "silent");
}

function getExcerptHtml(html) {
  const clean = sanitizeRichHtml(html || "");
  if (!clean) return "";
  return `<div class="rich-content rich-excerpt">${clean}</div>`;
}

// --- Image size toolbar ---
let activeResizableImg = null;
let resizeBarEl = null;

function ensureResizeBar() {
  if (resizeBarEl) return resizeBarEl;
  resizeBarEl = document.createElement("div");
  resizeBarEl.className = "img-resize-bar";
  resizeBarEl.innerHTML = `
    <span style="font-size:.82rem;font-weight:700;">Image size:</span>
    <button type="button" class="btn-ghost" data-img-w="25%">25%</button>
    <button type="button" class="btn-ghost" data-img-w="50%">50%</button>
    <button type="button" class="btn-ghost" data-img-w="75%">75%</button>
    <button type="button" class="btn-ghost" data-img-w="100%">100%</button>
    <input type="number" id="img-px-input" min="60" max="1200" placeholder="px" />
    <button type="button" class="btn-ghost" id="img-px-apply">Apply</button>
    <button type="button" class="btn-ghost" id="img-bar-close">✕</button>
  `;
  document.body.appendChild(resizeBarEl);

  const applyWidth = (widthValue) => {
    if (!activeResizableImg) return;
    activeResizableImg.style.width = widthValue;
    activeResizableImg.style.height = "auto";
    activeResizableImg.removeAttribute("height");
    if (String(widthValue).endsWith("px")) {
      activeResizableImg.setAttribute("width", String(parseInt(widthValue, 10)));
    } else {
      activeResizableImg.removeAttribute("width");
    }
  };

  resizeBarEl.addEventListener("click", (e) => {
    const preset = e.target.closest("[data-img-w]");
    if (preset) {
      applyWidth(preset.dataset.imgW);
      return;
    }
    if (e.target.id === "img-px-apply") {
      const px = Number(document.getElementById("img-px-input")?.value);
      if (px >= 60) applyWidth(`${px}px`);
      return;
    }
    if (e.target.id === "img-bar-close") {
      activeResizableImg = null;
      resizeBarEl.classList.remove("is-visible");
    }
  });

  return resizeBarEl;
}

document.addEventListener("click", (e) => {
  const img = e.target.closest(".ql-editor img, .rich-content img");
  if (img) {
    activeResizableImg = img;
    const bar = ensureResizeBar();
    const pxInput = document.getElementById("img-px-input");
    if (pxInput) pxInput.value = String(Math.round(img.getBoundingClientRect().width || 300));
    bar.classList.add("is-visible");
    return;
  }
  if (resizeBarEl && !e.target.closest(".img-resize-bar")) {
    activeResizableImg = null;
    resizeBarEl.classList.remove("is-visible");
  }
});

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getBaseOrigin() {
  const custom = qrHostInput?.value?.trim();
  if (!custom) return window.location.origin;
  return custom.replace(/\/+$/, "");
}

function buildAlumnoUrl(tokenQr) {
  const params = new URLSearchParams();
  if (tokenQr) params.set("token", tokenQr);
  return `${getBaseOrigin()}/alumno.html?${params.toString()}`;
}

function buildCourseQrUrl(course) {
  const groupId = course.code || course.id;
  return `${getBaseOrigin()}/alumno.html?groupId=${encodeURIComponent(groupId)}`;
}

function showQrImage(title, url) {
  if (!qrPreview || !qrImg) return;
  qrTitle.textContent = title;
  qrUrlInput.value = url;
  qrCopyMsg.textContent = "";
  qrCopyMsg.className = "msg";
  qrPreview.style.display = "";

  qrImg.onerror = () => {
    qrImg.alt = "Could not load QR code (check connection)";
  };
  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(url)}`;
  qrPreview.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showQrForReading(reading) {
  if (!reading?.tokenQr) return;
  showQrImage(`QR · ${reading.titulo || "Reading"}`, buildAlumnoUrl(reading.tokenQr));
}

function showQrForCourse(course) {
  if (!course) return;
  showQrImage(`Group QR · ${course.name}`, buildCourseQrUrl(course));
}

closeQrBtn?.addEventListener("click", () => {
  if (qrPreview) qrPreview.style.display = "none";
});

copyQrBtn?.addEventListener("click", async () => {
  if (!qrUrlInput?.value) return;
  try {
    await navigator.clipboard.writeText(qrUrlInput.value);
    qrCopyMsg.textContent = "Copied";
    qrCopyMsg.className = "msg ok";
  } catch {
    qrUrlInput.select();
    document.execCommand("copy");
    qrCopyMsg.textContent = "Copied";
    qrCopyMsg.className = "msg ok";
  }
});

// --- QR scanner ---
function parseCodeFromQr(rawText) {
  const txt = String(rawText || "").trim();
  if (!txt) return "";
  try {
    const url = new URL(txt);
    return (
      url.searchParams.get("groupId") ||
      url.searchParams.get("course") ||
      url.searchParams.get("curso") ||
      url.searchParams.get("cursoId") ||
      url.searchParams.get("grupo") ||
      txt
    );
  } catch {
    return txt;
  }
}

function stopQrCamera() {
  if (qrRafId) cancelAnimationFrame(qrRafId);
  qrRafId = null;
  if (qrStream) {
    qrStream.getTracks().forEach((t) => t.stop());
    qrStream = null;
  }
  if (qrCameraBox) qrCameraBox.style.display = "none";
}

btnStopQr?.addEventListener("click", stopQrCamera);

btnScanCourseQr?.addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia || typeof jsQR !== "function") {
    courseMsg.textContent = "Camera unavailable; use Upload QR or enter a code.";
    courseMsg.className = "msg err";
    return;
  }
  try {
    stopQrCamera();
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    qrVideo.srcObject = qrStream;
    await qrVideo.play();
    qrCameraBox.style.display = "";
    courseMsg.textContent = "Point camera at the QR code...";
    courseMsg.className = "msg";

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (!qrStream) return;
      if (qrVideo.readyState === qrVideo.HAVE_ENOUGH_DATA) {
        canvas.width = qrVideo.videoWidth;
        canvas.height = qrVideo.videoHeight;
        ctx.drawImage(qrVideo, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code?.data) {
          courseCodeInput.value = parseCodeFromQr(code.data);
          courseMsg.textContent = "QR scanned";
          courseMsg.className = "msg ok";
          stopQrCamera();
          return;
        }
      }
      qrRafId = requestAnimationFrame(tick);
    };
    qrRafId = requestAnimationFrame(tick);
  } catch {
    courseMsg.textContent = "Could not open camera (check HTTPS permissions).";
    courseMsg.className = "msg err";
  }
});

courseQrFile?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file || typeof jsQR !== "function") return;
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(data.data, data.width, data.height);
    if (code?.data) {
      courseCodeInput.value = parseCodeFromQr(code.data);
      courseMsg.textContent = "QR read from image";
      courseMsg.className = "msg ok";
    } else {
      courseMsg.textContent = "No QR code detected in image.";
      courseMsg.className = "msg err";
    }
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(file);
});

// --- Courses ---
function saveLocalCourses() {
  localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(coursesCache));
}

function getReadingsForCourse(courseId) {
  return readingsCache.filter(
    (r) => String(r.cursoId ?? readingCourseMap[r.id] ?? "") === String(courseId)
  );
}

function renderCourseSelects() {
  const previousFormCourse = readingCourseSelect?.value || "";
  const previousFilterCourse = filterCourseSelect?.value || "";

  if (readingCourseSelect) {
    readingCourseSelect.innerHTML =
      `<option value="">Select a course</option>` +
      coursesCache.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join("");
    if (previousFormCourse) readingCourseSelect.value = previousFormCourse;
    else if (coursesCache.length) readingCourseSelect.value = String(coursesCache[0].id);
  }

  if (filterCourseSelect) {
    filterCourseSelect.innerHTML =
      `<option value="">All courses</option>` +
      coursesCache.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join("");
    filterCourseSelect.value = previousFilterCourse;
  }
}

function renderCourses() {
  if (coursesCountEl) coursesCountEl.textContent = `${coursesCache.length} courses`;
  renderCourseSelects();

  if (!coursesListEl) return;
  if (!coursesCache.length) {
    coursesListEl.innerHTML = `<p class="empty">No courses created yet.</p>`;
    return;
  }

  coursesListEl.innerHTML = coursesCache
    .map((c) => {
      const courseReadings = getReadingsForCourse(c.id);
      const isOpen = expandedCourseIds.has(String(c.id));

      const readingsHtml = courseReadings.length
        ? courseReadings
            .map(
              (r) => `
              <div class="course-reading-row">
                <div>
                  <strong>${escapeHtml(r.titulo || "Untitled")}</strong>
                  <span class="badge" style="margin-left:8px;">${escapeHtml(r.estado || "DRAFT")}</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn-ghost" data-open-id="${escapeHtml(r.id)}">Open & questions</button>
                  <button type="button" class="btn-ghost" data-edit-id="${escapeHtml(r.id)}">Edit</button>
                  <button type="button" class="btn-ghost" data-qr-id="${escapeHtml(r.id)}">QR</button>
                </div>
              </div>
            `
            )
            .join("")
        : `<p class="empty">No readings assigned to this course yet.</p>`;

      return `
        <article class="reading-item course-card ${isOpen ? "is-open" : ""}">
          <header>
            <h3>${escapeHtml(c.name)}</h3>
            <span class="badge">${courseReadings.length} readings</span>
          </header>
          <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn-ghost" data-course-toggle="${escapeHtml(c.id)}">${isOpen ? "Hide readings" : "Open readings"}</button>
            <button type="button" class="btn-ghost" data-course-qr="${escapeHtml(c.id)}">Group QR</button>
            <button type="button" class="btn-ghost" data-course-select="${escapeHtml(c.id)}">Use for new reading</button>
            <button type="button" class="btn-ghost btn-danger-ghost" data-course-delete="${escapeHtml(c.id)}">Delete</button>
          </div>
          <div class="course-readings-box">
            ${readingsHtml}
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadCourses() {
  try {
    const res = await fetch("/api/cursos");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        coursesCache = data.map((c) => ({
          id: c.id,
          name: c.nombre || c.name || "Course",
          code: c.codigo || c.code || String(c.id),
        }));
        saveLocalCourses();
        renderCourses();
        return;
      }
    }
  } catch {
    // Fallback to localStorage
  }
  coursesCache = JSON.parse(localStorage.getItem(COURSES_STORAGE_KEY) || "[]");
  renderCourses();
}

courseForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  courseMsg.textContent = "";
  courseMsg.className = "msg";

  const name = courseNameInput.value.trim();
  const slug = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const code = courseCodeInput.value.trim() || `${slug || "GRP"}-${Date.now().toString().slice(-4)}`;

  let created = { id: `local-${Date.now()}`, name, code };

  try {
    const res = await fetch("/api/cursos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: name, codigo: code }),
    });
    if (res.ok) {
      const data = await res.json();
      created = {
        id: data.id ?? created.id,
        name: data.nombre || data.name || name,
        code: data.codigo || data.code || code,
      };
    }
  } catch {
    // Keep local course
  }

  coursesCache.push(created);
  saveLocalCourses();
  renderCourses();
  if (readingCourseSelect) readingCourseSelect.value = String(created.id);

  courseForm.reset();
  stopQrCamera();
  courseMsg.textContent = "Course created";
  courseMsg.classList.add("ok");
  showQrForCourse(created);
});

coursesListEl?.addEventListener("click", async (e) => {
  const toggleBtn = e.target.closest("[data-course-toggle]");
  if (toggleBtn) {
    const id = String(toggleBtn.dataset.courseToggle);
    if (expandedCourseIds.has(id)) expandedCourseIds.delete(id);
    else expandedCourseIds.add(id);
    renderCourses();
    return;
  }

  const openReadingBtn = e.target.closest("[data-open-id]");
  if (openReadingBtn) {
    openReadingModal(Number(openReadingBtn.dataset.openId));
    return;
  }

  const editReadingBtn = e.target.closest("[data-edit-id]");
  if (editReadingBtn) {
    openEditReadingModal(Number(editReadingBtn.dataset.editId));
    return;
  }

  const qrReadingBtn = e.target.closest("[data-qr-id]");
  if (qrReadingBtn) {
    const reading = readingsCache.find((r) => Number(r.id) === Number(qrReadingBtn.dataset.qrId));
    if (reading) showQrForReading(reading);
    return;
  }

  const qrBtn = e.target.closest("[data-course-qr]");
  if (qrBtn) {
    const course = coursesCache.find((c) => String(c.id) === String(qrBtn.dataset.courseQr));
    if (course) showQrForCourse(course);
    return;
  }

  const selectBtn = e.target.closest("[data-course-select]");
  if (selectBtn) {
    const id = String(selectBtn.dataset.courseSelect);
    if (readingCourseSelect) readingCourseSelect.value = id;
    document.querySelector('[data-view="create"]')?.click();
    return;
  }

  const delBtn = e.target.closest("[data-course-delete]");
  if (delBtn) {
    const id = String(delBtn.dataset.courseDelete);
    const course = coursesCache.find((c) => String(c.id) === id);
    if (!course) return;
    if (!window.confirm(`Delete course "${course.name}"?`)) return;

    if (!id.startsWith("local-")) {
      try {
        await fetch(`/api/cursos/${encodeURIComponent(id)}`, { method: "DELETE" });
      } catch {
        // Fallback to local removal
      }
    }

    coursesCache = coursesCache.filter((c) => String(c.id) !== id);
    expandedCourseIds.delete(id);
    saveLocalCourses();

    Object.keys(readingCourseMap).forEach((rId) => {
      if (String(readingCourseMap[rId]) === id) delete readingCourseMap[rId];
    });
    localStorage.setItem(READING_COURSE_MAP_KEY, JSON.stringify(readingCourseMap));

    if (qrPreview && qrTitle?.textContent === `Group QR · ${course.name}`) {
      qrPreview.style.display = "none";
    }

    renderCourses();
    renderReadingsList();
  }
});

filterCourseSelect?.addEventListener("change", renderReadingsList);

// --- Questions builder (new reading) ---
function addPreguntaCard(ordenInicial = null) {
  if (!preguntasBuilder) return;
  const index = preguntasBuilder.children.length + 1;
  const orden = ordenInicial ?? index;
  const radioGroup = `ok_q_${Date.now()}_${orden}_${Math.random().toString(36).slice(2, 6)}`;

  const card = document.createElement("article");
  card.className = "reading-item pregunta-card";
  card.innerHTML = `
    <header style="margin-bottom:8px;">
      <h3>Question ${orden}</h3>
      <button type="button" class="btn-ghost btn-remove-preg">Remove</button>
    </header>
    <div class="form-grid">
      <div class="field">
        <label>Type</label>
        <select class="preg-tipo">
          <option value="TEST">TEST</option>
          <option value="ABIERTA">ABIERTA</option>
        </select>
      </div>
      <div class="field">
        <label>Points</label>
        <input type="number" class="preg-puntos" min="0" step="0.5" value="1" />
      </div>
      <div class="field full">
        <label>Prompt</label>
        <input type="text" class="preg-enunciado" placeholder="What happened in the story?" />
      </div>
      <div class="field full preg-opciones">
        <label>Options (select the correct one)</label>
        ${["Option A", "Option B", "Option C (optional)"]
          .map(
            (ph, idx) => `
          <div class="op-row" style="display:flex;gap:8px;margin-bottom:6px;align-items:center;">
            <input type="text" class="op-texto" placeholder="${ph}" style="flex:1;" />
            <input type="radio" name="${radioGroup}" class="op-ok" ${idx === 0 ? "checked" : ""} style="width:18px;height:18px;cursor:pointer;" />
            <button type="button" class="btn-ghost btn-set-ok" style="padding:4px 8px;">${idx === 0 ? "Correct" : "Set correct"}</button>
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `;

  const rows = [...card.querySelectorAll(".op-row")];
  const syncButtons = (activeIdx) => {
    rows.forEach((row, i) => {
      const radio = row.querySelector(".op-ok");
      const btn = row.querySelector(".btn-set-ok");
      const isActive = i === activeIdx;
      radio.checked = isActive;
      btn.textContent = isActive ? "Correct" : "Set correct";
    });
  };

  rows.forEach((row, i) => {
    row.querySelector(".op-ok").addEventListener("change", () => syncButtons(i));
    row.querySelector(".btn-set-ok").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      syncButtons(i);
    });
  });

  const tipoSelect = card.querySelector(".preg-tipo");
  const opcionesBox = card.querySelector(".preg-opciones");
  tipoSelect.addEventListener("change", () => {
    opcionesBox.style.display = tipoSelect.value === "ABIERTA" ? "none" : "";
  });

  card.querySelector(".btn-remove-preg").addEventListener("click", () => {
    card.remove();
    renumerarPreguntas();
  });

  preguntasBuilder.appendChild(card);
}

function renumerarPreguntas() {
  [...preguntasBuilder.querySelectorAll(".pregunta-card")].forEach((card, i) => {
    card.querySelector("h3").textContent = `Question ${i + 1}`;
  });
}

btnAddPregunta?.addEventListener("click", () => addPreguntaCard());

// --- Sparklines & Charts ---
function updateSparklines() {
  const total = Number(kpiTotal?.textContent || 0);
  const published = Number(kpiPublished?.textContent || 0);
  const drafts = Number(resumenBorradores?.textContent || 0);
  const submissions = Number(resumenEntregas?.textContent || 0);

  const values = [total, published, drafts, submissions];
  const svgs = document.querySelectorAll(".kpi-pastel .spark");

  svgs.forEach((svg, idx) => {
    const path = svg.querySelector("path");
    if (!path) return;
    const val = values[idx] || 0;
    const peak = Math.max(6, Math.min(24, 26 - Math.min(val, 20)));
    const mid = Math.max(10, Math.min(28, 22 - Math.min(val * 0.6, 14)));
    const endY = Math.max(4, 24 - Math.min(val, 18));
    path.setAttribute("d", `M2 28 Q 22 ${peak}, 40 ${mid} T 78 ${endY}`);
  });
}

function updateSummary(readings, entregasCount = 0) {
  const total = readings.length;
  const published = readings.filter((r) => r.estado === "PUBLISHED").length;
  const drafts = readings.filter((r) => r.estado === "DRAFT").length;

  if (kpiTotal) kpiTotal.textContent = String(total);
  if (kpiPublished) kpiPublished.textContent = String(published);
  if (readingsCount) readingsCount.textContent = `${total}`;

  if (resumenLecturas) resumenLecturas.textContent = String(total);
  if (resumenPublicadas) resumenPublicadas.textContent = String(published);
  if (resumenBorradores) resumenBorradores.textContent = String(drafts);
  if (resumenEntregas) resumenEntregas.textContent = String(entregasCount);

  updateSparklines();
}

function getCourseLabelForReading(reading) {
  const courseId = reading.cursoId ?? readingCourseMap[reading.id];
  const course = coursesCache.find((c) => String(c.id) === String(courseId));
  return course ? course.name : "Unassigned course";
}

function drawActivityChart() {
  const canvas = document.getElementById("activityChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = (canvas.width = Math.max(260, (canvas.parentElement?.clientWidth || 520) - 44));
  const h = (canvas.height = 190);
  ctx.clearRect(0, 0, w, h);

  const buckets = activityRange === "7d" ? 7 : activityRange === "all" ? 8 : 6;
  const base = readingsCache.length || 1;
  const pts = Array.from({ length: buckets }, (_, i) =>
    Math.max(1, Math.round(base * (0.35 + ((i * 29) % 10) / 14)))
  );
  const maxVal = Math.max(...pts, 5);

  const padL = 34;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.font = "11px -apple-system, sans-serif";
  ctx.fillStyle = "#7c849e";
  ctx.strokeStyle = "#ece9f7";
  ctx.lineWidth = 1;
  for (let g = 0; g <= 3; g++) {
    const val = Math.round((maxVal * g) / 3);
    const y = padT + plotH - (g / 3) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(String(val), 6, y + 4);
  }

  const coords = pts.map((v, i) => ({
    x: padL + (i * plotW) / Math.max(buckets - 1, 1),
    y: padT + plotH - (v / maxVal) * plotH,
    v,
  }));

  const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0, "rgba(107, 92, 231, 0.24)");
  grad.addColorStop(1, "rgba(107, 92, 231, 0.0)");
  ctx.beginPath();
  coords.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.lineTo(coords[coords.length - 1].x, padT + plotH);
  ctx.lineTo(coords[0].x, padT + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  coords.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = "#6b5ce7";
  ctx.lineWidth = 3;
  ctx.stroke();

  coords.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#6b5ce7";
    ctx.fill();
    ctx.fillStyle = "#7c849e";
    ctx.fillText(`P${i + 1}`, p.x - 7, h - 8);
  });
}

function drawCoursesDonut() {
  const canvas = document.getElementById("coursesDonut");
  const legend = document.getElementById("topCoursesLegend");
  if (!canvas || !legend) return;
  const ctx = canvas.getContext("2d");
  const colors = ["#4c6ef5", "#9775fa", "#f783ac", "#20c997"];

  const counts = coursesCache.map((c) => ({
    name: c.name,
    count: getReadingsForCourse(c.id).length,
  }));
  const total = counts.reduce((acc, x) => acc + x.count, 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!total) {
    ctx.beginPath();
    ctx.arc(75, 75, 54, 0, Math.PI * 2);
    ctx.strokeStyle = "#ece9f7";
    ctx.lineWidth = 18;
    ctx.stroke();
    legend.innerHTML = `<li class="empty">No readings assigned</li>`;
    return;
  }

  let start = -Math.PI / 2;
  const active = counts.filter((c) => c.count > 0);
  active.forEach((item, i) => {
    const slice = (item.count / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(75, 75, 54, start, start + slice);
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = 18;
    ctx.stroke();
    start += slice;
  });

  ctx.fillStyle = "#1f243b";
  ctx.font = "700 18px -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.round((active[0].count / total) * 100)}%`, 75, 74);
  ctx.fillStyle = "#7c849e";
  ctx.font = "600 11px -apple-system, sans-serif";
  ctx.fillText(active[0].name.slice(0, 10), 75, 91);
  ctx.textAlign = "left";

  legend.innerHTML = active
    .slice(0, 4)
    .map((item, i) => {
      const pct = Math.round((item.count / total) * 100);
      return `<li><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${colors[i % colors.length]};margin-right:8px;"></span>${escapeHtml(item.name)} <strong>${pct}%</strong></li>`;
    })
    .join("");
}

window.drawActivityChart = drawActivityChart;
window.drawCoursesDonut = drawCoursesDonut;

// --- Readings ---
function renderReadingsList() {
  if (!listEl) return;
  const selectedCourse = filterCourseSelect?.value || "";
  const q = (globalSearchInput?.value || "").trim().toLowerCase();

  const filtered = readingsCache.filter((r) => {
    const matchCourse =
      !selectedCourse || String(r.cursoId ?? readingCourseMap[r.id] ?? "") === String(selectedCourse);
    const courseLabel = getCourseLabelForReading(r).toLowerCase();
    const title = String(r.titulo || "").toLowerCase();
    const matchSearch = !q || title.includes(q) || courseLabel.includes(q);
    return matchCourse && matchSearch;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<p class="empty">No readings for this course yet.</p>`;
    drawActivityChart();
    drawCoursesDonut();
    return;
  }

  listEl.innerHTML = filtered
    .map((r) => {
      const isOpen = expandedReadingIds.has(Number(r.id));
      return `
      <article class="reading-item reading-collapse ${isOpen ? "is-open" : ""}">
        <header>
          <h3>${escapeHtml(r.titulo || "Untitled")}</h3>
          <span class="badge">${escapeHtml(r.estado || "DRAFT")}</span>
        </header>
        <p class="muted-link" style="margin-bottom:6px;">${escapeHtml(getCourseLabelForReading(r))}</p>
        <div class="reading-collapse-body">
          ${getExcerptHtml(r.textoIngles)}
        </div>
        <div style="margin-top: 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
          <button type="button" class="btn-ghost" data-toggle-id="${escapeHtml(r.id)}">${isOpen ? "Collapse" : "Expand"}</button>
          <button type="button" class="btn-ghost" data-open-id="${escapeHtml(r.id)}">Open & questions</button>
          <button type="button" class="btn-ghost" data-edit-id="${escapeHtml(r.id)}">Edit</button>
          <button type="button" class="btn-ghost" data-qr-id="${escapeHtml(r.id)}">Show QR</button>
          <button type="button" class="btn-ghost btn-danger-ghost" data-delete-id="${escapeHtml(r.id)}">Delete</button>
        </div>
      </article>
    `;
    })
    .join("");

  drawActivityChart();
  drawCoursesDonut();
}

function openEditReadingModal(readingId) {
  const reading = readingsCache.find((r) => Number(r.id) === Number(readingId));
  if (!reading) return;

  let modal = document.getElementById("edit-reading-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "edit-reading-modal";
    modal.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999;";
    modal.innerHTML = `
      <div style="background:var(--card-bg);color:var(--text);max-width:740px;width:100%;max-height:90vh;overflow:auto;border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;">
          <h2 style="margin:0;">Edit reading</h2>
          <button type="button" id="er-close" class="btn-ghost">Close</button>
        </div>
        <form id="er-form" class="form-grid">
          <input type="hidden" id="er-id" />
          <div class="field">
            <label for="er-course">Course</label>
            <select id="er-course"></select>
          </div>
          <div class="field">
            <label for="er-estado">Status</label>
            <select id="er-estado">
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
          <div class="field full">
            <label for="er-titulo">Title</label>
            <input type="text" id="er-titulo" required />
          </div>
          <div class="field full">
            <label for="er-editor">Text (click any image to resize)</label>
            <div id="er-editor" class="rich-editor"></div>
          </div>
          <div class="field full" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <button type="submit" class="btn-primary">Save changes</button>
            <span id="er-msg" class="msg" style="margin:0;"></span>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    editQuillEditor = createQuill("#er-editor");

    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.id === "er-close") {
        modal.style.display = "none";
      }
    });

    document.getElementById("er-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = Number(document.getElementById("er-id").value);
      const selectedCourseId = document.getElementById("er-course").value;
      const msgEl = document.getElementById("er-msg");
      const textoHtml = getEditorHtml(editQuillEditor, "er-texto");

      if (!textoHtml) {
        msgEl.textContent = "Please write the reading text.";
        msgEl.className = "msg err";
        return;
      }

      msgEl.textContent = "Saving...";
      msgEl.className = "msg";

      const payload = {
        titulo: document.getElementById("er-titulo").value.trim(),
        textoIngles: textoHtml,
        estado: document.getElementById("er-estado").value,
      };

      try {
        const res = await fetch(`/api/readings/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        if (selectedCourseId) {
          readingCourseMap[id] = selectedCourseId;
          localStorage.setItem(READING_COURSE_MAP_KEY, JSON.stringify(readingCourseMap));
        }

        modal.style.display = "none";
        await loadReadings();
      } catch (err) {
        msgEl.textContent = `Could not update: ${err.message}`;
        msgEl.className = "msg err";
      }
    });
  }

  const courseSelect = document.getElementById("er-course");
  courseSelect.innerHTML =
    `<option value="">Unassigned course</option>` +
    coursesCache.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join("");

  document.getElementById("er-id").value = reading.id;
  document.getElementById("er-titulo").value = reading.titulo || "";
  document.getElementById("er-estado").value = reading.estado || "DRAFT";
  courseSelect.value = String(reading.cursoId ?? readingCourseMap[reading.id] ?? "");
  document.getElementById("er-msg").textContent = "";
  setEditorHtml(editQuillEditor, reading.textoIngles || "");

  modal.style.display = "flex";
}

async function deleteReadingById(readingId) {
  const reading = readingsCache.find((r) => Number(r.id) === Number(readingId));
  if (!reading) return;
  if (!window.confirm(`Delete reading "${reading.titulo || "Untitled"}"?`)) return;

  try {
    let res = await fetch(`/api/readings/${readingId}`, { method: "DELETE" });
    if (res.status === 409) {
      const forceOk = window.confirm(
        "This reading already has submissions. Delete it anyway along with its submissions?"
      );
      if (!forceOk) return;
      res = await fetch(`/api/readings/${readingId}?force=true`, { method: "DELETE" });
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    expandedReadingIds.delete(Number(readingId));
    delete readingCourseMap[readingId];
    localStorage.setItem(READING_COURSE_MAP_KEY, JSON.stringify(readingCourseMap));

    if (qrPreview && qrTitle?.textContent === `QR · ${reading.titulo || "Reading"}`) {
      qrPreview.style.display = "none";
    }

    await loadReadings();
  } catch (err) {
    alert(`Could not delete reading: ${err.message}`);
  }
}

// --- Open reading + Edit published questions ---
function renderEditableQuestions(readingId, preguntas) {
  const cont = document.getElementById("rm-modal-preguntas");
  if (!cont) return;

  const cardsHtml = preguntas
    .map((p, idx) => {
      const ops = Array.isArray(p.opciones) ? p.opciones : [];
      const rowsHtml = ops
        .map((o, oIdx) => {
          const ok = Boolean(o.esCorrecta ?? o.correcta);
          return `
            <div class="rm-op-row" style="display:flex;gap:8px;margin-bottom:6px;align-items:center;">
              <input type="hidden" class="rm-op-id" value="${escapeHtml(o.id ?? "")}" />
              <input type="text" class="rm-op-text" value="${escapeHtml(o.texto || "")}" placeholder="Option ${oIdx + 1}" style="flex:1;" />
              <label style="display:flex;align-items:center;gap:4px;font-size:.82rem;">
                <input type="checkbox" class="rm-op-ok" ${ok ? "checked" : ""} /> Correct
              </label>
              <button type="button" class="btn-ghost rm-op-del" style="padding:4px 8px;">✕</button>
            </div>
          `;
        })
        .join("");

      return `
        <article class="reading-item rm-q-card" data-q-id="${escapeHtml(p.id ?? "")}" style="margin-bottom:12px;">
          <header style="margin-bottom:8px;">
            <strong>Question ${idx + 1}</strong>
            <button type="button" class="btn-ghost btn-danger-ghost rm-q-del">Delete question</button>
          </header>
          <div class="form-grid">
            <div class="field">
              <label>Type</label>
              <select class="rm-q-tipo">
                <option value="TEST" ${(p.tipo || "TEST") === "TEST" ? "selected" : ""}>TEST</option>
                <option value="ABIERTA" ${(p.tipo || "") === "ABIERTA" ? "selected" : ""}>ABIERTA</option>
              </select>
            </div>
            <div class="field">
              <label>Points</label>
              <input type="number" class="rm-q-puntos" min="0" step="0.5" value="${escapeHtml(p.puntos ?? 1)}" />
            </div>
            <div class="field full">
              <label>Prompt</label>
              <input type="text" class="rm-q-enunciado" value="${escapeHtml(p.enunciado || "")}" />
            </div>
            <div class="field full rm-q-ops-wrap" style="${(p.tipo || "TEST") === "ABIERTA" ? "display:none;" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <label>Options</label>
                <button type="button" class="btn-ghost rm-op-add" style="padding:4px 10px;">+ Option</button>
              </div>
              <div class="rm-q-ops">${rowsHtml}</div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  cont.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
      <h3 style="margin:0;">Questions</h3>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" id="rm-add-q" class="btn-ghost">+ Add question</button>
        <button type="button" id="rm-save-q" class="btn-primary">Save questions</button>
      </div>
    </div>
    <p id="rm-q-msg" class="msg" style="margin-bottom:10px;"></p>
    <div id="rm-q-list">${cardsHtml || `<p class="empty">No questions yet.</p>`}</div>
  `;

  const qList = document.getElementById("rm-q-list");

  qList.addEventListener("click", (e) => {
    if (e.target.closest(".rm-q-del")) {
      e.target.closest(".rm-q-card")?.remove();
    }
    if (e.target.closest(".rm-op-del")) {
      e.target.closest(".rm-op-row")?.remove();
    }
    const addOpBtn = e.target.closest(".rm-op-add");
    if (addOpBtn) {
      const opsBox = addOpBtn.closest(".rm-q-ops-wrap")?.querySelector(".rm-q-ops");
      const row = document.createElement("div");
      row.className = "rm-op-row";
      row.style.cssText = "display:flex;gap:8px;margin-bottom:6px;align-items:center;";
      row.innerHTML = `
        <input type="hidden" class="rm-op-id" value="" />
        <input type="text" class="rm-op-text" placeholder="New option" style="flex:1;" />
        <label style="display:flex;align-items:center;gap:4px;font-size:.82rem;">
          <input type="checkbox" class="rm-op-ok" /> Correct
        </label>
        <button type="button" class="btn-ghost rm-op-del" style="padding:4px 8px;">✕</button>
      `;
      opsBox?.appendChild(row);
    }
  });

  qList.addEventListener("change", (e) => {
    if (e.target.classList.contains("rm-q-tipo")) {
      const opsWrap = e.target.closest(".rm-q-card")?.querySelector(".rm-q-ops-wrap");
      if (opsWrap) opsWrap.style.display = e.target.value === "ABIERTA" ? "none" : "";
    }
  });

  document.getElementById("rm-add-q")?.addEventListener("click", () => {
    const emptyEl = qList.querySelector(".empty");
    if (emptyEl) emptyEl.remove();
    const card = document.createElement("article");
    card.className = "reading-item rm-q-card";
    card.dataset.qId = "";
    card.style.marginBottom = "12px";
    card.innerHTML = `
      <header style="margin-bottom:8px;">
        <strong>New question</strong>
        <button type="button" class="btn-ghost btn-danger-ghost rm-q-del">Delete question</button>
      </header>
      <div class="form-grid">
        <div class="field">
          <label>Type</label>
          <select class="rm-q-tipo">
            <option value="TEST">TEST</option>
            <option value="ABIERTA">ABIERTA</option>
          </select>
        </div>
        <div class="field">
          <label>Points</label>
          <input type="number" class="rm-q-puntos" min="0" step="0.5" value="1" />
        </div>
        <div class="field full">
          <label>Prompt</label>
          <input type="text" class="rm-q-enunciado" placeholder="Question prompt" />
        </div>
        <div class="field full rm-q-ops-wrap">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label>Options</label>
            <button type="button" class="btn-ghost rm-op-add" style="padding:4px 10px;">+ Option</button>
          </div>
          <div class="rm-q-ops">
            <div class="rm-op-row" style="display:flex;gap:8px;margin-bottom:6px;align-items:center;">
              <input type="hidden" class="rm-op-id" value="" />
              <input type="text" class="rm-op-text" placeholder="Option 1" style="flex:1;" />
              <label style="display:flex;align-items:center;gap:4px;font-size:.82rem;">
                <input type="checkbox" class="rm-op-ok" checked /> Correct
              </label>
              <button type="button" class="btn-ghost rm-op-del" style="padding:4px 8px;">✕</button>
            </div>
          </div>
        </div>
      </div>
    `;
    qList.appendChild(card);
  });

  document.getElementById("rm-save-q")?.addEventListener("click", async () => {
    const msgEl = document.getElementById("rm-q-msg");
    msgEl.textContent = "Saving questions...";
    msgEl.className = "msg";

    const cards = [...qList.querySelectorAll(".rm-q-card")];
    const keptIds = new Set();

    try {
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const qId = card.dataset.qId;
        const tipo = card.querySelector(".rm-q-tipo").value;
        const puntos = Number(card.querySelector(".rm-q-puntos").value || 1);
        const enunciado = card.querySelector(".rm-q-enunciado").value.trim();
        if (!enunciado) continue;

        const opciones =
          tipo === "ABIERTA"
            ? []
            : [...card.querySelectorAll(".rm-op-row")]
                .map((row) => {
                  const texto = row.querySelector(".rm-op-text").value.trim();
                  const isOk = Boolean(row.querySelector(".rm-op-ok").checked);
                  const opId = row.querySelector(".rm-op-id").value;
                  return { id: opId || undefined, texto, correcta: isOk, esCorrecta: isOk };
                })
                .filter((o) => o.texto.length > 0);

        const payload = { orden: i + 1, enunciado, tipo, puntos, opciones };

        if (qId) {
          keptIds.add(String(qId));
          const putRes = await fetch(`/api/readings/${readingId}/preguntas/${qId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!putRes.ok) {
            await fetch(`/api/preguntas/${qId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
          }
        } else {
          const postRes = await fetch(`/api/readings/${readingId}/preguntas`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!postRes.ok) throw new Error(`HTTP ${postRes.status}`);
        }
      }

      for (const oldQ of preguntas) {
        if (oldQ.id && !keptIds.has(String(oldQ.id))) {
          await fetch(`/api/readings/${readingId}/preguntas/${oldQ.id}`, { method: "DELETE" }).catch(
            () => fetch(`/api/preguntas/${oldQ.id}`, { method: "DELETE" })
          );
        }
      }

      msgEl.textContent = "Questions saved";
      msgEl.className = "msg ok";
      await openReadingModal(readingId);
    } catch (err) {
      msgEl.textContent = `Could not save questions: ${err.message}`;
      msgEl.className = "msg err";
    }
  });
}

async function openReadingModal(readingId) {
  const reading = readingsCache.find((r) => Number(r.id) === Number(readingId));
  if (!reading) return;

  let preguntas = [];
  try {
    const res = await fetch(`/api/readings/${reading.id}/preguntas`);
    if (res.ok) preguntas = await res.json();
  } catch {
    preguntas = [];
  }

  let modal = document.getElementById("reading-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "reading-modal";
    modal.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999;";
    modal.innerHTML = `
      <div style="background:#fff;color:#111827;max-width:780px;width:100%;max-height:88vh;overflow:auto;border-radius:16px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
          <h2 id="rm-modal-title" style="margin:0;"></h2>
          <button type="button" id="rm-modal-close" class="btn-ghost">Close</button>
        </div>
        <div id="rm-modal-text" class="rich-content" style="margin-bottom:18px;"></div>
        <div id="rm-modal-preguntas"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.id === "rm-modal-close") modal.style.display = "none";
    });
  }

  document.getElementById("rm-modal-title").textContent = reading.titulo || "Reading";
  document.getElementById("rm-modal-text").innerHTML = sanitizeRichHtml(reading.textoIngles || "");

  renderEditableQuestions(reading.id, Array.isArray(preguntas) ? preguntas : []);
  modal.style.display = "flex";
}

async function loadReadings() {
  if (!listEl) return;
  listEl.innerHTML = `<p class="empty">Loading readings...</p>`;
  try {
    const res = await fetch("/api/readings");
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const data = await res.json();
    readingsCache = Array.isArray(data) ? data : [];

    updateSummary(readingsCache, 0);
    renderCourses();
    renderReadingsList();

    await loadAllEntregas();
  } catch (err) {
    listEl.innerHTML = `<p class="msg err">Could not load readings: ${err.message}</p>`;
  }
}

listEl?.addEventListener("click", (e) => {
  const toggleBtn = e.target.closest("[data-toggle-id]");
  if (toggleBtn) {
    const id = Number(toggleBtn.dataset.toggleId);
    if (expandedReadingIds.has(id)) expandedReadingIds.delete(id);
    else expandedReadingIds.add(id);
    renderReadingsList();
    return;
  }

  const openBtn = e.target.closest("[data-open-id]");
  if (openBtn) {
    openReadingModal(Number(openBtn.dataset.openId));
    return;
  }

  const editBtn = e.target.closest("[data-edit-id]");
  if (editBtn) {
    openEditReadingModal(Number(editBtn.dataset.editId));
    return;
  }

  const deleteBtn = e.target.closest("[data-delete-id]");
  if (deleteBtn) {
    deleteReadingById(Number(deleteBtn.dataset.deleteId));
    return;
  }

  const qrBtn = e.target.closest("[data-qr-id]");
  if (!qrBtn) return;
  const id = Number(qrBtn.dataset.qrId);
  const reading = readingsCache.find((r) => Number(r.id) === id);
  if (reading) showQrForReading(reading);
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  formMsg.textContent = "";
  formMsg.className = "msg";

  const selectedCourseId = readingCourseSelect?.value || "";
  if (!selectedCourseId) {
    formMsg.textContent = "Create or select a course first.";
    formMsg.className = "msg err";
    return;
  }

  const textoHtml = getEditorHtml(createQuillEditor, "textoIngles");
  if (!textoHtml) {
    formMsg.textContent = "Please write the reading text.";
    formMsg.className = "msg err";
    return;
  }

  const course = coursesCache.find((c) => String(c.id) === String(selectedCourseId));

  const payload = {
    profesorId: Number(document.getElementById("profesorId").value),
    titulo: document.getElementById("titulo").value.trim(),
    textoIngles: textoHtml,
    estado: document.getElementById("estado").value,
    cursoId: Number.isNaN(Number(selectedCourseId)) ? null : Number(selectedCourseId),
    groupId: course?.code || selectedCourseId,
    cursoRef: course?.code || selectedCourseId,
  };

  const preguntasCards = [...preguntasBuilder.querySelectorAll(".pregunta-card")];
  const preguntasPayload = preguntasCards
    .map((card, i) => {
      const enunciado = card.querySelector(".preg-enunciado").value.trim();
      if (!enunciado) return null;
      const tipo = card.querySelector(".preg-tipo").value;
      const puntos = Number(card.querySelector(".preg-puntos").value || 1);

      let opciones = [];
      if (tipo !== "ABIERTA") {
        const rows = [...card.querySelectorAll(".op-row")];
        opciones = rows
          .map((row) => {
            const texto = row.querySelector(".op-texto")?.value.trim() || "";
            const isOk = Boolean(row.querySelector(".op-ok")?.checked);
            return { texto, correcta: isOk, esCorrecta: isOk };
          })
          .filter((o) => o.texto.length > 0);
      }

      return { orden: i + 1, enunciado, tipo, puntos, opciones };
    })
    .filter(Boolean);

  try {
    const res = await fetch("/api/readings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const creada = await res.json();
    readingCourseMap[creada.id] = selectedCourseId;
    localStorage.setItem(READING_COURSE_MAP_KEY, JSON.stringify(readingCourseMap));

    for (const preg of preguntasPayload) {
      const pRes = await fetch(`/api/readings/${creada.id}/preguntas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preg),
      });
      if (!pRes.ok) throw new Error(`Reading saved, but question ${preg.orden} failed`);
    }

    formMsg.textContent = "Reading saved";
    formMsg.classList.add("ok");
    form.reset();
    setEditorHtml(createQuillEditor, "");
    if (readingCourseSelect) readingCourseSelect.value = selectedCourseId;
    preguntasBuilder.innerHTML = "";
    addPreguntaCard(1);
    await loadReadings();
    showQrForReading(creada);
  } catch (err) {
    formMsg.textContent = err.message;
    formMsg.classList.add("err");
  }
});

refreshBtn?.addEventListener("click", async () => {
  await loadCourses();
  await loadReadings();
});

// --- Submissions ---
async function deleteEntregaById(entregaId) {
  if (!window.confirm("Delete this submission and its answers?")) return;
  try {
    const res = await fetch(`/api/entregas/${entregaId}`, { method: "DELETE" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const modal = document.getElementById("entrega-modal");
    if (modal && Number(modal.dataset.entregaId) === Number(entregaId)) {
      modal.style.display = "none";
    }
    await loadAllEntregas();
  } catch (err) {
    alert(`Could not delete submission: ${err.message}`);
  }
}

async function openEntregaModal(entregaId) {
  let data = null;
  try {
    const res = await fetch(`/api/entregas/${entregaId}/detalle`);
    if (res.ok) data = await res.json();
  } catch {
    data = null;
  }

  let modal = document.getElementById("entrega-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "entrega-modal";
    modal.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999;";
    modal.innerHTML = `
      <div style="background:#fff;color:#111827;max-width:740px;width:100%;max-height:85vh;overflow:auto;border-radius:12px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
          <h2 id="em-title" style="margin:0;"></h2>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" id="em-delete" class="btn-ghost btn-danger-ghost">Delete</button>
            <button type="button" id="em-close" class="btn-ghost">Close</button>
          </div>
        </div>
        <p id="em-score" class="msg ok"></p>
        <div id="em-detalle"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.id === "em-close") modal.style.display = "none";
      if (e.target.id === "em-delete" && modal.dataset.entregaId) {
        deleteEntregaById(Number(modal.dataset.entregaId));
      }
    });
  }

  modal.dataset.entregaId = String(entregaId);

  if (!data) {
    document.getElementById("em-title").textContent = "Submission";
    document.getElementById("em-score").textContent = "Could not load answers.";
    document.getElementById("em-detalle").innerHTML = "";
    modal.style.display = "flex";
    return;
  }

  document.getElementById("em-title").textContent = `${data.alumnoNombre || "Student"} · Attempt ${data.numeroIntento ?? 1}`;
  document.getElementById("em-score").textContent =
    `Score: ${data.puntuacionObtenida ?? 0} / ${data.puntuacionMaxima ?? 0}` +
    (data.pendientesRevision ? ` · Pending review: ${data.pendientesRevision}` : "");

  const detalle = Array.isArray(data.detalle) ? data.detalle : [];
  document.getElementById("em-detalle").innerHTML = detalle.length
    ? detalle
        .map((d, idx) => {
          const isOpen = String(d.tipo || "").toUpperCase() === "ABIERTA";
          const badge = d.pendienteRevision ? "Pending review" : d.correcta ? "Correct" : "Incorrect";
          const studentAnswer = d.respuestaTexto || d.opcionElegidaTexto || "(not recorded)";
          return `
            <article class="reading-item" style="margin-bottom:10px;">
              <header>
                <strong>${idx + 1}. ${escapeHtml(d.enunciado || "")}</strong>
                <span class="badge">${badge} (${escapeHtml(d.puntosObtenidos ?? 0)}/${escapeHtml(d.puntosMaximos ?? 0)})</span>
              </header>
              ${
                isOpen
                  ? `<p style="margin-top:6px;"><strong>Student answer:</strong> ${escapeHtml(studentAnswer)}</p>`
                  : `
                    <p style="margin-top:6px;"><strong>Student answer:</strong> ${escapeHtml(studentAnswer)}</p>
                    ${!d.correcta ? `<p style="margin-top:4px;"><strong>Correct option:</strong> ${escapeHtml(d.opcionCorrectaTexto || "-")}</p>` : ""}
                  `
              }
            </article>
          `;
        })
        .join("")
    : `<p class="empty">No answers recorded for this submission.</p>`;

  modal.style.display = "flex";
}

async function loadAllEntregas() {
  if (!entregasList) return;
  if (!readingsCache.length) {
    entregasList.innerHTML = `<p class="empty">Create a reading to start receiving submissions.</p>`;
    updateSummary(readingsCache, 0);
    return;
  }

  entregasList.innerHTML = `<p class="empty">Checking submissions...</p>`;
  try {
    const resultados = await Promise.all(
      readingsCache.map(async (r) => {
        const res = await fetch(`/api/entregas/reading/${r.id}`);
        if (!res.ok) return [];
        const items = await res.json();
        return (Array.isArray(items) ? items : []).map((e) => {
          const groupId = e.grupoId ?? r.cursoId ?? readingCourseMap[r.id];
          const course = coursesCache.find((c) => String(c.id) === String(groupId));
          const groupPart = course ? ` · ${course.name}` : "";
          return { ...e, readingTitulo: r.titulo || "Reading", groupPart };
        });
      })
    );

    const todas = resultados.flat();
    updateSummary(readingsCache, todas.length);

    if (!todas.length) {
      entregasList.innerHTML = `<p class="empty">No submissions recorded yet.</p>`;
      return;
    }

    entregasList.innerHTML = todas
      .map(
        (e) => `
        <article class="reading-item">
          <header>
            <h3>${escapeHtml(e.alumnoNombre || "Student")}</h3>
            <span class="badge">Attempt ${escapeHtml(e.numeroIntento ?? 1)}</span>
          </header>
          <p>Submitted for <strong>${escapeHtml(e.readingTitulo)}</strong>${escapeHtml(e.groupPart)}</p>
          <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn-ghost" data-entrega-id="${escapeHtml(e.id)}">View answers</button>
            <button type="button" class="btn-ghost btn-danger-ghost" data-delete-entrega-id="${escapeHtml(e.id)}">Delete</button>
          </div>
        </article>
      `
      )
      .join("");
  } catch (err) {
    entregasList.innerHTML = `<p class="msg err">Could not load submissions: ${err.message}</p>`;
  }
}

entregasList?.addEventListener("click", (e) => {
  const delBtn = e.target.closest("[data-delete-entrega-id]");
  if (delBtn) {
    deleteEntregaById(Number(delBtn.dataset.deleteEntregaId));
    return;
  }
  const btn = e.target.closest("[data-entrega-id]");
  if (!btn) return;
  openEntregaModal(Number(btn.dataset.entregaId));
});

refreshEntregasBtn?.addEventListener("click", loadAllEntregas);

globalSearchInput?.addEventListener("input", renderReadingsList);

document.querySelectorAll("#activityRangePills button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#activityRangePills button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activityRange = btn.dataset.range;
    drawActivityChart();
  });
});

document.getElementById("rangeSelect")?.addEventListener("change", (e) => {
  activityRange = e.target.value;
  document.querySelectorAll("#activityRangePills button").forEach((b) => {
    b.classList.toggle("active", b.dataset.range === activityRange);
  });
  drawActivityChart();
});

document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = document.querySelector(`[data-section="${btn.dataset.view}"]`);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

addPreguntaCard(1);
loadCourses().then(loadReadings);

if (qrHostInput) {
  qrHostInput.value = localStorage.getItem(QR_HOST_STORAGE_KEY) || "";
  qrHostInput.addEventListener("input", () => {
    localStorage.setItem(QR_HOST_STORAGE_KEY, qrHostInput.value.trim());
  });
}
