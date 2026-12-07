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

// お知らせのページ送り
const pager = document.querySelector(".pager");

pager?.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-page]");
  if (!link) return;
  event.preventDefault();
  for (const item of document.querySelectorAll(".news-list li")) {
    item.hidden = item.dataset.page !== link.dataset.page;
  }
  for (const other of pager.querySelectorAll("a")) other.removeAttribute("aria-current");
  link.setAttribute("aria-current", "page");
});

// 行き方のタブ
const tabs = Array.from(document.querySelectorAll(".tabs [role=tab]"));

for (const tab of tabs) {
  tab.addEventListener("click", () => {
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute("aria-selected", String(on));
      const panel = document.getElementById(other.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    }
  });
}

// 空きの確認(見本なので、少し待ってから決まった文を出す)
const spinner = document.querySelector(".spinner");
const vacancy = document.querySelector(".vacancy");

document.querySelector(".vacancy-open")?.addEventListener("click", () => {
  if (!spinner || !vacancy) return;
  vacancy.hidden = true;
  spinner.hidden = false;
  setTimeout(() => {
    spinner.hidden = true;
    vacancy.hidden = false;
  }, 1600);
});

// 住所のコピー
const toast = document.querySelector(".toast");
let toastTimer;

document.querySelector(".copy")?.addEventListener("click", () => {
  const text = document.querySelector("#address-text")?.textContent ?? "";
  navigator.clipboard?.writeText(text).catch(() => {});
  if (!toast) return;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3000);
});

// 人数のつまみ
const people = document.querySelector(".people");
const peopleOut = document.querySelector(".people-out");

people?.addEventListener("input", () => {
  if (peopleOut) peopleOut.textContent = `${people.value}人`;
});

// 営業時間(小さな吹き出し)
const popover = document.querySelector(".popover");
const popoverOpen = document.querySelector(".popover-open");
const popoverBody = document.querySelector(".popover-body");

function setPopover(open) {
  if (!popoverOpen || !popoverBody) return;
  popoverBody.hidden = !open;
  popoverOpen.setAttribute("aria-expanded", String(open));
}

popoverOpen?.addEventListener("click", () => setPopover(popoverBody?.hidden ?? false));

document.addEventListener("click", (event) => {
  if (popoverBody && !popoverBody.hidden && !popover?.contains(event.target)) setPopover(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !popoverBody || popoverBody.hidden) return;
  setPopover(false);
  popoverOpen?.focus();
});

// 持ち物と注意(横から出る板)
const drawer = document.querySelector(".drawer");
const drawerOpen = document.querySelector(".drawer-open");
const drawerClose = document.querySelector(".drawer-close");

function setDrawer(open) {
  if (!drawer || !drawerOpen) return;
  drawer.hidden = !open;
  drawerOpen.setAttribute("aria-expanded", String(open));
  if (open) drawerClose?.focus();
  else drawerOpen.focus();
}

drawerOpen?.addEventListener("click", () => setDrawer(true));
drawerClose?.addEventListener("click", () => setDrawer(false));
drawer?.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setDrawer(false);
});
