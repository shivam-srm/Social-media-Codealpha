const express = require("express"),
  crypto = require("node:crypto");
const hash = require("node:util").promisify(crypto.scrypt);
const db = new (require("node:sqlite").DatabaseSync)(
  process.env.DB_PATH || "orbit.sqlite",
);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,handle TEXT UNIQUE,bio TEXT,avatar INTEGER,salt TEXT,password BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,body TEXT,image TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,pid INTEGER REFERENCES posts ON DELETE CASCADE,body TEXT);
CREATE TABLE IF NOT EXISTS follows(uid INTEGER REFERENCES users,target INTEGER REFERENCES users,PRIMARY KEY(uid,target));
CREATE TABLE IF NOT EXISTS likes(uid INTEGER REFERENCES users,pid INTEGER REFERENCES posts ON DELETE CASCADE,PRIMARY KEY(uid,pid));
CREATE TABLE IF NOT EXISTS saves(uid INTEGER REFERENCES users,pid INTEGER REFERENCES posts ON DELETE CASCADE,PRIMARY KEY(uid,pid));
`);
if (!all("SELECT id FROM users LIMIT 1").length) {
  db.exec("BEGIN");
  [
    "Alex Morgan",
    "Maya Chen",
    "Leo Brooks",
    "Sofia Reyes",
    "Arjun Mehta",
    "Zoe Ellis",
    "Kai Tan",
    "Noah Park",
  ].forEach((name, i) =>
    run(
      "INSERT INTO users(name,handle,bio,avatar) VALUES(?,?,?,?)",
      name,
      name.toLowerCase().replace(" ", "."),
      [
        "Design, coffee and weekend hikes.",
        "Photographer chasing quiet places.",
        "Documenting the night sky.",
        "Road trips on film.",
        "Outdoors with a camera.",
        "Light, color and everyday stories.",
        "Mountain guide and photographer.",
        "Always planning the next adventure.",
      ][i],
      i + 1,
    ),
  );
  [
    "Woke up before sunrise for this view of Lago di Braies. Worth every minute. #Travel #Photography",
    "A sky full of stars above the Dolomites. #Photography #NightSky",
    "Taking the long way home. #Travel #RoadTrip",
    "Five minutes between rain showers in Scotland. #Outdoors",
    "First light in the valley. #Photography",
    "A little closer to the clouds. #Outdoors #Travel",
  ].forEach((body, i) => {
    run(
      "INSERT INTO posts(uid,body,image,created) VALUES(?,?,?,?)",
      i + 2,
      body,
      "/img/" + (9 + i) + ".jpg",
      Date.now() - (12 + i * 48) * 60000,
    );
    for (let u = 8; u > i + 2; u--)
      run("INSERT INTO likes VALUES(?,?)", u, i + 1);
  });
  run(
    "INSERT INTO comments(uid,pid,body) VALUES(3,1,'The reflection is incredible!'),(5,1,'Adding this to my hiking list.'),(4,2,'Love the colors!')",
  );
  run("INSERT INTO follows VALUES(1,2),(1,3),(2,1),(3,2),(5,2),(6,3),(7,4)");
  db.exec("COMMIT");
}
const app = express();
app.use(
  express.static(__dirname + "/public"),
  require("cookie-parser")(),
  express.json({ limit: "2mb" }),
);
const fail = (res, msg = "Check your input.") => res.status(400).send(msg);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method === "POST" && !req.is("application/json"))
    return res.sendStatus(415);
  req.uid = all(
    "SELECT uid FROM sessions WHERE token=? AND expires>?",
    req.cookies.orbit || "",
    Date.now(),
  )[0]?.uid;
  next();
});
app.post("/api/session", async (req, res) => {
  const { mode, handle, password, name } = req.body || {};
  if (mode === "logout") {
    run("DELETE FROM sessions WHERE token=?", req.cookies.orbit || "");
    return res.clearCookie("orbit").json({});
  }
  let uid;
  if (mode === "demo") {
    const key = crypto.randomBytes(6).toString("hex");
    uid = run(
      "INSERT INTO users(name,handle,bio,avatar) VALUES('Alex Morgan',?,'Design, coffee and weekend hikes.',1)",
      "alex_" + key,
    ).lastInsertRowid;
    run("INSERT INTO follows VALUES(?,2),(?,3)", uid, uid);
  } else {
    if (
      !["register", "login"].includes(mode) ||
      typeof handle !== "string" ||
      !/^\w{3,24}$/.test(handle) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return fail(
        res,
        "Use 3–24 letters, digits or underscores and an 8–128 character password.",
      );
    const tag = handle.toLowerCase();
    const user = all("SELECT * FROM users WHERE handle=?", tag)[0];
    const salt = user?.salt || crypto.randomBytes(16).toString("hex");
    const digest = await hash(password, salt, 64);
    if (mode === "register") {
      if (typeof name !== "string" || !name.trim() || name.length > 40)
        return fail(res);
      const result = run(
        "INSERT OR IGNORE INTO users(name,handle,bio,avatar,salt,password) VALUES(?,?,'',8,?,?)",
        name.trim(),
        tag,
        salt,
        digest,
      );
      if (!result.changes) return fail(res, "Handle already taken.");
      uid = result.lastInsertRowid;
    } else {
      if (!user?.password || !crypto.timingSafeEqual(user.password, digest))
        return fail(res, "Incorrect handle or password.");
      uid = user.id;
    }
  }
  const token = crypto.randomBytes(32).toString("hex"),
    maxAge = 7 * 86400000;
  run(
    "DELETE FROM sessions WHERE expires<=? OR token=?",
    Date.now(),
    req.cookies.orbit || "",
  );
  run("INSERT INTO sessions VALUES(?,?,?)", token, uid, Date.now() + maxAge);
  res
    .cookie("orbit", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge,
    })
    .json({ uid });
});
app.get("/api/feed", (req, res) => {
  const uid = req.uid || 0;
  res.json({
    uid,
    users: all("SELECT id,name,handle,avatar,bio FROM users"),
    follows: all("SELECT * FROM follows"),
    posts: all(
      "SELECT id,uid,body,created,CASE WHEN image LIKE 'data:%' THEN '/api/image/'||id ELSE image END image FROM posts ORDER BY created DESC,id DESC",
    ),
    comments: all("SELECT * FROM comments ORDER BY id"),
    likes: all("SELECT * FROM likes"),
    saved: all("SELECT pid FROM saves WHERE uid=?", uid).map((x) => x.pid),
  });
});
app.get("/api/image/:id", (req, res) => {
  const image = all("SELECT image FROM posts WHERE id=?", req.params.id)[0]
    ?.image;
  if (!image?.startsWith("data:")) return res.sendStatus(404);
  res
    .type("jpeg")
    .set("X-Content-Type-Options", "nosniff")
    .send(Buffer.from(image.split(",")[1], "base64"));
});
app.post("/api/:action", (req, res) => {
  const uid = req.uid;
  if (!uid) return res.status(401).send("Please sign in.");
  const { id, body, image, name, avatar } = req.body || {},
    action = req.params.action;
  const value = typeof body === "string" ? body.trim() : "";
  if (action === "profile") {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 40 ||
      value.length > 160 ||
      !Number.isInteger(avatar) ||
      avatar < 1 ||
      avatar > 8
    )
      return fail(res);
    run(
      "UPDATE users SET name=?,bio=?,avatar=? WHERE id=?",
      name.trim(),
      value,
      avatar,
      uid,
    );
  } else if (action === "post") {
    if (!value || value.length > 1000)
      return fail(res, "Write a caption first.");
    if (
      image != null &&
      (typeof image !== "string" ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))
    )
      return fail(res, "Invalid photo.");
    run(
      "INSERT INTO posts(uid,body,image,created) VALUES(?,?,?,?)",
      uid,
      value,
      image || null,
      Date.now(),
    );
  } else {
    if (!Number.isSafeInteger(id)) return fail(res);
    if (action === "follow") {
      if (uid === id || !all("SELECT id FROM users WHERE id=?", id).length)
        return fail(res);
      if (!run("DELETE FROM follows WHERE uid=? AND target=?", uid, id).changes)
        run("INSERT INTO follows VALUES(?,?)", uid, id);
    } else {
      if (!all("SELECT id FROM posts WHERE id=?", id).length)
        return fail(res, "Post no longer available.");
      if (action === "comment" && value && value.length <= 500)
        run("INSERT INTO comments(uid,pid,body) VALUES(?,?,?)", uid, id, value);
      else if (action === "delete") {
        if (!run("DELETE FROM posts WHERE id=? AND uid=?", id, uid).changes)
          return res.sendStatus(403);
      } else if (["likes", "saves"].includes(action)) {
        if (
          !run("DELETE FROM " + action + " WHERE uid=? AND pid=?", uid, id)
            .changes
        )
          run("INSERT INTO " + action + " VALUES(?,?)", uid, id);
      } else return fail(res);
    }
  }
  res.json({ ok: true });
});
if (require.main === module) app.listen(process.env.PORT || 3100, "0.0.0.0");
module.exports = app;
