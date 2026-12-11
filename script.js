// ---- Menu mobile ----
const navToggle = document.getElementById("navToggle");
const nav = document.getElementById("nav");
if (navToggle && nav) {
  navToggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => nav.classList.remove("open"))
  );
}

// ---- Année courante dans le footer ----
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---- Animations au scroll (reveal) ----
const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setupReveal() {
  if (prefersReduced) return;
  const selectors = [
    ".section > .container > .eyebrow",
    ".section h2",
    ".two-col > div",
    ".media-card",
    ".card",
    ".member",
    ".news-item",
    ".shot",
    ".quote",
    ".faq details",
    ".price",
    ".hours",
  ];
  const nodes = [];
  document.querySelectorAll(selectors.join(",")).forEach((el) => {
    el.classList.add("reveal");
    nodes.push(el);
  });

  // Léger décalage en cascade entre voisins
  const groups = new Map();
  nodes.forEach((el) => {
    const parent = el.parentElement;
    const arr = groups.get(parent) || [];
    el.style.setProperty("--reveal-delay", `${Math.min(arr.length, 6) * 70}ms`);
    arr.push(el);
    groups.set(parent, arr);
  });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  nodes.forEach((el) => io.observe(el));
}

// ---- Compteurs animés (section chiffres) ----
function setupCounters() {
  const stats = document.querySelectorAll(".stat-num[data-count]");
  if (!stats.length) return;
  const animate = (el) => {
    const target = parseInt(el.dataset.count, 10);
    const suffix = el.dataset.suffix || "";
    if (prefersReduced || isNaN(target)) {
      el.textContent = target + suffix;
      return;
    }
    const duration = 1200;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );
  stats.forEach((el) => io.observe(el));
}

// ---- Barre de progression de lecture ----
function setupProgress() {
  const bar = document.getElementById("scrollProgress");
  if (!bar) return;
  const onScroll = () => {
    const h = document.documentElement;
    const scrolled = h.scrollTop / (h.scrollHeight - h.clientHeight || 1);
    bar.style.transform = `scaleX(${scrolled})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// ---- Formulaire de contact (ouvre la messagerie vers le club) ----
function setupContactForm() {
  const form = document.getElementById("contactForm");
  const feedback = document.getElementById("formFeedback");
  if (!form || !feedback) return;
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
    const body = `${message}\n\n${nom}\n${email}`;
    window.location.href = `mailto:contact@coachchildren.com?subject=${encodeURIComponent("Message de " + nom + " via le site")}&body=${encodeURIComponent(body)}`;
    feedback.textContent = `Merci ${nom} ! Ta messagerie s'est ouverte avec ton message : il ne reste qu'à l'envoyer. Sinon, écris à contact@coachchildren.com.`;
    feedback.className = "form-feedback ok";
    form.reset();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupReveal();
  setupCounters();
  setupProgress();
  setupContactForm();
});
