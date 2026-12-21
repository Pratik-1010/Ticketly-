import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { connect, nextCode, deadline, Ticket, User, Feedback } from "./db.js";
import { suggest, priorities } from "./triage.js";

await connect();
await Promise.all([User.init(), Ticket.init()]);
for (const ticket of await Ticket.find({
  demo: { $ne: true },
  code: { $exists: false },
}).sort({ createdAt: 1 })) {
  const events = ticket.note
    ? [{ text: ticket.note, admin: true, at: ticket.updatedAt, read: true }]
    : [];
  await Ticket.updateOne(
    { _id: ticket.id, code: { $exists: false } },
    { code: await nextCode(), events },
    { timestamps: false },
  );
}
const email = (process.env.ADMIN_EMAIL || "admin@ticketly.local")
  .trim()
  .toLowerCase();
let administrator = await User.findOne({ systemAdmin: true });
if (!administrator) {
  if (await User.exists({ email }))
    throw Error(
      "Admin email already registered. Choose an unused ADMIN_EMAIL.",
    );
  const password =
    process.env.ADMIN_PASSWORD || randomBytes(15).toString("base64url");
  if (password.length < 8 || Buffer.byteLength(password) > 72)
    throw Error("Invalid ADMIN_PASSWORD length");
  administrator = await User.create({
    _id: "000000000000000000000001",
    name: "Administrator",
    email,
    password: await bcrypt.hash(password, 12),
    systemAdmin: true,
  });
  if (!process.env.ADMIN_PASSWORD)
    console.log("Save your admin password now. Shown once:", password);
}
console.log("Admin email:", administrator.email);
const secret = process.env.JWT_SECRET || randomBytes(32);
const app = express();
app.post("/api/tickets", express.json({ limit: "1500kb" }));
app.use(express.json({ limit: "16kb" }));
app.use(express.static("../client/dist"));
const route = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const fail = (res, error, status = 400) => res.status(status).json({ error });
function session(res, { version = 0, ...user }) {
  res.json({
    user,
    token: jwt.sign({ id: user.id, version }, secret, { expiresIn: "8h" }),
  });
}
app.post(
  "/api/:mode(login|register)",
  route(async (req, res) => {
    const email = clean(req.body.email).toLowerCase();
    const name = clean(req.body.name);
    const password = req.body.password;
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 150 ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      return fail(res, "Enter a valid email and a password of 8â€“72 bytes.");
    let user = await User.findOne({ email });
    if (req.params.mode === "register") {
      if (!name || name.length > 60)
        return fail(res, "Please enter your name.");
      if (user) return fail(res, "Email already registered.");
      user = await User.create({
        email,
        name,
        password: await bcrypt.hash(password, 10),
        systemAdmin: false,
      });
    } else if (!user || !(await bcrypt.compare(password, user.password)))
      return fail(res, "Incorrect email or password.", 401);
    session(res, {
      id: user.id,
      name: user.name,
      email: user.email,
      version: user.version,
      admin: user.id === administrator.id,
    });
  }),
);
app.use(
  "/api",
  route(async (req, res, next) => {
    let id, version;
    try {
      ({ id, version } = jwt.verify(
        req.headers.authorization?.split(" ")[1],
        secret,
      ));
    } catch {
      return fail(res, "Please sign in again.", 401);
    }
    if (!/^[a-f0-9]{24}$/.test(id))
      return fail(res, "Please sign in again.", 401);
    const account = await User.findById(id).select("name email version");
    if (!account || version !== account.version)
      return fail(res, "Please sign in again.", 401);
    req.user = {
      id,
      name: account.name,
      email: account.email,
      admin: id === administrator.id,
    };
    req.scope = req.user.admin ? { demo: { $ne: true } } : { owner: id };
    next();
  }),
);
app.patch(
  "/api/me",
  route(async (req, res) => {
    const name = clean(req.body.name);
    if (!name || name.length > 60) return fail(res, "Enter your name.");
    const account = await User.findById(req.user.id);
    if (req.body.password) {
      const { password, current } = req.body;
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
      )
        return fail(res, "Use 8 characters or more, up to 72 bytes.");
      if (
        typeof current !== "string" ||
        !(await bcrypt.compare(current, account.password))
      )
        return fail(res, "Current password is incorrect.");
      account.password = await bcrypt.hash(password, 12);
      account.version++;
    }
    account.name = name;
    await account.save();
    session(res, { ...req.user, name, version: account.version });
  }),
);
app.get("/api/me", (req, res) => res.json(req.user));
app.get(
  "/api/tickets",
  route(async (req, res) => {
    const tickets = await Ticket.find(req.scope).sort({ createdAt: -1 }).lean();
    const ratings = await Feedback.find({
      ticket: { $in: tickets.map((t) => String(t._id)) },
    });
    const byTicket = new Map(ratings.map((r) => [r.ticket, r.rating]));
    res.json(
      tickets.map((t) => ({
        ...t,
        dueAt: deadline(t),
        rating: byTicket.get(String(t._id)),
      })),
    );
  }),
);
app.post(
  "/api/tickets",
  route(async (req, res) => {
    if (req.user.admin) return fail(res, "Only users can submit tickets.", 403);
    const title = clean(req.body.title),
      description = clean(req.body.description);
    if (
      title.length < 3 ||
      title.length > 100 ||
      description.length < 8 ||
      description.length > 1500
    )
      return fail(res, "Provide a title and at least 8 characters of detail.");
    const image = req.body.image;
    if (
      image &&
      (typeof image !== "string" ||
        image.length > 1398130 ||
        !/^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+=*$/.test(
          image,
        ))
    )
      return fail(res, "Use a PNG or JPEG up to 1 MB.");
    const info = suggest(title + "\n" + description);
    const ticket = await Ticket.create({
      code: await nextCode(),
      image,
      attached: !!image,
      events: [{ admin: false, text: "Ticket submitted" }],
      title,
      description,
      ...info,
      owner: req.user.id,
      name: req.user.name,
      demo: false,
    });
    res
      .status(201)
      .json({
        ...ticket.toObject(),
        image: undefined,
        dueAt: deadline(ticket),
      });
  }),
);
app.get(
  "/api/tickets/:id/image",
  route(async (req, res) => {
    const t = await Ticket.findOne({ ...req.scope, _id: req.params.id }).select(
      "+image",
    );
    if (!t?.image) return fail(res, "No attachment available.", 404);
    res.json({ image: t.image });
  }),
);
app.post(
  "/api/tickets/:id/messages",
  route(async (req, res) => {
    const text = clean(req.body.text);
    if (!text || text.length > 1000)
      return fail(res, "Write a message of up to 1,000 characters.");
    const result = await Ticket.updateOne(
      { ...req.scope, _id: req.params.id },
      { $push: { events: { admin: req.user.admin, text } } },
    );
    if (!result.matchedCount) return fail(res, "Ticket unavailable.", 404);
    res.json({ ok: true });
  }),
);
app.post(
  "/api/tickets/:id/read",
  route(async (req, res) => {
    const result = await Ticket.updateOne(
      { ...req.scope, _id: req.params.id },
      { $set: { "events.$[event].read": true } },
      { arrayFilters: [{ "event.admin": !req.user.admin }], timestamps: false },
    );
    if (!result.matchedCount) return fail(res, "Ticket unavailable.", 404);
    res.json({ ok: true });
  }),
);
app.patch(
  "/api/tickets/:id",
  route(async (req, res) => {
    if (!req.user.admin) return fail(res, "Admin required.", 403);
    const { status, priority } = req.body;
    if (
      !priorities.includes(priority) ||
      !["Open", "In progress", "Resolved"].includes(status)
    )
      return fail(res, "Invalid priority or status.");
    const ticket = await Ticket.findOne({ ...req.scope, _id: req.params.id });
    if (!ticket) return fail(res, "Ticket unavailable.", 404);
    if (status !== ticket.status) {
      ticket.events.push({
        admin: true,
        text: ticket.status + " -> " + status,
      });
      ticket.status = status;
      ticket.resolvedAt = status === "Resolved" ? new Date() : null;
    }
    if (priority !== ticket.priority) {
      ticket.events.push({
        admin: true,
        text: "Priority changed to " + priority,
      });
      ticket.priority = priority;
    }
    const note = clean(req.body.note);
    if (note) ticket.events.push({ admin: true, text: note.slice(0, 500) });
    await ticket.save();
    res.json(ticket);
  }),
);
app.post(
  "/api/tickets/:id/feedback",
  route(async (req, res) => {
    const { rating } = req.body;
    if (![1, 2, 3, 4, 5].includes(rating))
      return fail(res, "Choose 1 to 5 stars.");
    const ticket = await Ticket.findOne({
      _id: req.params.id,
      owner: req.user.id,
      status: "Resolved",
    });
    if (!ticket) return fail(res, "Resolved ticket required.", 404);
    res.json(
      await Feedback.findOneAndUpdate(
        { ticket: ticket.id },
        { rating },
        { upsert: true, returnDocument: "after" },
      ),
    );
  }),
);
app.use((err, req, res, next) =>
  fail(
    res,
    err.name === "CastError"
      ? "Invalid ticket."
      : "Request failed. Please check your input.",
    err.name === "CastError" || err.status === 400 ? 400 : 500,
  ),
);
export const server = app.listen(
  Number(process.env.PORT ?? 4173),
  "127.0.0.1",
  () =>
    console.log("Ticketly ready on http://127.0.0.1:" + server.address().port),
);
