// Tema antes de pintar nada, para evitar un parpadeo del tema equivocado. Va en un archivo aparte porque la política de
// contenido (CSP, en index.html) no deja ejecutar código escrito dentro de la página.
(function () {
  var t = null;
  try { t = localStorage.getItem('gastos_tema'); } catch (e) {}
  if (t !== 'claro' && t !== 'oscuro') {
    t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  }
  document.documentElement.dataset.tema = t;
})();
