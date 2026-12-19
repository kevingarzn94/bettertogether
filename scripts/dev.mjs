// npm start → servidor local con recarga en vivo.
// npm start -- --red → lo abre a la red local para probar en el celular (cerrarlo al terminar).
import { createServer } from 'vite';
import { networkInterfaces } from 'node:os';

const red = process.argv.includes('--red') || process.env.HOST === '0.0.0.0';
const server = await createServer({ server: { host: red ? '0.0.0.0' : '127.0.0.1', port: 8777, strictPort: false } });
await server.listen();
const port = server.config.server.port;
console.log(`\n  Better Together · local → http://127.0.0.1:${port}/bettertogether/`);
if (red) {
  const ips = Object.values(networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  for (const ip of ips) console.log(`  En el celular (misma wifi) → http://${ip}:${port}/bettertogether/`);
  console.log('  Aviso: queda visible para tu red local mientras corre. Ciérralo con Ctrl+C.');
}
console.log('');
