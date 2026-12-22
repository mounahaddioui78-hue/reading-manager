const form = document.getElementById("reading-form");
const formMsg = document.getElementById("form-msg");
const listEl = document.getElementById("readings-list");
const refreshBtn = document.getElementById("btn-refresh");

// QR preview
const qrPreview = document.getElementById("qr-preview");
const qrTitle = document.getElementById("qr-title");
const qrImg = document.getElementById("qr-img");
const qrUrlInput = document.getElementById("qr-url-input");
const qrCopyMsg = document.getElementById("qr-copy-msg");
const closeQrBtn = document.getElementById("btn-close-qr");
const copyQrBtn = document.getElementById("btn-copy-qr-url");
const qrHostInput = document.getElementById("qrHostInput");

// Course QR scanner
const cursoQrInput = document.getElementById("cursoQrInput");
const btnScanQr = document.getElementById("btn-scan-qr");
const qrFileInput = document.getElementById("qr-file-input");
const qrCameraBox = document.getElementById("qr-camera-box");
const qrVideo = document.getElementById("qr-video");
const btnStopQr = document.getElementById("btn-stop-qr");
const qrCursoMsg = document.getElementById("qr-curso-msg");

// Questions builder
const preguntasBuilder = document.getElementById("preguntas-builder");
const btnAddPregunta = document.getElementById("btn-add-pregunta");

// Submissions
const entregasList = document.getElementById("entregas-list");
const refreshEntregasBtn = document.getElementById("btn-refresh-entregas");

// Summary
const kpiTotal = document.getElementById("kpi-total");
const kpiPublished = document.getElementById("kpi-published");
const readingsCount = document.getElementById("readings-count");
const resumenLecturas = document.getElementById("resumen-lecturas");
const resumenPublicadas = document.getElementById("resumen-publicadas");
const resumenBorradores = document.getElementById("resumen-borradores");
const resumenEntregas = document.getElementById("resumen-entregas");

let readingsCache = [];
let qrStream = null;
let qrRafId = null;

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
  return `${getBaseOrigin()}/alumno.html?token=${encodeURIComponent(tokenQr || "")}`;
}

function showQrForReading(reading) {
  if (!reading?.tokenQr || !qrPreview || !qrImg) return;
  const url = buildAlumnoUrl(reading.tokenQr);

  qrTitle.textContent = `QR · ${reading.titulo || "Reading"}`;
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

closeQrBtn?.addEventListener("click", () => {
  if (qrPreview) qrPreview.style.display = "none";
});

copyQrBtn?.addEventListener("click", async () => {
  if (!qrUrlInput?.value) return;
  try {
    await navigator.clipboard.writeText(qrUrlInput.value);
    qrCopyMsg.textContent = "✅ Copied";
    qrCopyMsg.className = "msg ok";
  } catch {
    qrUrlInput.select();
    document.execCommand("copy");
    qrCopyMsg.textContent = "✅ Copied";
    qrCopyMsg.className = "msg ok";
  }
});

function parseCursoFromQr(rawText) {
  const txt = String(rawText || "").trim();
  if (!txt) return "";
  try {
    const url = new URL(txt);
    return (
      url.searchParams.get("curso") ||
      url.searchParams.get("cursoId") ||
      url.searchParams.get("course") ||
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

btnScanQr?.addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia || typeof jsQR !== "function") {
    qrCursoMsg.textContent = "Camera unavailable; use 'Upload QR' or type the code.";
    return;
  }
  try {
    stopQrCamera();
    qrStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    qrVideo.srcObject = qrStream;
    await qrVideo.play();
    qrCameraBox.style.display = "";
    qrCursoMsg.textContent = "Point the camera at the course QR code...";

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
          cursoQrInput.value = parseCursoFromQr(code.data);
          qrCursoMsg.textContent = `✅ Course scanned: ${cursoQrInput.value}`;
          stopQrCamera();
          return;
        }
      }
      qrRafId = requestAnimationFrame(tick);
    };
    qrRafId = requestAnimationFrame(tick);
  } catch {
    qrCursoMsg.textContent = "Could not open camera (check HTTPS permissions).";
  }
});

qrFileInput?.addEventListener("change", (e) => {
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
      cursoQrInput.value = parseCursoFromQr(code.data);
      qrCursoMsg.textContent = `✅ Course read from image: ${cursoQrInput.value}`;
    } else {
      qrCursoMsg.textContent = "No QR code detected in the image.";
    }
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(file);
});

