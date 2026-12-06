// 架空の観光サイト(ビフォー)のスクリプト。よくある素朴な作りにしてある。

const nav = document.querySelector(".site-nav");
const toggle = document.querySelector(".nav-toggle");

toggle?.addEventListener("click", () => {
  const open = nav?.classList.toggle("open") ?? false;
  toggle.setAttribute("aria-expanded", String(open));
});

const slides = document.querySelector(".carousel .slides");

function slideBy(direction) {
  const first = slides?.querySelector(".slide");
  if (!slides || !first) return;
  slides.scrollBy({ left: direction * (first.offsetWidth + 12), behavior: "smooth" });
}

document.querySelector(".carousel .prev")?.addEventListener("click", () => slideBy(-1));
document.querySelector(".carousel .next")?.addEventListener("click", () => slideBy(1));

const notice = document.querySelector("dialog.notice");

document.querySelector(".notice-open")?.addEventListener("click", () => {
  notice?.showModal();
});

const form = document.querySelector(".contact");

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = form.querySelector(".form-result");
  if (result) result.hidden = false;
});
