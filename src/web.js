const http = require('node:http');

const PING_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Render exige un port ouvert et endort les services gratuits sans trafic.
 * Sans la variable PORT (en local par exemple), rien n'est lancé.
 */
function startWeb({ PORT, RENDER_EXTERNAL_URL } = process.env) {
  if (!PORT) return null;
  const server = http.createServer((request, response) => response.end('Bot en ligne'));
  server.listen(Number(PORT), '0.0.0.0', () => console.log(`Serveur web sur le port ${PORT}`));

  if (RENDER_EXTERNAL_URL) {
    setInterval(() => {
      fetch(RENDER_EXTERNAL_URL)
        .then((response) => response.text())
        .catch((error) => console.warn(`Anti-veille : ${error.message}`));
    }, PING_INTERVAL_MS).unref();
    console.log('Anti-veille actif.');
  }
  return server;
}

module.exports = { startWeb };
