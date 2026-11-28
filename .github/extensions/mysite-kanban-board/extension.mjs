import { CanvasError, createCanvas, joinSession } from "@github/copilot-sdk/extension";
import {
  createTask,
  deleteTask,
  listTasks,
  moveTask,
  updateTask,
} from "./storage.mjs";
import { closeBoardServer, openBoardServer } from "./server.mjs";

const idSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", minLength: 1, maxLength: 80 } },
};

const createTaskSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title"],
  properties: {
    title: { type: "string", minLength: 1, maxLength: 120 },
    description: { type: "string", maxLength: 1000 },
  },
};

const updateTaskSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id", "title", "description"],
  properties: {
    id: { type: "string", minLength: 1, maxLength: 80 },
    title: { type: "string", minLength: 1, maxLength: 120 },
    description: { type: "string", maxLength: 1000 },
  },
};

const moveTaskSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id", "status"],
  properties: {
    id: { type: "string", minLength: 1, maxLength: 80 },
    status: { type: "string", enum: ["backlog", "in-progress", "done"] },
  },
};

async function runAction(action) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof CanvasError) throw error;
    const code = typeof error?.message === "string" ? error.message.split(":", 1)[0] : "STORAGE_ERROR";
    const knownCodes = new Set(["INVALID_TASK", "INVALID_STATUS", "TASK_NOT_FOUND", "INVALID_STORE", "STORAGE_ERROR"]);
    throw new CanvasError(knownCodes.has(code) ? code : "STORAGE_ERROR", error.message);
  }
}

const canvas = createCanvas({
  id: "mysite-kanban-board",
  displayName: "Tablero Kanban",
  description: "Planifica tareas en un tablero Kanban con columnas de backlog, en progreso y completadas.",
  actions: [
    {
      name: "list-tasks",
      description: "Lista las tareas y su estado actual en el tablero.",
      handler: async () => runAction(() => listTasks()),
    },
    {
      name: "create-task",
      description: "Agrega una tarea nueva al backlog del tablero.",
      inputSchema: createTaskSchema,
      handler: async ({ input }) => runAction(() => createTask(input)),
    },
    {
      name: "update-task",
      description: "Actualiza el título y la descripción de una tarea.",
      inputSchema: updateTaskSchema,
      handler: async ({ input }) => runAction(() => updateTask(input)),
    },
    {
      name: "move-task",
      description: "Mueve una tarea a backlog, en progreso o completada.",
      inputSchema: moveTaskSchema,
      handler: async ({ input }) => runAction(() => moveTask(input.id, input.status)),
    },
    {
      name: "delete-task",
      description: "Elimina una tarea del tablero.",
      inputSchema: idSchema,
      handler: async ({ input }) => runAction(() => deleteTask(input.id)),
    },
  ],
  open: async ({ instanceId }) => ({
    url: await openBoardServer(instanceId, CanvasError),
    title: "Tablero Kanban",
  }),
  onClose: async ({ instanceId }) => closeBoardServer(instanceId),
});

await joinSession({ canvases: [canvas] });

export default canvas;
