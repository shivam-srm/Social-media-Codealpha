# Orbit 🪐

**A photo-first social network for CodeAlpha Full Stack Development · Task 2**

Share a photo, follow its creator, and join the conversation. Orbit pairs a dark desktop feed with a mobile layout that keeps the main actions within thumb reach.

[Run locally](#run-locally) · [Mobile preview](#mobile-preview) · [Explore the app](#explore-the-app) · [Tests](#tests)

![Orbit desktop feed featuring a photograph of Lago di Braies, suggested creators and trending tags](docs/desktop.jpg)

## Run locally

Install Git and [Node.js 24 or newer](https://nodejs.org/). SQLite is built into Node.js.

```sh
git clone https://github.com/shivam-srm/Social-media-Codealpha.git
cd Social-media-Codealpha
npm ci
npm start
```

Open **[localhost:3100](http://localhost:3100)**. The first launch creates `orbit.sqlite` with sample profiles, posts and conversations. Use `PORT` to change the port or `DB_PATH` to choose another database file.

## Mobile preview

<img src="docs/mobile.jpg" width="320" alt="Orbit mobile feed with photo composer and bottom navigation">

## Explore the app

- **Home** opens a guest profile on your first visit. Switch between For you and Following to filter the feed.
- **Account** opens from the desktop sidebar menu or your mobile avatar. Register with a unique username and an 8–128 character password. A registered account starts fresh. Guest activity stays with the guest profile, which you cannot recover after signing out.
- **Profile** lets you edit your name, bio and avatar, see your posts and browse followers and following.
- **Create post** accepts text and an optional photo. The browser resizes photos before upload. Open a photo to see it uncropped or delete your own post with the trash icon.
- **Explore** searches people, posts and hashtags. Select a name to open a profile and follow or unfollow the author.
- **Post actions** let you like, reply, copy a link or bookmark a post. Bookmarks are private to your account.

To try the social features, open the app in two separate browser profiles. Publish a post in one and refresh the other to find it. Like and comment from the second profile, then refresh the original feed to see the changes.

## Architecture

| Component | Implementation |
| --- | --- |
| [Interface](public/index.html) | HTML, [responsive CSS](public/style.css), Manrope and Lucide icons |
| [Client](public/app.js) | Vanilla JavaScript, Fetch API and Canvas image resizing |
| [Server](server.js) | Express, salted scrypt password hashes and seven-day HTTP-only session cookies |
| Database | SQLite tables for users, sessions, posts, comments, likes, follows and saves |

## Tests

```sh
npm test
```

The [integration test](social.test.js) runs against an isolated in-memory database. It checks two-account interactions, private bookmarks, login and logout, ownership checks and cleanup when a post is deleted.

## Demo scope

Posts and profiles are public to visitors with server access. Use sample content. The feed loads all posts in one request. Before public deployment, add pagination, rate limits, moderation, upload validation and guest data cleanup. Use HTTPS with `NODE_ENV=production` for secure cookies.

## Credits

Sample profiles are fictional. Photos come from [Unsplash](https://unsplash.com/license). The [photo list](photos.txt) follows the numbered files in `public/img`. The interface uses [Manrope](public/manrope-LICENSE) and [Lucide](public/lucide-LICENSE).
