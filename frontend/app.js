const STORAGE_KEY = "cvstudio_local_v1";

const DEFAULT_STATE = {
  template: "classic",
  order: ["identity", "summary", "experience", "education", "skills"],
  identity: {
    fullName: "",
    email: "",
    phone: "",
    city: "Fès",
    title: "",
    photoDataUrl: ""
  },
  summary: "",
  skills: "",
  experiences: [{ role: "", company: "", period: "", details: "" }],
  education: [{ degree: "", school: "", period: "" }],
  letter: { company: "", subject: "", body: "" }
};

let state = loadState();
let activeTab = "cv";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      identity: { ...DEFAULT_STATE.identity, ...(parsed.identity || {}) },
      letter: { ...DEFAULT_STATE.letter, ...(parsed.letter || {}) },
      order: Array.isArray(parsed.order) && parsed.order.length ? parsed.order : [...DEFAULT_STATE.order],
      experiences: Array.isArray(parsed.experiences) && parsed.experiences.length ? parsed.experiences : structuredClone(DEFAULT_STATE.experiences),
      education: Array.isArray(parsed.education) && parsed.education.length ? parsed.education : structuredClone(DEFAULT_STATE.education)
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState(message = "Enregistré") {
  const serialized = JSON.stringify(state);
  localStorage.setItem(STORAGE_KEY, serialized);
  const time = new Date().toLocaleTimeString("fr-FR");
  const kb = (new Blob([serialized]).size / 1024).toFixed(1);
  setFeedback(`${message} — localStorage[${STORAGE_KEY}] (${kb} Ko) à ${time}.`);
}

function setFeedback(msg) {
  const el = document.getElementById("feedbackMsg");
  if (el) el.textContent = msg;
}

function moveSection(key, delta) {
  const i = state.order.indexOf(key);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= state.order.length) return;
  [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
  renderEditor();
  renderPreview();
}

function renderEditor() {
  const container = document.getElementById("sectionsContainer");
  container.innerHTML = "";

  const labels = {
    identity: "Informations personnelles & photo",
    summary: "Profil professionnel",
    experience: "Expériences",
    education: "Formation",
    skills: "Compétences"
  };

  state.order.forEach((key, idx) => {
    const card = document.createElement("div");
    card.className = "section-card";

    const head = document.createElement("div");
    head.className = "section-head";
    head.innerHTML = `
      <h2>${labels[key]}</h2>
      <div class="order-btns">
        <button type="button" data-move="${key}:-1" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" data-move="${key}:1" ${idx === state.order.length - 1 ? "disabled" : ""}>↓</button>
      </div>
    `;
    card.appendChild(head);

    if (key === "identity") {
      card.innerHTML += `
        <div class="grid-2">
          <label class="field"><span>Nom complet</span><input data-id="fullName" value="${escapeAttr(state.identity.fullName)}"></label>
          <label class="field"><span>Email</span><input data-id="email" value="${escapeAttr(state.identity.email)}"></label>
          <label class="field"><span>Téléphone</span><input data-id="phone" value="${escapeAttr(state.identity.phone)}"></label>
          <label class="field"><span>Ville</span><input data-id="city" value="${escapeAttr(state.identity.city)}"></label>
        </div>
        <label class="field"><span>Intitulé professionnel</span><input data-id="title" value="${escapeAttr(state.identity.title)}"></label>
        <label class="field"><span>Photo de profil (locale)</span><input id="photoInput" type="file" accept="image/*"></label>
      `;
    } else if (key === "summary") {
      card.innerHTML += `<textarea id="summaryInput" rows="3" placeholder="Résumé de votre parcours...">${escapeHtml(state.summary)}</textarea>`;
    } else if (key === "skills") {
      card.innerHTML += `<input id="skillsInput" placeholder="DevOps, Docker, Python, Qualité..." value="${escapeAttr(state.skills)}">`;
    } else if (key === "experience") {
      state.experiences.forEach((exp, i) => {
        card.innerHTML += `
          <div class="grid-2">
            <input data-exp="${i}:role" placeholder="Poste" value="${escapeAttr(exp.role)}">
            <input data-exp="${i}:company" placeholder="Entreprise" value="${escapeAttr(exp.company)}">
          </div>
          <input data-exp="${i}:period" placeholder="Période" value="${escapeAttr(exp.period)}" style="margin-top:6px">
          <textarea data-exp="${i}:details" rows="2" placeholder="Réalisations..." style="margin-top:6px">${escapeHtml(exp.details)}</textarea>
        `;
      });
      card.innerHTML += `<button type="button" id="addExpBtn" class="btn secondary" style="margin-top:8px">+ Ajouter une expérience</button>`;
    } else if (key === "education") {
      state.education.forEach((edu, i) => {
        card.innerHTML += `
          <div class="grid-2">
            <input data-edu="${i}:degree" placeholder="Diplôme" value="${escapeAttr(edu.degree)}">
            <input data-edu="${i}:school" placeholder="Établissement" value="${escapeAttr(edu.school)}">
          </div>
          <input data-edu="${i}:period" placeholder="Année / Période" value="${escapeAttr(edu.period)}" style="margin-top:6px">
        `;
      });
      card.innerHTML += `<button type="button" id="addEduBtn" class="btn secondary" style="margin-top:8px">+ Ajouter une formation</button>`;
    }

    container.appendChild(card);
  });

  bindEditorEvents();
}

