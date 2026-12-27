// Fase 27: el banco vuelve a banco.html?state=…&code=… (o ?error=…). Se enseña «estado.código» para copiarlo en la propiedad
// BANCO_CODIGO de Apps Script, que comprueba el estado. Por sí solo no sirve de nada: hace falta la clave privada, que está allí.
(function () {
  const $ = (id) => document.getElementById(id);
  const datos = new URLSearchParams(location.search);
  const codigo = datos.get('code');
  const estado = datos.get('state');
  if (location.search) history.replaceState(null, '', location.pathname);   // fuera de la barra de direcciones y del historial

  if (datos.get('error')) {
    $('mensaje').textContent = 'El banco no ha dado permiso (' + datos.get('error').slice(0, 60) + '). Ejecuta otra vez conectarBanco().';
    return;
  }
  if (!codigo || !estado) return;

  $('mensaje').textContent = 'Permiso dado. Copia este código en la propiedad BANCO_CODIGO de Apps Script y ejecuta ' +
    'terminarConexionBanco(). Solo sirve una vez.';
  $('codigo').value = estado + '.' + codigo;
  $('con-codigo').classList.remove('oculto');
  $('copiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('codigo').value);
      $('estado').textContent = 'Copiado';
    } catch (err) {
      $('codigo').select();
      $('estado').textContent = 'No se ha podido copiar solo: ya está seleccionado, cópialo a mano.';
    }
  });
})();
