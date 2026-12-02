// ---- Formulaire d'inscription multi-étapes ----
(function () {
  const form = document.getElementById("signupForm");
  if (!form) return;

  const panels = Array.from(form.querySelectorAll(".panel"));
  const steps = Array.from(document.querySelectorAll(".step"));
  const totalEl = document.getElementById("totalPrice");
  const recapEl = document.getElementById("recap");
  const feedback = document.getElementById("signupFeedback");
  const success = document.getElementById("success");
  let current = 1;

  const euros = (n) => `${n} €`;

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

  // Validation simple d'un panneau
  function validatePanel(n) {
    const panel = panels.find((p) => +p.dataset.panel === n);
    const required = panel.querySelectorAll("[required]");
    for (const field of required) {
      if (!field.value || (field.type === "checkbox" && !field.checked)) {
        field.focus();
        field.classList.add("invalid");
        setTimeout(() => field.classList.remove("invalid"), 1500);
        return false;
      }
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) {
        field.focus();
        field.classList.add("invalid");
        setTimeout(() => field.classList.remove("invalid"), 1500);
        return false;
      }
    }
    return true;
  }

  function computeTotal() {
    const formule = form.querySelector('input[name="formule"]:checked');
    let total = formule ? +formule.dataset.price : 0;
    form.querySelectorAll('input[name="option"]:checked').forEach((o) => {
      total += +o.dataset.price;
    });
    return total;
  }

  function updateTotal() {
    if (totalEl) totalEl.textContent = euros(computeTotal());
  }

  function buildRecap() {
    const d = new FormData(form);
    const prenom = (d.get("prenom") || "").toString().trim();
    const nom = (d.get("nom") || "").toString().trim();
    const email = (d.get("email") || "").toString().trim();
    const tel = (d.get("tel") || "").toString().trim();
    const formuleInput = form.querySelector('input[name="formule"]:checked');
    const formule = formuleInput ? formuleInput.value : "—";
    const formulePrice = formuleInput ? +formuleInput.dataset.price : 0;
    const paiement = (d.get("paiement") || "").toString();

    const options = Array.from(form.querySelectorAll('input[name="option"]:checked')).map((o) => ({
      label: o.value,
      price: +o.dataset.price,
    }));

    let rows = "";
    rows += recapRow("Adhérent", `${prenom} ${nom}`.trim() || "—");
    rows += recapRow("Contact", [email, tel].filter(Boolean).join(" · ") || "—");
    rows += recapRow("Formule", formule, euros(formulePrice));
    options.forEach((o) => (rows += recapRow("Option", o.label, euros(o.price))));
    rows += recapRow("Paiement", paiement || "—");

    recapEl.innerHTML = rows;
  }

  function recapRow(label, value, price) {
    return `<div class="recap-row">
      <span class="recap-label">${label}</span>
      <span class="recap-value">${value}</span>
      <span class="recap-price">${price || ""}</span>
    </div>`;
  }

  // Navigation
  form.addEventListener("click", (e) => {
    if (e.target.matches("[data-next]")) {
      if (!validatePanel(current)) return;
      const next = current + 1;
      if (next === 4) {
        buildRecap();
        updateTotal();
      }
      showStep(next);
    }
    if (e.target.matches("[data-prev]")) {
      showStep(current - 1);
    }
  });

  // Choix de formule = sélection visuelle + total
  form.addEventListener("change", (e) => {
    if (e.target.name === "formule" || e.target.name === "option") updateTotal();
  });

  // Soumission (démo, pas d'envoi réel)
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validatePanel(4)) {
      feedback.textContent = "Merci d'accepter le règlement avant de valider.";
      feedback.className = "form-feedback err";
      return;
    }
    const prenom = (new FormData(form).get("prenom") || "").toString().trim();
    document.getElementById("successMsg").textContent =
      `Merci ${prenom || ""} ! Ta demande d'adhésion (total estimé ${euros(computeTotal())}) a bien été enregistrée. ` +
      `Un membre du bureau te recontacte sous 48 h. (Démo : aucune donnée n'est réellement envoyée.)`;
    form.querySelectorAll(".panel").forEach((p) => (p.style.display = "none"));
    document.getElementById("steps").style.display = "none";
    success.hidden = false;
    success.classList.add("show");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  updateTotal();
})();
