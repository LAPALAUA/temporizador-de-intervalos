#!/usr/bin/env node
/* Servidor HTTP local en Node puro con sincronización en tiempo real para Modo TV por Wi-Fi */
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PUERTO_INICIAL = Number(process.env.PORT || 8080);

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const clientesSse = new Set();
let ultimoEstadoJson = null;
let puertoActivo = PUERTO_INICIAL;

function resolverRuta(urlPeticion) {
  let rutaLimpia = '/';
  try {
    const parsed = new URL(urlPeticion, 'http://localhost');
    rutaLimpia = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  if (rutaLimpia === '/') rutaLimpia = '/index.html';
  const absoluta = resolve(RAIZ, '.' + rutaLimpia);
  if (!absoluta.startsWith(RAIZ)) return null;
  return absoluta;
}

function obtenerIpsLocales() {
  const resultado = [];
  const interfaces = networkInterfaces();
  for (const nombre of Object.keys(interfaces)) {
    for (const info of interfaces[nombre] || []) {
      if (info.family === 'IPv4' && !info.internal) {
        resultado.push({ nombre, direccion: info.address });
      }
    }
  }
  return resultado;
}

function emitirATodos(jsonStr) {
  const carga = `data: ${jsonStr}\n\n`;
  for (const res of clientesSse) {
    try {
      res.write(carga);
    } catch {
      clientesSse.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of clientesSse) {
    try {
      res.write(': ping\n\n');
    } catch {
      clientesSse.delete(res);
    }
  }
}, 25000).unref();

function manejarApi(req, res, pathname) {
  if (pathname === '/api/info' && req.method === 'GET') {
    const ips = obtenerIpsLocales();
    const urls = ips.map((ip) => `http://${ip.direccion}:${puertoActivo}/?modo=tv`);
    if (urls.length === 0) {
      urls.push(`http://localhost:${puertoActivo}/?modo=tv`);
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ port: puertoActivo, urls, tvClients: clientesSse.size }));
    return true;
  }

  if (pathname === '/api/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
    });
    res.write(': conectado\n\n');
    if (ultimoEstadoJson) {
      res.write(`data: ${ultimoEstadoJson}\n\n`);
    }
    clientesSse.add(res);
    req.on('close', () => {
      clientesSse.delete(res);
    });
    return true;
  }

  if (pathname === '/api/sync' && req.method === 'POST') {
    let cuerpo = '';
    let excedido = false;
    req.on('data', (trozo) => {
      if (excedido) return;
      cuerpo += trozo.toString('utf8');
      if (cuerpo.length > 65536) {
        excedido = true;
      }
    });
    req.on('end', () => {
      if (excedido) {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Carga demasiado grande' }));
        return;
      }
      try {
        const datos = JSON.parse(cuerpo);
        if (!datos || !Array.isArray(datos.timers)) {
          throw new Error('Formato inválido');
        }
        ultimoEstadoJson = JSON.stringify({
          timers: datos.timers,
          serverTime: Date.now(),
        });
        emitirATodos(ultimoEstadoJson);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, tvClients: clientesSse.size }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'JSON no válido' }));
      }
    });
    return true;
  }

  return false;
}

function crearServidor() {
  return createServer((req, res) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Solicitud no válida');
      return;
    }

    if (pathname.startsWith('/api/')) {
      if (manejarApi(req, res, pathname)) return;
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Ruta no encontrada' }));
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Método no permitido');
      return;
    }

    const rutaArchivo = resolverRuta(req.url || '/');
    if (!rutaArchivo) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Acceso denegado');
      return;
    }

    let objetivo = rutaArchivo;
    try {
      const estado = statSync(objetivo);
      if (estado.isDirectory()) {
        objetivo = join(objetivo, 'index.html');
      }
      const contenido = readFileSync(objetivo);
      const tipo = TIPOS_MIME[extname(objetivo).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': tipo,
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(contenido);
      }
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Archivo no encontrado');
    }
  });
}

function intentarEscuchar(puerto) {
  const servidor = crearServidor();
  servidor.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && puerto < PUERTO_INICIAL + 10) {
      intentarEscuchar(puerto + 1);
      return;
    }
    console.error('No se pudo iniciar el servidor local:', err.message);
    process.exit(1);
  });

  servidor.listen(puerto, '0.0.0.0', () => {
    puertoActivo = puerto;
    console.log('');
    console.log('MultiCrono activo:');
    console.log(`  En este ordenador: http://localhost:${puerto}`);
    const ips = obtenerIpsLocales();
    if (ips.length > 0) {
      console.log('  En tu móvil (conectado al mismo Wi-Fi):');
      for (const ip of ips) {
        console.log(`    http://${ip.direccion}:${puerto} (${ip.nombre})`);
      }
      console.log('  En tu Smart TV (modo espejo en tiempo real):');
      for (const ip of ips) {
        console.log(`    http://${ip.direccion}:${puerto}/?modo=tv`);
      }
    }
    console.log('');
    console.log('Pulsa Ctrl + C para detener el servidor.');
  });
}

intentarEscuchar(PUERTO_INICIAL);
