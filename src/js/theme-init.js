// Early theme initialization (defaults to Light Mode unless user explicitly chose Dark Mode)
(function () {
  try {
    var savedScheme = localStorage.getItem("color-scheme");
    var resolved = savedScheme === "dark" ? "dark" : "light";
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = resolved;
    document.documentElement.setAttribute("data-theme", resolved);
  } catch (e) {}
})();
