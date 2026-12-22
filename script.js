/* ===== MODIFIEZ VOS INFOS ICI. Les champs vides restent masqués. ===== */
const CONFIG = {
  whatsapp: "212680367110",   // format international, chiffres uniquement, e.g. "2126XXXXXXXX"
  email: "",
  instagram: "",  // lien https:// complet
  facebook: "",
  tiktok: "",
  hours: []       // e.g. [["Lundi – Vendredi", "00:00 – 00:00"], ["Samedi – Dimanche", "00:00 – 00:00"]]
};

document.documentElement.classList.add("js");
const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const external = (href, text) => el("a", { href, textContent: text, target: "_blank", rel: "noopener" });

// Secours pour les navigateurs sans <dialog>
$$("dialog").forEach(d => {
  if (typeof d.showModal === "function") return;
  d.classList.add("no-native");
  d.showModal = () => d.setAttribute("open", "");
  d.close = () => d.removeAttribute("open");
  $$('form[method="dialog"]', d).forEach(f => f.addEventListener("submit", e => { e.preventDefault(); d.close(); }));
});

// Liens internes : défilement géré ici pour fonctionner aussi dans les aperçus intégrés
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#"]');
  const target = link && document.getElementById(link.getAttribute("href").slice(1));
  if (!target) return;
  e.preventDefault();
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = target.id === "home" ? 0 : target.getBoundingClientRect().top + scrollY - 76;
  scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
  try { history.replaceState(null, "", `#${target.id}`); } catch (err) {}
});

// Optional contact details
const wa = CONFIG.whatsapp && `https://wa.me/${CONFIG.whatsapp}`;
if (wa) {
  const float = $("[data-float]");
  Object.assign(float, { href: wa, target: "_blank", rel: "noopener" });
  float.setAttribute("aria-label", "Écrivez-nous sur WhatsApp");
  $("img", float).src = "assets/icons/whatsapp.svg";
}
if (CONFIG.email) {
  $("[data-contact]").append(el("li", {}, el("a", { href: `mailto:${CONFIG.email}`, textContent: CONFIG.email })));
}
[["Instagram", CONFIG.instagram], ["Facebook", CONFIG.facebook], ["TikTok", CONFIG.tiktok]]
  .filter(([, url]) => url)
  .forEach(([name, url]) => {
    $("[data-social]").append(el("li", {}, external(url, name)));
    $("[data-contact]").append(el("li", {}, external(url, name)));
  });
if (CONFIG.hours.length) {
  $("[data-hours]").replaceChildren(...CONFIG.hours.map(([day, time]) => el("p", {}, el("strong", { textContent: day }), el("br"), time)));
}
$("[data-year]").textContent = new Date().getFullYear();

// Header and mobile menu
const header = $(".header");
const burger = $(".burger");
const setMenu = open => {
  header.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
};
burger.addEventListener("click", () => setMenu(!header.classList.contains("open")));
$$("a", header).forEach(a => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && header.classList.contains("open")) { setMenu(false); burger.focus(); }
});

// Scroll state and active link
const sections = $$("main > section");
const onScroll = () => {
  header.classList.toggle("solid", scrollY > 30);
  const current = sections.filter(s => s.getBoundingClientRect().top < innerHeight * 0.4).pop();
  $$("nav a", header).forEach(a => {
    if (current && a.hash === `#${current.id}`) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Menu tabs
const tabs = $$('[role="tab"]');
const select = tab => tabs.forEach(t => {
  const on = t === tab;
  t.setAttribute("aria-selected", on);
  t.tabIndex = on ? 0 : -1;
  const panel = document.getElementById(t.getAttribute("aria-controls"));
  panel.hidden = !on;
  if (on) $$(".reveal", panel).forEach(r => r.classList.add("in"));
});
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => select(tab));
  tab.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    select(next);
    next.focus();
  });
});
select(tabs[0]);

// Reveal on scroll
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.05 });
  $$(".reveal").forEach(r => io.observe(r));
} else $$(".reveal").forEach(r => r.classList.add("in"));

// Gallery lightbox
const box = $(".lightbox");
const shots = $$(".shot");
let index = 0;
const show = i => {
  index = (i + shots.length) % shots.length;
  const img = $("img", box);
  img.src = shots[index].dataset.full;
  img.alt = $("img", shots[index]).alt;
};
shots.forEach((s, i) => s.addEventListener("click", () => { show(i); box.showModal(); }));
$("[data-prev]", box).addEventListener("click", () => show(index - 1));
$("[data-next]", box).addEventListener("click", () => show(index + 1));
$("[data-close]", box).addEventListener("click", () => box.close());
box.addEventListener("click", e => { if (e.target === box) box.close(); });
box.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") show(index - 1);
  if (e.key === "ArrowRight") show(index + 1);
});

// Panier et commande
const money = n => `${n} DH`;
const product = $("[data-product]");
const cartBox = $("[data-cart]");
let cart = [];
try { cart = JSON.parse(localStorage.getItem("fk-cart")) || []; } catch (e) {}
let current, qty = 1;

const picks = () => $$("select", $("[data-p-opts]")).map((s, i) => {
  const [label, extra] = current.opts[i].c[s.value];
  return { label, extra };
});
const unit = () => current.price + picks().reduce((t, p) => t + p.extra, 0);
const refresh = () => {
  $("[data-qty]").textContent = qty;
  $("[data-minus]").disabled = qty <= 1;
  $("[data-p-unit]").textContent = money(unit());
  $("[data-p-total]").textContent = money(unit() * qty);
};

