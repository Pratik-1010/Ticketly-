import mongoose from "mongoose";
import { spawn } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";

export async function connect() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    const exe = "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe";
    const testing = process.env.NODE_ENV === "test";
    const port = testing ? "27149" : "27148";
    const dir = testing ? ".data/tests" : ".data";
    mkdirSync(dir, { recursive: true });
    const db = spawn(
      existsSync(exe) ? exe : "mongod",
      [
        "--dbpath",
        dir,
        "--bind_ip",
        "127.0.0.1",
        "--port",
        port,
        "--logpath",
        dir + "/mongo.log",
        "--logappend",
      ],
      { windowsHide: true, stdio: "ignore" },
    );
    db.unref();
    db.on("error", () =>
      console.error("Install MongoDB or configure MONGO_URI in server/.env"),
    );
    process.on("exit", () => db.kill());
    for (const signal of ["SIGINT", "SIGTERM"])
      process.on(signal, () => process.exit());
    uri = "mongodb://127.0.0.1:" + port + "/ticketly";
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
}
export const User = mongoose.model("User", {
  name: String,
  email: { type: String, unique: true },
  password: String,
  systemAdmin: Boolean,
  version: { type: Number, default: 0 },
});
export const Ticket = mongoose.model(
  "Ticket",
  new mongoose.Schema(
    {
      owner: String,
      demo: Boolean,
      name: String,
      title: String,
      description: String,
      category: String,
      priority: String,
      status: { type: String, default: "Open" },
      source: String,
      note: String,
      code: { type: String, unique: true, sparse: true },
      image: { type: String, select: false },
      attached: Boolean,
      resolvedAt: Date,
      events: [
        {
          admin: Boolean,
          text: String,
          at: { type: Date, default: Date.now },
          read: { type: Boolean, default: false },
        },
      ],
    },
    { timestamps: true },
  ),
);
export const Feedback = mongoose.model("Feedback", {
  ticket: { type: String, unique: true },
  rating: Number,
});

const Counter = mongoose.model("Counter", { _id: String, value: Number });
export async function nextCode() {
  const counter = await Counter.findByIdAndUpdate(
    "ticket",
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return "TKT-" + (1000 + counter.value);
}
export function deadline(ticket) {
  const hours = { High: 24, Medium: 48, Low: 72 };
  return new Date(
    +new Date(ticket.createdAt) + (hours[ticket.priority] || 48) * 3600000,
  );
}
