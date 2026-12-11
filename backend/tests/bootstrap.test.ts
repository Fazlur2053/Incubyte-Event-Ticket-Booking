import { EventEmitter } from "node:events";
import { createApp } from "../src/app";
import { startBackend } from "../src/bootstrap";
import { connectDatabase } from "../src/config/database";

jest.mock("../src/app");
jest.mock("../src/config/database", () => ({
  ...jest.requireActual("../src/config/database"),
  connectDatabase: jest.fn(),
}));

const env = {
  PORT: "3001",
  JWT_SECRET: "test-signing-key-for-bootstrap-tests",
  MONGODB_URI: "mongodb+srv://dev.example.invalid",
  MONGODB_DB_NAME: "event_ticket_dev",
};
const connect = jest.mocked(connectDatabase);
const app = jest.mocked(createApp);

function setup() {
  const close = jest.fn().mockResolvedValue(undefined);
  const listener = new EventEmitter();
  const listen = jest.fn().mockReturnValue(listener);
  connect.mockResolvedValue({ close } as never);
  app.mockReturnValue({ listen } as never);
  return { close, listen, listener };
}

it("validates the environment before starting the database connection", async () => {
  await expect(startBackend({ ...env, JWT_SECRET: "" })).rejects.toThrow(
    "JWT_SECRET",
  );
  expect(connect).not.toHaveBeenCalled();
});

it("connects before opening the HTTP listener and waits until it is ready", async () => {
  const { listener, listen } = setup();
  listen.mockImplementation(() => {
    expect(connect).toHaveBeenCalledWith({
      uri: env.MONGODB_URI,
      dbName: env.MONGODB_DB_NAME,
    });
    queueMicrotask(() => listener.emit("listening"));
    return listener;
  });

  expect(await startBackend(env)).toMatchObject({
    server: listener,
    port: 3001,
  });
  expect(listen).toHaveBeenCalledWith(3001, "127.0.0.1");
});

it("does not open HTTP when the database connection fails", async () => {
  connect.mockRejectedValueOnce(new Error("database unavailable"));
  await expect(startBackend(env)).rejects.toThrow("database unavailable");
  expect(app).not.toHaveBeenCalled();
});

it("closes the database connection when the HTTP listener fails", async () => {
  const { close, listen, listener } = setup();
  listen.mockImplementation(() => {
    queueMicrotask(() => listener.emit("error", new Error("listener failed")));
    return listener;
  });

  await expect(startBackend(env)).rejects.toThrow("listener failed");
  expect(close).toHaveBeenCalledTimes(1);
});
