const $ = (s) => document.querySelector(s),
  dialog = $("dialog");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (name) => `<i data-lucide="${name}"></i>`;
const draw = () => lucide.createIcons();
let data,
  me,
  tab = "home",
  target,
  query = "",
  timer;
dialog.onclose = () => document.body.append($("output"));
const user = (id) => data.users.find((u) => u.id === id);
const following = (id) =>
  data.follows.some((f) => f.uid === me.id && f.target === id);
const ava = (u) => `<img class="avatar" src="/img/${u.avatar}.jpg" alt="">`;
const empty = (text) => `<p class="empty">${text}</p>`;
function notify(text) {
  (dialog.open ? dialog : document.body).append($("output"));
  $("output").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("output").textContent = ""), 3300);
}
async function api(route, body) {
  const r = await fetch(
    "/api/" + route,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.ok)
    throw Error(r.status === 413 ? "Image too large." : await r.text());
  return r.json();
}
async function load() {
  data = await api("feed");
  me = user(data.uid);
  if (!me) {
    $("#shell").innerHTML =
      '<div class="welcome"><h1>Orbit</h1><p>Share your world.</p><button data-act="login">Sign in</button><button data-act="demo" class="primary">Explore as guest</button></div>';
    return;
  }
  render();
}
function profileLink(u) {
  return `<button data-act="profile" data-id="${u.id}" class="person">${ava(u)}<span>${esc(u.name)}<small>@${esc(u.handle)}</small></span></button>`;
}
function follow(u) {
  return u === me
    ? ""
    : `<button class="pill ${following(u.id) ? "muted" : ""}" data-act="follow" data-id="${u.id}">${following(u.id) ? "Following" : "Follow"}</button>`;
}
const people = (list) =>
  list
    .map((u) => `<div class="row">${profileLink(u)}${follow(u)}</div>`)
    .join("") || empty("No profiles here yet.");
