// ---- Demande d'inscription multi-étapes (envoi par email au club) ----
(function () {
  const CLUB_EMAIL = "contact@coachchildren.com";
  const form = document.getElementById("signupForm");
  if (!form) return;

  const panels = Array.from(form.querySelectorAll(".panel"));
  const steps = Array.from(document.querySelectorAll(".step"));
  const recapEl = document.getElementById("recap");
  const feedback = document.getElementById("signupFeedback");
  const success = document.getElementById("success");
  let current = 1;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function showStep(n) {
    current = n;
    panels.forEach((p) => p.classList.toggle("is-active", +p.dataset.panel === n));
    steps.forEach((s) => {
      const sn = +s.dataset.step;
      s.classList.toggle("is-active", sn === n);
      s.classList.toggle("is-done", sn < n);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function flag(field) {
    field.focus();
    field.classList.add("invalid");
    setTimeout(() => field.classList.remove("invalid"), 1500);
  }

  function validatePanel(n) {
    const panel = panels.find((p) => +p.dataset.panel === n);
    for (const field of panel.querySelectorAll("[required]")) {
      if (field.type === "checkbox" ? !field.checked : !field.value.trim()) { flag(field); return false; }
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) { flag(field); return false; }
    }
    return true;
  }

  function data() {
    const d = new FormData(form);
    const get = (k) => (d.get(k) || "").toString().trim();
    const naissance = get("naissance");
    return {
      enfant: `${get("prenom")} ${get("nom")}`.trim(),
      prenom: get("prenom"),
      naissance: naissance ? naissance.split("-").reverse().join("/") : "",
      sante: get("sante"),
      parent: get("parent"),
      tel: get("tel"),
      email: get("email"),
      adresse: get("adresse"),
      sports: d.getAll("sport").join(", "),
    };
  }

  function lines(v) {
    return [
      ["Enfant", v.enfant],
      ["Date de naissance", v.naissance],
      ["Informations utiles", v.sante],
      ["Parent", v.parent],
      ["Téléphone", v.tel],
      ["Email", v.email],
      ["Adresse", v.adresse],
      ["Sports souhaités", v.sports || "À découvrir"],
    ].filter(([, val]) => val);
  }

  function buildRecap() {
    recapEl.innerHTML = lines(data())
      .map(([label, value]) => `<div class="recap-row"><span class="recap-label">${esc(label)}</span><span class="recap-value">${esc(value)}</span><span class="recap-price"></span></div>`)
      .join("");
  }

  form.addEventListener("click", (e) => {
    if (e.target.matches("[data-next]")) {
      if (!validatePanel(current)) return;
      if (current + 1 === 4) buildRecap();
      showStep(current + 1);
    }
    if (e.target.matches("[data-prev]")) showStep(current - 1);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    for (const n of [1, 2, 3]) {
      if (!validatePanel(n)) {
        showStep(n);
        validatePanel(n);
        feedback.textContent = "Merci de compléter les champs obligatoires.";
        feedback.className = "form-feedback err";
        return;
      }
    }
    const v = data();
    const body = "Bonjour,\n\nJe souhaite inscrire mon enfant à Coach Children.\n\n" +
      lines(v).map(([l, val]) => `${l} : ${val}`).join("\n") + "\n\nMerci !";
    window.location.href = `mailto:${CLUB_EMAIL}?subject=${encodeURIComponent("Demande d'inscription – " + v.enfant)}&body=${encodeURIComponent(body)}`;
    document.getElementById("successMsg").textContent =
      `Votre messagerie s'est ouverte avec la demande d'inscription de ${v.prenom || "votre enfant"} déjà rédigée : envoyez-la pour la transmettre au club. ` +
      `Si rien ne s'est ouvert, écrivez directement à ${CLUB_EMAIL}.`;
    form.querySelectorAll(".panel").forEach((p) => (p.style.display = "none"));
    document.getElementById("steps").style.display = "none";
    success.hidden = false;
    success.classList.add("show");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
