// Menu mobile
const navToggle = document.getElementById("navToggle");
const nav = document.getElementById("nav");
if (navToggle && nav) {
  navToggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => nav.classList.remove("open"))
  );
}

// Année courante dans le footer
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Formulaire de contact (démo — pas d'envoi réel pour l'instant)
const form = document.getElementById("contactForm");
const feedback = document.getElementById("formFeedback");
if (form && feedback) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const nom = (data.get("nom") || "").toString().trim();
    const email = (data.get("email") || "").toString().trim();
    const message = (data.get("message") || "").toString().trim();

    if (!nom || !email || !message) {
      feedback.textContent = "Merci de remplir tous les champs.";
      feedback.className = "form-feedback err";
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.textContent = "L'adresse email ne semble pas valide.";
      feedback.className = "form-feedback err";
      return;
    }

    feedback.textContent = `Merci ${nom} ! Ton message a bien été pris en compte (démo).`;
    feedback.className = "form-feedback ok";
    form.reset();
  });
}
