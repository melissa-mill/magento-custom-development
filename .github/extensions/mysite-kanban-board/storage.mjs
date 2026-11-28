import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const FORMAT = "mysite-kanban-board";
const VERSION = 1;
const STATUSES = new Set(["backlog", "in-progress", "done"]);
const workspace = path.resolve(process.cwd());
const workspaceKey = createHash("sha256").update(workspace).digest("hex");
const copilotHome = process.env.COPILOT_HOME || path.join(os.homedir(), ".copilot");
const dataDirectory = path.join(copilotHome, "extension-data", "mysite-kanban-board");
const storePath = path.join(dataDirectory, `${workspaceKey}.json`);
const lockPath = `${storePath}.lock`;

function fail(code, message) {
  throw new Error(`${code}: ${message}`);
}

function validTask(task) {
  return task !== null && typeof task === "object" && !Array.isArray(task)
    && Object.keys(task).every((key) => ["id", "title", "description", "status", "createdAt", "updatedAt"].includes(key))
    && typeof task.id === "string" && task.id.length > 0 && task.id.length <= 80
    && typeof task.title === "string" && task.title.trim().length > 0 && task.title.length <= 120
    && typeof task.description === "string" && task.description.length <= 1000
    && STATUSES.has(task.status)
    && typeof task.createdAt === "string" && !Number.isNaN(Date.parse(task.createdAt))
    && typeof task.updatedAt === "string" && !Number.isNaN(Date.parse(task.updatedAt));
}

function validateStore(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)
      || data.format !== FORMAT || data.version !== VERSION || data.workspaceKey !== workspaceKey
      || !Array.isArray(data.tasks) || !data.tasks.every(validTask)
      || new Set(data.tasks.map((task) => task.id)).size !== data.tasks.length) {
    fail("INVALID_STORE", "El archivo del tablero está dañado o tiene un formato no reconocido; no se modificó.");
  }
  return data;
}

async function acquireLock() {
  await mkdir(dataDirectory, { recursive: true });
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    let handle;
    try {
      handle = await open(lockPath, "wx", 0o600);
      await handle.writeFile(`${process.pid}\n${Date.now()}\n`);
      return async () => {
        await handle.close();
        await unlink(lockPath);
      };
    } catch (error) {
      if (handle) {
        try {
          await handle.close();
          await unlink(lockPath);
        } catch (cleanupError) {
          throw new Error(`STORAGE_ERROR: No se pudo liberar el bloqueo del tablero: ${cleanupError.message}`, { cause: error });
        }
        throw new Error(`STORAGE_ERROR: No se pudo adquirir el bloqueo del tablero: ${error.message}`, { cause: error });
      }
      if (error.code !== "EEXIST") throw error;
      try {
        const lockStats = await stat(lockPath);
        if (Date.now() - lockStats.mtimeMs > 30_000) {
          await unlink(lockPath);
          continue;
        }
      } catch (statError) {
        if (statError.code === "ENOENT") continue;
        throw statError;
      }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }
  fail("STORAGE_ERROR", "El tablero está ocupado por otro proceso; inténtalo de nuevo.");
}

async function readStore() {
  try {
    const content = await readFile(storePath, "utf8");
    let data;
    try {
      data = JSON.parse(content);
    } catch {
      fail("INVALID_STORE", "El archivo del tablero contiene JSON inválido y no se modificó.");
    }
    return validateStore(data);
  } catch (error) {
    if (error.code !== "ENOENT") {
      if (error.message?.startsWith("INVALID_STORE:")) throw error;
      throw new Error(`STORAGE_ERROR: No se pudo leer el tablero: ${error.message}`, { cause: error });
    }
    return { format: FORMAT, version: VERSION, workspaceKey, tasks: [] };
  }
}

async function writeStore(data) {
  const temporaryPath = `${storePath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, { encoding: "utf8", flag: "wx", mode: 0o600 });
    await rename(temporaryPath, storePath);
  } catch (error) {
    try {
      await unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") {
        throw new Error(`STORAGE_ERROR: No se pudo limpiar el archivo temporal: ${cleanupError.message}`, { cause: error });
      }
    }
    throw new Error(`STORAGE_ERROR: No se pudo guardar el tablero: ${error.message}`, { cause: error });
  }
}

async function updateStore(operation) {
  const release = await acquireLock();
  try {
    const data = await readStore();
    const result = operation(data);
    await writeStore(data);
    return result;
  } catch (error) {
    if (error.message?.startsWith("INVALID_") || error.message?.startsWith("TASK_NOT_FOUND")) throw error;
    if (error.message?.startsWith("STORAGE_ERROR:")) throw error;
    throw new Error(`STORAGE_ERROR: No se pudo actualizar el tablero: ${error.message}`, { cause: error });
  } finally {
    await release();
  }
}

function validateTaskInput(input, requireId = false) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    fail("INVALID_TASK", "Los datos de la tarea deben ser un objeto.");
  }
  const allowed = requireId ? ["id", "title", "description"] : ["title", "description"];
  if (Object.keys(input).some((key) => !allowed.includes(key))) {
    fail("INVALID_TASK", "La tarea contiene campos no reconocidos.");
  }
  if (requireId && (typeof input.id !== "string" || input.id.length === 0 || input.id.length > 80)) {
    fail("INVALID_TASK", "El identificador de tarea no es válido.");
  }
  if (typeof input.title !== "string" || input.title.trim().length === 0 || input.title.length > 120
      || (input.description !== undefined && (typeof input.description !== "string" || input.description.length > 1000))) {
    fail("INVALID_TASK", "El título o la descripción no cumplen los límites permitidos.");
  }
}

export async function listTasks() {
  const data = await readStore();
  return data.tasks.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function createTask(input) {
  validateTaskInput(input);
  return updateStore((data) => {
    const now = new Date().toISOString();
    const task = {
      id: randomUUID(),
      title: input.title.trim(),
      description: input.description?.trim() ?? "",
      status: "backlog",
      createdAt: now,
      updatedAt: now,
    };
    data.tasks.push(task);
    return task;
  });
}

export async function updateTask(input) {
  validateTaskInput(input, true);
  return updateStore((data) => {
    const task = data.tasks.find((item) => item.id === input.id);
    if (!task) fail("TASK_NOT_FOUND", `No existe la tarea ${input.id}.`);
    task.title = input.title.trim();
    task.description = input.description.trim();
    task.updatedAt = new Date().toISOString();
    return task;
  });
}

export async function moveTask(id, status) {
  if (typeof id !== "string" || id.length === 0 || id.length > 80 || !STATUSES.has(status)) {
    fail("INVALID_STATUS", "Se requiere un identificador y un estado válido.");
  }
  return updateStore((data) => {
    const task = data.tasks.find((item) => item.id === id);
    if (!task) fail("TASK_NOT_FOUND", `No existe la tarea ${id}.`);
    task.status = status;
    task.updatedAt = new Date().toISOString();
    return task;
  });
}

export async function deleteTask(id) {
  if (typeof id !== "string" || id.length === 0 || id.length > 80) {
    fail("INVALID_TASK", "El identificador de tarea no es válido.");
  }
  return updateStore((data) => {
    const index = data.tasks.findIndex((item) => item.id === id);
    if (index === -1) fail("TASK_NOT_FOUND", `No existe la tarea ${id}.`);
    return data.tasks.splice(index, 1)[0];
  });
}
