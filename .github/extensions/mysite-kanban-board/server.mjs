import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createTask,
  deleteTask,
  listTasks,
  moveTask,
  updateTask,
} from "./storage.mjs";

const instances = new Map();
const pagePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "page.html");
const maxBodySize = 16 * 1024;
const taskIdPattern = /^[\w-]{1,80}$/;

function send(response, status, body, contentType = "application/json; charset=utf-8") {
  response.writeHead(status, {
    "content-type": contentType,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(contentType.startsWith("application/json") ? JSON.stringify(body) : body);
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > maxBodySize) {
      const error = new Error("El cuerpo de la solicitud es demasiado grande.");
      error.status = 413;
      throw error;
    }
  }
  try {
    const parsed = JSON.parse(body);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    const error = new Error("El cuerpo debe ser un objeto JSON válido.");
    error.status = 400;
    throw error;
  }
}

function validOrigin(request, port) {
  const host = request.headers.host;
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return false;
  return !request.headers.origin || request.headers.origin === `http://${host}`;
}

function errorStatus(error) {
  if (error.status) return error.status;
  if (error.message?.startsWith("TASK_NOT_FOUND:")) return 404;
  if (error.message?.startsWith("INVALID_")) return 400;
  return 500;
}

async function dispatch(request, response, port) {
  if (!validOrigin(request, port)) {
    send(response, 403, { error: "Origen no permitido." });
    return;
  }
  const url = new URL(request.url, `http://127.0.0.1:${port}`);
  try {
    if (request.method === "GET" && url.pathname === "/") {
      send(response, 200, await readFile(pagePath, "utf8"), "text/html; charset=utf-8");
      return;
    }
    if (request.method === "GET" && url.pathname === "/api/tasks") {
      send(response, 200, await listTasks());
      return;
    }
    if (request.method === "POST" && url.pathname === "/api/tasks") {
      send(response, 201, await createTask(await readBody(request)));
      return;
    }
    const moveMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/status$/);
    if (request.method === "PATCH" && moveMatch) {
      const id = decodeURIComponent(moveMatch[1]);
      if (!taskIdPattern.test(id)) {
        send(response, 400, { error: "El identificador no es válido." });
        return;
      }
      const body = await readBody(request);
      if (Object.keys(body).length !== 1 || !Object.hasOwn(body, "status")) {
        send(response, 400, { error: "Se requiere únicamente el campo status." });
        return;
      }
      send(response, 200, await moveTask(id, body.status));
      return;
    }
    const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (request.method === "PUT" && taskMatch) {
      const id = decodeURIComponent(taskMatch[1]);
      if (!taskIdPattern.test(id)) {
        send(response, 400, { error: "El identificador no es válido." });
        return;
      }
      const body = await readBody(request);
      send(response, 200, await updateTask({ ...body, id }));
      return;
    }
    if (request.method === "DELETE" && taskMatch) {
      const id = decodeURIComponent(taskMatch[1]);
      if (!taskIdPattern.test(id)) {
        send(response, 400, { error: "El identificador no es válido." });
        return;
      }
      send(response, 200, await deleteTask(id));
      return;
    }
    send(response, 404, { error: "Ruta no encontrada." });
  } catch (error) {
    send(response, errorStatus(error), { error: error.message });
  }
}

export async function openBoardServer(instanceId, CanvasError) {
  if (typeof instanceId !== "string" || instanceId.length === 0) {
    throw new CanvasError("INVALID_INSTANCE", "Se requiere un identificador de instancia válido.");
  }
  try {
    if (instances.has(instanceId)) return instances.get(instanceId).url;
    await listTasks();
    const server = createServer((request, response) => {
      void dispatch(request, response, server.address()?.port);
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const url = `http://127.0.0.1:${server.address().port}/`;
    instances.set(instanceId, { server, url });
    return url;
  } catch (error) {
    throw new CanvasError("STORAGE_ERROR", `No se pudo abrir el tablero Kanban: ${error.message}`);
  }
}

export async function closeBoardServer(instanceId) {
  const instance = instances.get(instanceId);
  if (!instance) return;
  instances.delete(instanceId);
  await new Promise((resolve, reject) => {
    instance.server.close((error) => error ? reject(error) : resolve());
  });
}
