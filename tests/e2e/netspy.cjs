// Preload (`node --require`): registra em OBS_NET_LOG todo destino de conexão TCP aberto pelo servidor.
const fs = require("node:fs");
const net = require("node:net");
const append = fs.appendFileSync.bind(fs);
const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  let a = args[0];
  if (Array.isArray(a)) a = a[0];
  const host = typeof a === "object" && a !== null ? (a.path ? "unix" : (a.host ?? "localhost")) : typeof args[1] === "string" ? args[1] : "localhost";
  if (process.env.OBS_NET_LOG) append(process.env.OBS_NET_LOG, String(host) + "\n");
  return original.apply(this, args);
};
// controle: prova que o gancho está ativo neste processo
new net.Socket().on("error", () => {}).connect(1, "127.0.0.1").unref();