$$("[data-item]").forEach(button => button.addEventListener("click", () => {
  current = JSON.parse(button.dataset.item);
  qty = 1;
  $("#p-name").textContent = current.name;
  $("[data-p-cat]").textContent = current.cat;
  $("[data-p-desc]").textContent = current.desc;
  $("[data-p-opts]").replaceChildren(...current.opts.map((o, i) => {
    const select = el("select", { onchange: refresh },
      ...o.c.map(([label, extra], k) => el("option", { value: k, textContent: extra ? `${label} (+${extra} DH)` : label })));
    return el("label", {}, o.l, select);
  }));
  refresh();
  product.showModal();
}));
$("[data-minus]").addEventListener("click", () => { qty = Math.max(1, qty - 1); refresh(); });
$("[data-plus]").addEventListener("click", () => { qty = Math.min(50, qty + 1); refresh(); });

let timer;
const toast = text => {
  const t = $("[data-toast]");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove("show"), 2200);
};

$("[data-add]").addEventListener("click", () => {
  const detail = picks().map(p => p.label).join(", ");
  const same = cart.find(l => l.name === current.name && l.detail === detail);
  if (same) same.qty += qty;
  else cart.push({ name: current.name, detail, price: unit(), qty });
  product.close();
  render();
  toast("Ajouté au panier");
});

const total = () => cart.reduce((t, l) => t + l.price * l.qty, 0);
const RULE = "━".repeat(21);
const orderText = () => [
  "🛒 *NOUVELLE COMMANDE — FRESH KITCHEN AGADIR*",
  RULE,
  "📋 *DÉTAIL DE LA COMMANDE:*",
  "",
  ...cart.map(l => `• ${l.qty}x *${l.name}${l.detail ? ` - ${l.detail}` : ""}* — ${money(l.price * l.qty)}`),
  "",
  RULE,
  `💰 *TOTAL À PAYER: ${money(total())}*`,
  RULE,
  "Merci de confirmer ma commande !"
].join("\n");

function render() {
  try { localStorage.setItem("fk-cart", JSON.stringify(cart)); } catch (e) {}
  const count = cart.reduce((t, l) => t + l.qty, 0);
  $("[data-count]").textContent = count;
  $("[data-n]").textContent = count;
  const bar = $(".cart-bar");
  bar.hidden = !count;
  bar.textContent = `Voir le panier (${count}) · ${money(total())}`;
  document.body.classList.toggle("has-cart", count > 0);
  const change = (line, d) => {
    line.qty += d;
    if (line.qty < 1) cart.splice(cart.indexOf(line), 1);
    render();
  };
  const button = (text, label, onclick, className = "") => el("button", { type: "button", textContent: text, ariaLabel: label, onclick, className });
  $("[data-lines]").replaceChildren(...(cart.length ? cart.map(l => el("li", {},
    el("strong", { textContent: l.name }),
    button("×", `Supprimer ${l.name}`, () => change(l, -l.qty), "remove"),
    el("small", { textContent: l.detail }),
    el("span", { className: "amount", textContent: money(l.price * l.qty) }),
    el("div", { className: "qty" },
      button("−", `Retirer un ${l.name}`, () => change(l, -1)),
      el("output", { textContent: l.qty }),
      button("+", `Ajouter un ${l.name}`, () => change(l, 1)))
  )) : [el("li", { className: "empty", textContent: "Votre panier est vide." })]));
  $("[data-checkout]").hidden = !cart.length;
  $("[data-clear]").hidden = !cart.length;
  $("[data-total]").textContent = money(total());
  if (cart.length) $("[data-send]").href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(orderText())}`;
}

$("[data-clear]").addEventListener("click", () => { cart = []; render(); });
$$("[data-open-cart]").forEach(b => b.addEventListener("click", () => { setMenu(false); render(); cartBox.showModal(); }));
[product, cartBox].forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));
render();

// Catégories : défilement lent vers la gauche, en boucle
const strip = $(".tabs");
if (strip && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const copies = [1, 2, 3].flatMap(() => tabs.map(tab => {
    const copy = tab.cloneNode(true);
    ["id", "role", "aria-controls", "aria-selected"].forEach(a => copy.removeAttribute(a));
    copy.tabIndex = -1;
    copy.setAttribute("aria-hidden", "true");
    copy.addEventListener("click", () => select(tab));
    strip.append(copy);
    return { copy, tab };
  }));
  const sync = () => copies.forEach(({ copy, tab }) => copy.classList.toggle("on", tab.getAttribute("aria-selected") === "true"));
  strip.addEventListener("click", sync);
  strip.addEventListener("keyup", sync);
  sync();
  let pos = 0, last = 0, resumeAt = 0, held = false;
  const wait = () => resumeAt = performance.now() + 2500;
  strip.addEventListener("pointerdown", () => held = true);
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, () => { if (held) { held = false; wait(); } }));
  ["wheel", "touchmove", "focusin"].forEach(t => strip.addEventListener(t, wait, { passive: true }));
  addEventListener("scroll", () => resumeAt = performance.now() + 800, { passive: true });
  const step = now => {
    const dt = Math.min(now - last, 50);
    last = now;
    const loop = copies[0].copy.offsetLeft - tabs[0].offsetLeft;
    const box = strip.getBoundingClientRect();
    if (held || now < resumeAt || strip.matches(":hover") || box.bottom < 0 || box.top > innerHeight) pos = strip.scrollLeft;
    else if (loop > 0) {
      pos = (pos + dt * 0.03) % loop;
      strip.scrollLeft = pos;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