// --- Questions builder ---
function addPreguntaCard(ordenInicial = null) {
  if (!preguntasBuilder) return;
  const index = preguntasBuilder.children.length + 1;
  const orden = ordenInicial ?? index;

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
        <input type="text" class="preg-enunciado" placeholder="e.g. What happened in the story?" />
      </div>
      <div class="field full preg-opciones">
        <label>Options (mark the correct one)</label>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <input type="text" class="op-texto" placeholder="Option A" style="flex:1;" />
          <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" class="op-ok" /> Correct</label>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <input type="text" class="op-texto" placeholder="Option B" style="flex:1;" />
          <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" class="op-ok" /> Correct</label>
        </div>
        <div style="display:flex;gap:8px;">
          <input type="text" class="op-texto" placeholder="Option C (optional)" style="flex:1;" />
          <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" class="op-ok" /> Correct</label>
        </div>
      </div>
    </div>
  `;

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

// --- Readings + Summary ---
function updateSummary(readings, entregasCount = 0) {
  const total = readings.length;
  const published = readings.filter((r) => r.estado === "PUBLISHED").length;
  const drafts = readings.filter((r) => r.estado === "DRAFT").length;

  if (kpiTotal) kpiTotal.textContent = String(total);
  if (kpiPublished) kpiPublished.textContent = String(published);
  if (readingsCount) readingsCount.textContent = `${total} items`;

  if (resumenLecturas) resumenLecturas.textContent = String(total);
  if (resumenPublicadas) resumenPublicadas.textContent = String(published);
  if (resumenBorradores) resumenBorradores.textContent = String(drafts);
  if (resumenEntregas) resumenEntregas.textContent = String(entregasCount);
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

    if (!readingsCache.length) {
      listEl.innerHTML = `<p class="empty">No readings created yet.</p>`;
      await loadAllEntregas();
      return;
    }

    listEl.innerHTML = readingsCache
      .map(
        (r) => `
        <article class="reading-item">
          <header>
            <h3>#${escapeHtml(r.id)} · ${escapeHtml(r.titulo || "Untitled")}</h3>
            <span class="badge">${escapeHtml(r.estado || "DRAFT")}</span>
          </header>
          <p>${escapeHtml(r.textoIngles || "")}</p>
          <div style="margin-top: 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
            <button type="button" class="btn-ghost" data-qr-id="${escapeHtml(r.id)}">Show QR</button>
            <small class="muted-link">Token: ${escapeHtml(r.tokenQr || "-")}</small>
          </div>
        </article>
      `
      )
      .join("");

    await loadAllEntregas();
  } catch (err) {
    listEl.innerHTML = `<p class="msg err">Could not load readings: ${err.message}</p>`;
  }
}

listEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-qr-id]");
  if (!btn) return;
  const id = Number(btn.dataset.qrId);
  const reading = readingsCache.find((r) => Number(r.id) === id);
  if (reading) showQrForReading(reading);
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  formMsg.textContent = "";
  formMsg.className = "msg";

  const courseQr = cursoQrInput?.value?.trim() || "";

  const payload = {
    profesorId: Number(document.getElementById("profesorId").value),
    titulo: document.getElementById("titulo").value.trim(),
    textoIngles: document.getElementById("textoIngles").value.trim(),
    estado: document.getElementById("estado").value,
    cursoRef: courseQr || null,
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
        const textos = [...card.querySelectorAll(".op-texto")];
        const oks = [...card.querySelectorAll(".op-ok")];
        opciones = textos
          .map((inp, idx) => ({ texto: inp.value.trim(), correcta: Boolean(oks[idx]?.checked) }))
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
    if (!res.ok) throw new Error(`HTTP ${res.status} (check profesorId)`);

    const creada = await res.json();

    for (const preg of preguntasPayload) {
      const pRes = await fetch(`/api/readings/${creada.id}/preguntas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preg),
      });
      if (!pRes.ok) throw new Error(`Reading saved, but question #${preg.orden} failed`);
    }

    formMsg.textContent = `✅ Reading saved${preguntasPayload.length ? ` with ${preguntasPayload.length} question(s)` : ""}. QR ready.`;
    formMsg.classList.add("ok");
    form.reset();
    if (qrCursoMsg) qrCursoMsg.textContent = "";
    stopQrCamera();
    preguntasBuilder.innerHTML = "";
    addPreguntaCard(1);
    await loadReadings();
    showQrForReading(creada);
  } catch (err) {
    formMsg.textContent = `❌ ${err.message}`;
    formMsg.classList.add("err");
  }
});

refreshBtn?.addEventListener("click", loadReadings);

// --- Submissions ---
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
        return (Array.isArray(items) ? items : []).map((e) => ({
          ...e,
          readingTitulo: r.titulo || `Reading #${r.id}`,
          readingId: r.id,
        }));
      })
    );

    const todas = resultados.flat();
    updateSummary(readingsCache, todas.length);

    if (!todas.length) {
      entregasList.innerHTML = `<p class="empty">No submissions from students yet.</p>`;
      return;
    }

    entregasList.innerHTML = todas
      .map(
        (e) => `
        <article class="reading-item">
          <header>
            <h3>${escapeHtml(e.alumnoNombre || "Anonymous student")}</h3>
            <span class="badge">Attempt ${escapeHtml(e.numeroIntento ?? 1)}</span>
          </header>
          <p>Submitted <strong>${escapeHtml(e.readingTitulo)}</strong> · Code: ${escapeHtml(e.codigoConsultaHash || "-")}</p>
        </article>
      `
      )
      .join("");
  } catch (err) {
    entregasList.innerHTML = `<p class="msg err">Could not load submissions: ${err.message}</p>`;
  }
}

refreshEntregasBtn?.addEventListener("click", loadAllEntregas);

addPreguntaCard(1);
loadReadings();

const QR_HOST_STORAGE_KEY = "rm_qr_host";
if (qrHostInput) {
  qrHostInput.value = localStorage.getItem(QR_HOST_STORAGE_KEY) || "";
  qrHostInput.addEventListener("input", () => {
    localStorage.setItem(QR_HOST_STORAGE_KEY, qrHostInput.value.trim());
  });
}