function bindEditorEvents() {
  document.querySelectorAll("[data-move]").forEach((btn) => {
    btn.onclick = () => {
      const [key, delta] = btn.dataset.move.split(":");
      moveSection(key, Number(delta));
    };
  });

  document.querySelectorAll("[data-id]").forEach((inp) => {
    inp.oninput = () => { state.identity[inp.dataset.id] = inp.value; renderPreview(); };
  });

  const photoInput = document.getElementById("photoInput");
  if (photoInput) {
    photoInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { state.identity.photoDataUrl = String(reader.result || ""); renderPreview(); };
      reader.readAsDataURL(file);
    };
  }

  const summaryInput = document.getElementById("summaryInput");
  if (summaryInput) summaryInput.oninput = (e) => { state.summary = e.target.value; renderPreview(); };

  const skillsInput = document.getElementById("skillsInput");
  if (skillsInput) skillsInput.oninput = (e) => { state.skills = e.target.value; renderPreview(); };

  document.querySelectorAll("[data-exp]").forEach((el) => {
    el.oninput = () => {
      const [i, field] = el.dataset.exp.split(":");
      state.experiences[Number(i)][field] = el.value;
      renderPreview();
    };
  });

  document.querySelectorAll("[data-edu]").forEach((el) => {
    el.oninput = () => {
      const [i, field] = el.dataset.edu.split(":");
      state.education[Number(i)][field] = el.value;
      renderPreview();
    };
  });

  const addExpBtn = document.getElementById("addExpBtn");
  if (addExpBtn) addExpBtn.onclick = () => { state.experiences.push({ role: "", company: "", period: "", details: "" }); renderEditor(); renderPreview(); };

  const addEduBtn = document.getElementById("addEduBtn");
  if (addEduBtn) addEduBtn.onclick = () => { state.education.push({ degree: "", school: "", period: "" }); renderEditor(); renderPreview(); };
}