function elapsed(time) {
  const m = Math.floor((Date.now() - time) / 60000);
  return m < 1
    ? "now"
    : m < 60
      ? m + "m"
      : m < 1440
        ? Math.floor(m / 60) + "h"
        : Math.floor(m / 1440) + "d";
}
const tags = (s) => s.match(/#\w+/g) || [];
function post(p) {
  const u = user(p.uid),
    likes = data.likes.filter((l) => l.pid === p.id),
    comments = data.comments.filter((c) => c.pid === p.id);
  const action = (a, i, label, count = "", active = false) =>
    `<button data-act="${a}" data-id="${p.id}" aria-label="${label}" class="${active ? "active" : ""}">${icon(i)}${count}</button>`;
  return `<article class="panel"><div class="row">${profileLink(u)}<small>${elapsed(p.created)}</small><div class="grow"></div>${u === me ? action("remove", "trash-2", "Delete post") : follow(u)}</div>
 <p>${esc(p.body).replace(/#\w+/g, (t) => "<strong>" + t + "</strong>")}</p>
 ${p.image ? `<button class="photo" data-act="view" data-id="${p.id}"><img src="${p.image}" alt="View photo by ${esc(u.name)}"></button>` : ""}
 <div class="actions">${action(
   "likes",
   "heart",
   "Like",
   likes.length,
   likes.some((l) => l.uid === me.id),
 )}${action("comments", "message-circle", "Comments", comments.length)}${action("share", "send", "Copy post link")}<div class="grow"></div>${action("saves", "bookmark", "Bookmark", "", data.saved.includes(p.id))}</div></article>`;
}
function profile() {
  const u = user(target) || me;
  return `<div class="panel profile"><div class="cover"></div>${ava(u)}<h2>${esc(u.name)}</h2><small>@${esc(u.handle)}</small><p>${esc(u.bio)}</p><div class="row"><button data-act="followers">${data.follows.filter((f) => f.target === u.id).length} followers</button><button data-act="friends">${data.follows.filter((f) => f.uid === u.id).length} following</button><div class="grow"></div>${u === me ? '<button class="pill" data-act="edit">Edit profile</button>' : follow(u)}</div></div>`;
}
function content() {
  let posts = data.posts;
  if (tab === "following") posts = posts.filter((p) => following(p.uid));
  if (tab === "saved") posts = posts.filter((p) => data.saved.includes(p.id));
  if (tab === "profile") posts = posts.filter((p) => p.uid === target);
  if (tab === "thread") posts = posts.filter((p) => p.id === target);
  let extra = "";
  if (tab === "explore" && query) {
    const match = (t) => t.toLowerCase().includes(query.toLowerCase());
    const found = data.users.filter((u) => match(u.name + " @" + u.handle));
    if (found.length)
      extra = '<div class="panel results">' + people(found) + "</div>";
    posts = posts.filter((p) => match(p.body));
  }
  return (
    extra +
    (posts.map(post).join("") ||
      empty(
        tab === "saved"
          ? "Bookmark posts to find them here."
          : tab === "following"
            ? "Follow a creator to see their posts here."
            : "No posts to show.",
      ))
  );
}
function render() {
  const nav = [
    ["home", "house", "Home"],
    ["explore", "compass", "Explore"],
    ["saved", "bookmark", "Saved"],
    ["profile", "user-round", "Profile"],
  ];
  const trending = {};
  data.posts.forEach((p) =>
    tags(p.body).forEach((t) => (trending[t] = (trending[t] || 0) + 1)),
  );
  const home = ["home", "following"].includes(tab);
  $("#shell").innerHTML =
    `<aside><a class="logo" href="/"><em></em>Orbit</a><nav>${nav.map(([a, i, t]) => `<button data-act="${a}" data-id="${me.id}" class="${(a === "home" ? home : tab === a && (a !== "profile" || target === me.id)) ? "selected" : ""}">${icon(i)}${t}</button>`).join("")}<button class="primary" data-act="create">${icon("plus")}<span>Create post</span></button></nav><div class="account row">${profileLink(me)}<button data-act="settings" aria-label="Account menu">${icon("ellipsis")}</button></div></aside>
 <main><header><h1>${home ? "Home" : { saved: "Saved", profile: "Profile", explore: "Explore", thread: "Post" }[tab]}</h1><button class="mobile" data-act="settings" aria-label="Account menu">${ava(me)}</button>${home ? `<div class="tabs"><button class="${tab === "home" ? "on" : ""}" data-act="home">For you</button><button class="${tab === "following" ? "on" : ""}" data-act="following">Following</button></div>` : '<button data-act="home">← Home</button>'}</header>
 ${home ? `<div class="panel composer">${ava(me)}<button data-act="create" class="grow">What’s on your mind?</button><button data-act="photo" aria-label="Add photo">${icon("image")}</button><button data-act="create" class="primary">Post</button></div>` : ""}
 ${tab === "profile" ? profile() : ""}${tab === "explore" ? `<input id="query" placeholder="Search people, posts or tags" value="${esc(query)}">` : ""}
 <div id="posts">${content()}</div></main>
 <aside class="right"><button class="search" data-act="explore">${icon("search")} Search Orbit</button><div class="panel"><h3>Who to follow</h3>${people(data.users.filter((u) => u !== me && !following(u.id) && u.id !== 1).slice(0, 4))}</div>
 <div class="panel trends"><h3>${icon("trending-up")} Trending now</h3>${Object.entries(
   trending,
 )
   .sort((a, b) => b[1] - a[1])
   .slice(0, 4)
   .map(
     ([t, n]) =>
       `<button data-act="tag">${t}<small>${n} post${n === 1 ? "" : "s"}</small></button>`,
   )
   .join("")}</div></aside>`;
  draw();
  if ($("#query"))
    $("#query").oninput = (e) => {
      query = e.target.value;
      $("#posts").innerHTML = content();
      draw();
    };
}
function go(page, id) {
  dialog.close();
  tab = page;
  target = id;
  history.replaceState(
    null,
    "",
    page === "thread" ? "#post/" + id : location.pathname,
  );
  render();
  scrollTo(0, 0);
  if ($("#query")) $("#query").focus();
}
function show(html) {
  $("section").innerHTML = html;
  if (!dialog.open) dialog.showModal();
  draw();
}
function form(title, fields, label, handler) {
  show(
    `<h2>${title}</h2><form>${fields}<button class="primary" type="submit">${label}</button></form>`,
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const submit = e.target.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      await handler(Object.fromEntries(new FormData(e.target)));
    } catch (e) {
      notify(e.message);
    } finally {
      submit.disabled = false;
    }
  };
}
function comments(id) {
  const list = data.comments.filter((c) => c.pid === id);
  form(
    "Comments",
    `<div class="replies">${list.map((c) => `<div>${profileLink(user(c.uid)).replace("<button", '<button type="button"')}<p>${esc(c.body)}</p></div>`).join("") || empty("Start the conversation.")}</div><input name="body" required maxlength="500" placeholder="Write a comment…">`,
    "Reply",
    async (values) => {
      await api("comment", { id, ...values });
      await load();
      comments(id);
    },
  );
  $(".replies").scrollTop = $(".replies").scrollHeight;
  $("input").focus();
}
function compose(photo) {
  let image;
  form(
    "Create post",
    '<textarea name="body" maxlength="1000" required placeholder="What’s on your mind?"></textarea><img id="preview" hidden><label class="file">Add photo<input type="file" accept="image/*"></label>',
    "Publish",
    async (values) => {
      await api("post", { ...values, image });
      await load();
      go("home");
      notify("Post published");
    },
  );
  const input = $("[type=file]");
  input.onchange = async () => {
    const button = $("[type=submit]");
    button.disabled = true;
    try {
      const bitmap = await createImageBitmap(input.files[0]);
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
      canvas.width = bitmap.width * scale;
      canvas.height = bitmap.height * scale;
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      image = canvas.toDataURL("image/jpeg", 0.82);
      $("#preview").src = image;
      $("#preview").hidden = false;
    } catch {
      notify("Select a valid photo.");
    } finally {
      button.disabled = false;
    }
  };
  if (photo) input.click();
}
function session(mode) {
  const register = mode === "register";
  form(
    register ? "Join Orbit" : "Sign in",
    (register
      ? '<input name="name" placeholder="Display name" required maxlength="40">'
      : "") +
      '<input required name="handle" placeholder="Username (3–24 characters)"><input required type="password" name="password" minlength="8" placeholder="Password (8+ characters)">',
    register ? "Create account" : "Sign in",
    async (values) => {
      await api("session", { mode, ...values });
      location.href = "/";
    },
  );
  $("section").insertAdjacentHTML(
    "beforeend",
    `<button data-act="${register ? "login" : "register"}">${register ? "Sign in instead" : "Create account"}</button>`,
  );
}
document.onclick = async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act,
    id = Number(b.dataset.id);
  try {
    if (a === "close") return dialog.close();
    if (a === "tag" || a === "explore") {
      query = a === "tag" ? b.firstChild.textContent : "";
      return go("explore");
    }
    if (["home", "following", "saved", "profile"].includes(a)) return go(a, id);
    if (a === "create" || a === "photo") return compose(a === "photo");
    if (a === "comments") return comments(id);
    if (a === "view")
      return show(
        `<img class="full" alt="Post photo" src="${data.posts.find((p) => p.id === id).image}">`,
      );
    if (a === "share") {
      await navigator.clipboard.writeText(location.origin + "/#post/" + id);
      return notify("Post link copied");
    }
    if (a === "settings")
      return show(
        `<h2>Account</h2>${profileLink(me)}<p>${me.handle.startsWith("alex_") ? "Guest profiles are temporary. A new account starts fresh." : ""}</p><div class="menu"><button data-act="edit">Edit profile</button><button data-act="register">Create account</button><button data-act="login">Sign in</button><button data-act="logout">Sign out</button></div>`,
      );
    if (a === "register" || a === "login") return session(a);
    if (a === "logout" || a === "demo") {
      await api("session", { mode: a });
      location.href = "/";
      return;
    }
    if (a === "edit")
      return form(
        "Edit profile",
        `<label>Name<input name="name" required maxlength="40" value="${esc(me.name)}"></label><label>Bio<textarea name="body" maxlength="160">${esc(me.bio)}</textarea></label><div class="avatars">${Array.from({ length: 8 }, (_, i) => `<label><input type="radio" aria-label="Avatar ${i + 1}" name="avatar" value="${i + 1}" ${me.avatar === i + 1 ? "checked" : ""}>${ava({ avatar: i + 1 })}</label>`).join("")}</div>`,
        "Save changes",
        async (values) => {
          await api("profile", { ...values, avatar: Number(values.avatar) });
          dialog.close();
          await load();
        },
      );
    if (["followers", "friends"].includes(a)) {
      const incoming = a === "followers";
      return show(
        "<h2>" +
          (incoming ? "Followers" : "Following") +
          "</h2>" +
          people(
            data.follows
              .filter((f) => (incoming ? f.target : f.uid) === target)
              .map((f) => user(incoming ? f.uid : f.target)),
          ),
      );
    }
    if (a === "remove")
      return show(
        `<h2>Delete this post?</h2><button data-act="delete" data-id="${id}" class="primary">Delete permanently</button>`,
      );
    if (["follow", "likes", "saves", "delete"].includes(a)) {
      b.disabled = true;
      await api(a, { id });
      dialog.close();
      await load();
      if (a === "follow")
        notify(following(id) ? "Following " + user(id).name : "Unfollowed");
    }
  } catch (err) {
    b.disabled = false;
    notify(err.message);
  }
};
async function start() {
  if (!localStorage.orbitVisited && !(await api("feed")).uid) {
    await api("session", { mode: "demo" });
    localStorage.orbitVisited = "1";
  }
  const match = location.hash.match(/^#post\/(\d+)$/);
  if (match) {
    tab = "thread";
    target = Number(match[1]);
  }
  await load();
}
start().catch((err) => notify(err.message));
