// Early theme initialization (runs before paint to prevent FOUC without inline script)
(function () {
  try {
    var savedScheme = localStorage.getItem("color-scheme");
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = savedScheme || "light dark";
    if (savedScheme === "dark" || savedScheme === "light") {
      document.documentElement.setAttribute("data-theme", savedScheme);
    }
  } catch (e) {}
})();