function renderPreview() {
  const preview = document.getElementById("livePreview");
  preview.className = `cv-sheet template-${state.template}`;

  if (activeTab === "letter") {
  const today = new Date().toLocaleDateString("fr-FR");
  preview.innerHTML = `
    <div class="letter-sheet">
      <div class="letter-meta">
        <div>
          <strong>${escapeHtml(state.identity.fullName || "Prénom Nom")}</strong><br>
          ${escapeHtml(state.identity.city || "")}<br>
          ${escapeHtml([state.identity.email, state.identity.phone].filter(Boolean).join(" • "))}
        </div>
        <div style="text-align:right">
          À : <strong>${escapeHtml(state.letter.company || "Destinataire")}</strong><br>
          Le ${escapeHtml(today)}
        </div>
      </div>
      <div class="letter-subject">Objet : ${escapeHtml(state.letter.subject || "Candidature")}</div>
      <div class="letter-body">${escapeHtml(state.letter.body || "Rédigez votre lettre à gauche...")}</div>
      <div class="letter-sign">${escapeHtml(state.identity.fullName || "Signature")}</div>
    </div>
  `;
  return;
  }

  const avatarHtml = state.identity.photoDataUrl
    ? `<img class="cv-avatar" src="${state.identity.photoDataUrl}" alt="Photo de profil">`
    : "";

  const headerHtml = `
    <div class="cv-header">
      ${avatarHtml}
      <div>
        <h1 style="margin:0">${escapeHtml(state.identity.fullName || "Prénom Nom")}</h1>
        <div>${escapeHtml(state.identity.title || "Intitulé professionnel")}</div>
        <small>${escapeHtml([state.identity.email, state.identity.phone, state.identity.city].filter(Boolean).join(" • "))}</small>
      </div>
    </div>
  `;

  const blocks = state.order.map((key) => {
    if (key === "summary" && state.summary) {
      return `<div class="cv-block"><h3>Profil</h3><p>${escapeHtml(state.summary)}</p></div>`;
    }
    if (key === "skills" && state.skills) {
      return `<div class="cv-block"><h3>Compétences</h3><p>${escapeHtml(state.skills)}</p></div>`;
    }
    if (key === "experience") {
      const items = state.experiences.filter((x) => x.role || x.company || x.details);
      if (!items.length) return "";
      return `<div class="cv-block"><h3>Expériences</h3>${items.map((x) => `<p><strong>${escapeHtml(x.role)}</strong> — ${escapeHtml(x.company)} (${escapeHtml(x.period)})<br>${escapeHtml(x.details)}</p>`).join("")}</div>`;
    }
    if (key === "education") {
      const items = state.education.filter((x) => x.degree || x.school);
      if (!items.length) return "";
      return `<div class="cv-block"><h3>Formation</h3>${items.map((x) => `<p><strong>${escapeHtml(x.degree)}</strong> — ${escapeHtml(x.school)} (${escapeHtml(x.period)})</p>`).join("")}</div>`;
    }
    return "";
  }).join("");

  preview.innerHTML = headerHtml + blocks;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

document.getElementById("templateSelect").onchange = (e) => { state.template = e.target.value; renderPreview(); };
document.getElementById("saveLocalBtn").onclick = () => saveState();
document.getElementById("printBtn").onclick = () => window.print();

document.querySelectorAll(".tab").forEach((btn) => {
  btn.onclick = () => {
    activeTab = btn.dataset.tab;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === btn));
    document.getElementById("cvEditor").classList.toggle("hidden", activeTab !== "cv");
    document.getElementById("letterEditor").classList.toggle("hidden", activeTab !== "letter");
    renderPreview();
  };
});

document.getElementById("letterCompany").value = state.letter.company;
document.getElementById("letterSubject").value = state.letter.subject;
document.getElementById("letterBody").value = state.letter.body;
["letterCompany", "letterSubject", "letterBody"].forEach((id) => {
  document.getElementById(id).oninput = (e) => {
    const key = id.replace("letter", "").toLowerCase();
    state.letter[key] = e.target.value;
    renderPreview();
  };
});
document.getElementById("saveLetterBtn").onclick = () => saveState("Lettre enregistrée sur cet appareil.");

document.getElementById("exportJsonBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cvstudio-backup.json";
  a.click();
  URL.revokeObjectURL(url);
  setFeedback("Export JSON téléchargé (cvstudio-backup.json).");
};

document.getElementById("importJsonInput").onchange = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      state = { ...structuredClone(DEFAULT_STATE), ...parsed };
      saveState("Import JSON réussi");
      renderEditor();
      renderPreview();
    } catch {
      setFeedback("Fichier JSON invalide.");
    }
  };
  reader.readAsText(file);
};

document.getElementById("resetLocalBtn").onclick = () => {
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(DEFAULT_STATE);
  renderEditor();
  renderPreview();
  setFeedback(`Données locales supprimées (${STORAGE_KEY}).`);
};

document.getElementById("templateSelect").value = state.template;
renderEditor();
renderPreview();