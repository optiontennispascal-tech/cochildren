// ---- Menu mobile ----
const navToggle = document.getElementById("navToggle");
const nav = document.getElementById("nav");
if (navToggle && nav) {
  const setOpen = (open) => {
    nav.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  };
  navToggle.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
}

// ---- Année courante dans le footer ----
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---- Animations au scroll (reveal) ----
const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setupReveal() {
  if (prefersReduced) return;
  const selectors = [
    ".head",
    ".tennis-photo",
    ".tennis-text > *",
    ".levels li",
    ".about > *",
    ".about-text p",
    ".sports",
    ".sport-panel",
    ".session > div",
    ".steps-list li",
    ".mosaic figure",
    ".club-grid > div",
    ".faq-grid > div",
    ".info-card",
    ".cta-inner > *",
    ".contact-grid > *",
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
          (entry.target._revealTargets || [entry.target]).forEach((t) => t.classList.add("in"));
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  // Les éléments dévoilés par clip-path sont invisibles pour l'observer : on observe leur parent
  nodes.forEach((el) => {
    if (el.matches(".mosaic figure, .sport-panel")) {
      const host = el.parentElement;
      if (!host._revealTargets) { host._revealTargets = []; io.observe(host); }
      host._revealTargets.push(el);
    } else {
      io.observe(el);
    }
  });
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
    feedback.textContent = `Merci ${nom} ! Votre messagerie s'est ouverte avec votre message : il ne reste qu'à l'envoyer. Sinon, écrivez à contact@coachchildren.com.`;
    feedback.className = "form-feedback ok";
    form.reset();
  });
}

// ---- Sélecteur de sports ----
const SPORTS = {
  foot: { tag: "Sport collectif", name: "Football", img: "https://images.pexels.com/photos/8813572/pexels-photo-8813572.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-football.jpg", alt: "Un enfant joue au football dans un parc",
    text: "Conduite de balle, passes et petits matchs : on apprend à jouer ensemble et à se faire confiance.", skills: ["Coordination pied-ballon", "Jeu collectif", "Endurance"] },
  basket: { tag: "Sport collectif", name: "Basket", img: "https://images.pexels.com/photos/8337470/pexels-photo-8337470.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-basket.jpg", alt: "Des enfants jouent au basket",
    text: "Dribbles, tirs et jeux d'adresse : un sport rapide qui donne confiance et apprend à lever la tête.", skills: ["Adresse", "Coordination main-œil", "Vision du jeu"] },
  tennis: { tag: "Le sport principal du club", name: "Tennis", img: "https://images.pexels.com/photos/8224727/pexels-photo-8224727.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-tennis.jpg", alt: "Un jeune garçon joue au tennis sur un court",
    text: "Toute l'année, par groupe d'âge : mini-tennis pour les petits, puis terrain intermédiaire et grand terrain. Technique, déplacements et matchs.", skills: ["Coup droit, revers, service", "Déplacements", "Lecture du jeu"] },
  volley: { tag: "Sport collectif", name: "Volley", img: "https://images.pexels.com/photos/15149190/pexels-photo-15149190.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-volley.jpg", alt: "Des enfants s'étirent en tenant des ballons de volley dans un gymnase",
    text: "Réflexes, placement et entraide autour du filet : personne ne gagne le point tout seul.", skills: ["Réflexes", "Entraide", "Placement"] },
  ovale: { tag: "Sport collectif", name: "Ballon ovale", img: "https://images.pexels.com/photos/31003855/pexels-photo-31003855.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-ovale.jpg", alt: "Des enfants jouent au rugby sur une pelouse",
    text: "Courir, éviter, se faire des passes : des jeux d'équipe dynamiques.", skills: ["Vitesse", "Esquive", "Jeu collectif"] },
  baseball: { tag: "Sport de frappe", name: "Baseball", img: "https://images.pexels.com/photos/12833408/pexels-photo-12833408.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop", fb: "img/galerie-club.jpg", alt: "Un garçon avec un casque de baseball frappe la balle posée sur un tee",
    text: "Lancer, frapper, courir : un sport original pour travailler l'adresse et la réaction.", skills: ["Lancer", "Frappe", "Réaction"] },
};
function setupSports() {
  const btns = document.querySelectorAll(".sport-btn");
  const img = document.getElementById("sportImg");
  if (!btns.length || !img) return;
  const show = (key) => {
    const s = SPORTS[key]; if (!s) return;
    btns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.sport === key)));
    document.getElementById("sportTag").textContent = s.tag;
    document.getElementById("sportName").textContent = s.name;
    document.getElementById("sportText").textContent = s.text;
    const ul = document.getElementById("sportSkills");
    ul.replaceChildren(...s.skills.map((k) => Object.assign(document.createElement("li"), { textContent: k })));
    img.classList.add("swap");
    setTimeout(() => {
      img.onerror = s.fb ? () => { img.onerror = null; img.src = s.fb; } : null;
      img.src = s.img; img.alt = s.alt;
      img.classList.remove("swap");
    }, prefersReduced ? 0 : 200);
  };
  btns.forEach((b) => b.addEventListener("click", () => show(b.dataset.sport)));
  // Flèches gauche / droite entre les onglets
  const list = [...btns];
  list.forEach((b, i) => b.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const n = list[(i + d + list.length) % list.length];
    n.focus(); show(n.dataset.sport);
  }));
  // Précharger les photos
  Object.values(SPORTS).forEach((s) => { const i = new Image(); i.src = s.img; });
}

document.addEventListener("DOMContentLoaded", () => {
  setupReveal();
  const intro = document.querySelector(".intro");
  if (intro) intro.addEventListener("animationend", (e) => { if (e.animationName === "introUp") intro.remove(); });
  setupSports();
  setupCounters();
  setupContactForm();
});
