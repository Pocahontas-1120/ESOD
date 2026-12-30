const menu = $("#menu");
function toggle(on) {
  menu.textContent = on ? "Close" : "Menu";
  menu.setAttribute("aria-expanded", on);
}
menu.onclick = () => toggle(menu.textContent === "Menu");
document.addEventListener("click", (e) => {
  if (e.target !== menu) toggle(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.textContent === "Close") {
    toggle(false);
    menu.focus();
  }
});
function current() {
  let a;
  for (const link of all("#links a")) {
    link.removeAttribute("aria-current");
    if ($(link.hash).getBoundingClientRect().top < 160) a = link;
  }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3)
    a = $("#links a:last-child");
  a?.setAttribute("aria-current", "location");
}
addEventListener("scroll", current, { passive: true });
current();
let copyTimer;
$("#copy").onclick = async () => {
  clearTimeout(copyTimer);
  const code = $("code"),
    feedback = $("#feedback");
  try {
    await navigator.clipboard.writeText(code.textContent);
    feedback.textContent = "Copied";
    copyTimer = setTimeout(() => (feedback.textContent = ""), 1500);
  } catch {
    getSelection().selectAllChildren(code);
    feedback.textContent = "Select and copy the citation.";
  }
};
for (const im of all("figure img:not(#local img)")) {
  const fail = () => {
    im.onerror = null;
    retry(
      im.parentElement.classList.contains("full") ? im.parentElement : im,
      () => {
        im.onerror = fail;
        im.src = im.src;
      },
    );
  };
  im.onerror = fail;
  if (im.complete && !im.naturalWidth) fail();
}
