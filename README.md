# [Curio](https://curio-student.pages.dev/)

A student video library with a finite discovery feed, short lessons, bookmarks and watch history. Three original 20-second lessons and a NASA visualization play locally. Other videos play through YouTube.

## Add a playlist or video

1. [Edit playlists.txt](https://github.com/saitrogen/curio/edit/main/playlists.txt) on GitHub. Add a new line with a public YouTube playlist, video or Shorts link. You can put a subject before the link, for example `Science | https://youtu.be/9iMGFqMmUFs`.
2. Click **Commit changes** on main. [Sync YouTube lessons](https://github.com/saitrogen/curio/actions/workflows/import.yml) reads the links, skips duplicate IDs and commits the generated catalog in `app/imports.json` if it changed. Check the run for errors. Only metadata is imported.
3. GitHub also checks the linked playlists every six hours, at 00:17, 06:17, 12:17 and 18:17 UTC. Choose **Run workflow** on main to refresh immediately. Scheduled runs may be delayed. GitHub can suspend schedules after 60 days of inactivity in public repositories. Remove a line and commit to remove its imports on the next successful sync. Built-in lessons are preserved. The first source wins when two topics include the same video.

This repository is **public**. Only add links intended for everyone. Unlisted links would become public here. Do not add private links, cookies or keys. Private playlists are unsupported. YouTube may restrict automated requests and some videos cannot be embedded. A failed import leaves the previous GitHub catalog in place.

## Channels

The Channels tab automatically groups videos by creator. To add a curated creator, add one or more of their video or playlist links to `playlists.txt`.

To opt into a rolling feed, add a public `https://www.youtube.com/@handle` or `https://www.youtube.com/channel/UC…` URL on its own line. This uses the YouTube Data API key and considers up to 8 recent uploads per channel. Live, upcoming, private and non-embeddable entries are omitted. Older videos can roll out of the catalog, so use individual video links to keep a permanent selection.

## YouTube Data API

1. Create or select a Google Cloud project and [enable YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
2. Go to [Credentials](https://console.cloud.google.com/apis/credentials), choose **Create credentials → API key** and select **Restrict key**. Under API restrictions, allow only **YouTube Data API v3**. GitHub-hosted runners use changing IP addresses. Leave application restrictions at None for this setup.
3. Add a [repository Actions secret](https://github.com/saitrogen/curio/settings/secrets/actions/new) named `YOUTUBE_API_KEY`. Paste the key into Secret and click **Add secret**. Keep the value out of source control, Cloudflare and client-side variables.
4. Run [Sync YouTube lessons](https://github.com/saitrogen/curio/actions/workflows/import.yml) on main. The metadata step logs the selected provider without printing the key. The keyless fallback runs only when the secret is absent. An API failure keeps the previous catalog intact.

## Deployment and development

Cloudflare Pages builds the main branch using Node 22 and `npm run build`, then serves the Next.js static export in `out/`. The production site includes a catalog snapshot and checks the public GitHub catalog through jsDelivr on page load. This keeps playlist sync independent of Cloudflare rebuilds. The workflow requests a CDN refresh after a catalog commit. Propagation can take several hours if that request fails. A failed fetch leaves the built-in snapshot usable. Local builds and forks use their own snapshot. For code changes, check the Pages deployment status and retry from the dashboard if the Git event did not trigger a build. The playlist job uses GitHub Actions, independent of visits. Searches, bookmarks and watch history stay in the browser. There are no request-time Next.js functions or database calls.

Use Node 22 or newer and run `npm ci`, then `npm run dev`. For local playlist sync, use Python 3.12 with `python -m pip install --require-hashes -r requirements.txt` and run `python scripts/import_playlist.py --sync`. Validate with `npm run check`, `npm run build` and `python -m unittest discover -s tests`.

Shorts includes clips up to three minutes and direct Shorts links. Imported metadata is displayed as plain text.

## What is included

The shell, fonts, built-in images and NASA clip are served locally. The 23 handpicked YouTube videos use YouTube privacy-enhanced embeds when opened and include direct links. YouTube can still show advertising, related content or external links. Availability depends on the viewer's network and region. Each handpicked YouTube title and channel was checked against public metadata. Display titles are edited for readability, lengths are estimates, and some artwork is illustrative. The full lessons have not been reviewed for grade suitability.

Saved video IDs and opened videos are stored in the current browser under curio1. Opening a lesson adds it to History even when playback fails. No completion or viewing duration is inferred. Anyone sharing that browser profile can see that information. Clearing site data resets it.

## Expanding the library

[HackerTube](https://hackertube.org/about) collects recommendations from Hacker News comments. A useful student equivalent would ask teachers which single video they use to teach a particular concept, what students can do afterward, and which prerequisite they need.

1. Collect lesson candidates from [TED-Ed](https://ed.ted.com/), [NASA’s Scientific Visualization Studio](https://svs.gsfc.nasa.gov/), teacher nominations and subject directories such as [Topicplay](https://github.com/topicplay/YouTubeList). A channel listing is a discovery lead.
2. Record the original URL, intended ages, subject and specific learning objective. Deduplicate by video ID. Watch the lesson, verify evidence, note disputed claims and check caption quality and embedding on the intended network before classroom use.
3. Add a link to playlists.txt or add one row to app/catalog.js for a handpicked video. Use a licensed JPG in public/img or update the SVG list in app/Curio.tsx. Add new subject icons and colors to the topicStyles object.
4. Check the small-screen layout, the original source link, playback and saved state. Recheck videos periodically for restrictions or removals. Prioritize gaps in subjects and teacher recommendations when scheduling featured picks.

## Credits

NASA’s Goddard Space Flight Center / Jeremy Schnittman supplied the [black hole visualization and stills](https://svs.gsfc.nasa.gov/13326/). Curio uses a cropped silent WebM conversion with original English teaching captions. The NASA source is linked from the player. The course creators own their respective YouTube videos. Curio supplies the editorial text and math, neural network and phage diagrams. Manrope and Lucide license files are in public/.

### Unsplash illustration sources
- [stars](https://images.unsplash.com/photo-1462331940025-496dfbfc7564)
- [galaxy](https://images.unsplash.com/photo-1419242902214-272b3f66ee7a)
- [egypt](https://images.unsplash.com/photo-1503177119275-0aa32b3a9368)
- [neural](https://images.unsplash.com/photo-1635070041078-e363dbe005cb)
- [drop](https://images.unsplash.com/photo-1527066236128-2ff79f7b9705)
- [farm](https://images.unsplash.com/photo-1500382017468-9049fed747ef)
- [book](https://images.unsplash.com/photo-1512820790803-83ca734da794)
- [hotel](https://images.unsplash.com/photo-1566073771259-6a8506099945)
- [mind](https://images.unsplash.com/photo-1470770841072-f978cf4d019e)
- [space](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b)
- [piano](https://images.unsplash.com/photo-1520523839897-bd0b52f945a0)
- [study](https://images.unsplash.com/photo-1455390582262-044cdead277a)
- [tech](https://images.unsplash.com/photo-1518770660439-4636190af475)
- [runner](https://images.unsplash.com/photo-1552674605-db6ffd4facb5)
- [nebula](https://images.unsplash.com/photo-1444703686981-a3abbc4d4fe3)
- [octopus](https://images.unsplash.com/photo-1545671913-b89ac1b4ac10)
- [art](https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5)
- [market](https://images.unsplash.com/photo-1488459716781-31db52582fe9)
- [money](https://images.unsplash.com/photo-1579621970563-ebec7560ff3e)

## Course playlists

`courses.json` lists official university playlists. Add a public YouTube playlist URL, title, institution, subject, and description. The sync stores playlist positions alongside deduplicated video metadata. Playlists use the order from YouTube. Inaccessible and non-embeddable videos are omitted. CS50 and other university collections contain introductory and advanced material for older learners.

## Review community suggestions

The Suggest a link page sends a public YouTube URL to the `curio-suggestions` Cloudflare Worker. One Durable Object stores canonical links and counts. It uses a daily, salted hash to limit repeat requests from a network and does not store raw IP addresses or require an account. These counts indicate requests, not verified individual people. Suggestions are separate from the published catalog.

In Cloudflare, open **Workers & Pages → curio-suggestions → Settings → Variables and Secrets**. Add a long random secret named `REVIEW_TOKEN`. The review endpoint rejects requests without this token. To retrieve the ranked queue in Bash, read the token without echoing it and send it as a bearer header.

```bash
read -rs CURIO_REVIEW_TOKEN
printf 'Authorization: Bearer %s\n' "$CURIO_REVIEW_TOKEN" |
  curl --fail --silent --show-error -H @- https://curio-suggestions.ashiquvava381.workers.dev/review
unset CURIO_REVIEW_TOKEN
```

Review the source and add approved links to `playlists.txt` or `courses.json`. The normal GitHub sync publishes the approved content.

The **Coding for Grade 5** collection uses short demos from the official [Code.org CS Fundamentals video catalog](https://github.com/code-dot-org/code-dot-org/blob/staging/dashboard/config/videos.csv). The Eames Office and World Science Festival selections were discovered through [HackerTube](https://hackertube.org/categories) and are embedded from their original YouTube channels.
