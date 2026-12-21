import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { once } from "node:events";
process.chdir("server");
process.env.NODE_ENV = "test";
process.env.PORT = "0";
process.env.ADMIN_EMAIL = "admin@example.test";
process.env.ADMIN_PASSWORD = "test-password";
delete process.env.MONGO_URI;
const { server } = await import("./index.js");
if (!server.listening) await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
async function call(
  path,
  token,
  body,
  status = 200,
  method = body ? "POST" : "GET",
) {
  const r = await fetch(base + "/api/" + path, {
    method,
    body: JSON.stringify(body),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
  });
  assert.equal(r.status, status, path);
  return r.json();
}
test("Ticket lifecycle and permissions", async (t) => {
  t.after(async () => {
    server.close();
    await mongoose.disconnect();
  });
  assert.equal((await fetch(base)).status, 200);
  await call("tickets", null, undefined, 401);
  await call("demo", null, { admin: true }, 401);
  const credentials = {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  };
  await call("register", null, { ...credentials, name: "Duplicate" }, 400);
  await call(
    "login",
    null,
    { ...credentials, password: "wrong-password" },
    401,
  );
  const admin = (await call("login", null, credentials)).token;
  assert.equal((await call("me", admin)).admin, true);
  await call("tickets", admin, {}, 403);
  const signup = await call("register", null, {
    name: "Student",
    email: Date.now() + "-student@example.com",
    password: "test-password",
    admin: true,
    systemAdmin: true,
  });
  assert.equal(signup.user.admin, false);
  const user = signup.token;
  assert.equal((await call("me", user)).admin, false);
  await call("tickets", user, {}, 400);
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  await call(
    "tickets",
    user,
    {
      title: "Bad file",
      description: "Testing image",
      image: "data:text/html,bad",
    },
    400,
  );
  const item = await call(
    "tickets",
    user,
    { image, title: "Wi-Fi outage", description: "Exam tomorrow" },
    201,
  );
  assert.equal(item.category, "Network");
  assert.equal(item.priority, "High");
  const path = "tickets/" + item._id;
  assert.match(item.code, /^TKT-[0-9]+$/);
  assert.equal(Date.parse(item.dueAt) - Date.parse(item.createdAt), 86400000);
  assert.equal((await call(path + "/image", admin)).image, image);
  assert.equal((await call(path + "/image", user)).image, image);
  await call(path + "/read", admin, {});
  await call(path + "/messages", user, { text: "Please help" });
  await call(path + "/messages", admin, { text: "Checking" });
  await call(path + "/messages", admin, { text: " " }, 400);
  const update = { status: "Resolved", priority: "Low", note: "Fixed" };
  await call(path, user, update, 403, "PATCH");
  await call(path + "/feedback", user, { rating: 5 }, 404);
  await call(path, admin, update, 200, "PATCH");
  await call(path + "/feedback", user, { rating: 5 });
  assert.equal(
    (await call("tickets", user)).find((x) => x._id === item._id).rating,
    5,
  );
  const result = (await call("tickets", user))[0];
  assert.ok(result.resolvedAt);
  assert.equal(result.image, undefined);
  assert.equal(
    Date.parse(result.dueAt) - Date.parse(result.createdAt),
    72 * 3600000,
  );
  assert.equal(result.events[0].read, true);
  assert.ok(result.events.some((e) => e.text === "Checking" && !e.read));
  await call(path + "/read", user, {});
  assert.ok(
    (await call("tickets", user))[0].events
      .filter((e) => e.admin)
      .every((e) => e.read),
  );
  const data = {
    name: "Tester",
    email: Date.now() + "@example.com",
    password: "test-password",
    admin: true,
  };
  assert.equal((await call("register", null, data)).user.admin, false);
  const account = await call("login", null, data);
  assert.deepEqual(await call("tickets", account.token), []);
  const privateItem = await call(
    "tickets",
    account.token,
    { title: "Login issue", description: "Password rejected" },
    201,
  );
  await call(path + "/feedback", account.token, { rating: 1 }, 404);
  await call("tickets/" + privateItem._id, admin, update, 200, "PATCH");
  assert.notEqual(item.code, privateItem.code);
  await call(path + "/messages", account.token, { text: "Other person" }, 404);
  await call(path + "/read", account.token, {}, 404);
  await call(path + "/image", account.token, undefined, 404);
  await call(
    "me",
    account.token,
    { name: "New", password: "password2", current: "incorrect" },
    400,
    "PATCH",
  );
  const changed = await call(
    "me",
    account.token,
    { name: "New", password: "password2", current: data.password, admin: true },
    200,
    "PATCH",
  );
  assert.equal(changed.user.admin, false);
  assert.equal((await call("me", changed.token)).name, "New");
  await call("me", account.token, undefined, 401);
  await call("login", null, data, 401);
  await call("login", null, { ...data, password: "password2" });
  const queue = await call("tickets", admin);
  assert.ok(queue.some((t) => t._id === item._id));
  assert.ok(queue.some((t) => t._id === privateItem._id));
  assert.ok(queue.every((t) => !t.demo));
  assert.equal((await call("tickets", user)).length, 1);
});
