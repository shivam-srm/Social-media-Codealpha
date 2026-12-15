process.env.DB_PATH = ":memory:";
const test = require("node:test"),
  assert = require("node:assert/strict");
test("two independent accounts and post lifecycle", async (t) => {
  const server = require("./server").listen(0);
  t.after(() => server.close());
  function client() {
    let cookie = "";
    return async (action = "feed", data, status = 200) => {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + action,
        {
          method: data ? "POST" : "GET",
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );
      assert.equal(r.status, status);
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      if (r.ok) return r.json();
    };
  }
  const a = client(),
    b = client();
  const credentials = {
    name: "Ava",
    handle: "avatest",
    password: "example123",
    mode: "register",
  };
  await b("post", { body: "hello" }, 401);
  const { uid } = await a("session", credentials);
  await b("session", credentials, 400);
  const other = await b("session", { ...credentials, handle: "other" });
  await a("profile", { name: "Ava T", body: "Photography", avatar: 2 });
  await a("post", { body: "Test #Orbit" });
  const { id } = (await a()).posts[0];
  await b("delete", { id }, 403);
  await b("follow", { id: other.uid }, 400);
  await b("follow", { id: uid });
  await b("likes", { id });
  await b("saves", { id });
  await b("comment", { id, body: "Nice!" });
  const feed = await a();
  assert.equal(feed.users.find((u) => u.id === uid).name, "Ava T");
  assert.ok(feed.follows.some((f) => f.uid === other.uid && f.target === uid));
  assert.ok(feed.likes.some((l) => l.pid === id && l.uid === other.uid));
  assert.equal(feed.comments.at(-1).body, "Nice!");
  assert.deepEqual(feed.saved, []);
  assert.deepEqual((await b()).saved, [id]);
  await b("likes", { id });
  await b("follow", { id: uid });
  assert.ok(!(await a()).likes.some((l) => l.pid === id));
  assert.ok(
    !(await a()).follows.some((f) => f.uid === other.uid && f.target === uid),
  );
  await a("session", { mode: "logout" });
  await a("delete", { id }, 401);
  await a("session", { ...credentials, mode: "login" });
  await a("delete", { id });
  assert.deepEqual((await b()).saved, []);
  assert.ok(!(await b()).comments.some((c) => c.pid === id));
});
