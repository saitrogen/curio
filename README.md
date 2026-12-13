# Curio

A student video library with a finite discovery feed, short lessons, bookmarks and quizzes. Three original 20-second lessons and a NASA visualization play locally. Other videos play through YouTube.

## Add a playlist or video

1. [Edit playlists.txt](https://github.com/saitrogen/curio/edit/main/playlists.txt) on GitHub. Add a new line with a public YouTube playlist, video or Shorts link. You can put a subject before the link, for example `Science | https://youtu.be/9iMGFqMmUFs`.
2. Click **Commit changes** on main. [Sync YouTube lessons](https://github.com/saitrogen/curio/actions/workflows/import.yml) reads the links, skips duplicate IDs and commits the generated catalog in `app/imports.json` if it changed. Check the run for errors. Only metadata is imported.
3. If you change the contents of an existing YouTube playlist without editing the file, choose **Run workflow** on main. Remove a line and commit to remove its imports on the next successful sync. Built-in lessons are preserved. The first source wins when two topics include the same video.

This repository is **public**. Only add links intended for everyone. Unlisted links would become public here. Do not add private links, cookies or keys. Private playlists are unsupported. YouTube may restrict automated requests and some videos cannot be embedded. A failed import leaves the previous GitHub catalog in place.

The action updates the repository. A separate checkout needs a pull or redeployment to show the new data. The site is a static app in `app/`. To run it locally, use `python -m http.server 3000 -d app` and visit http://localhost:3000. To sync locally install Python 3.12, run `python -m pip install --require-hashes -r requirements.txt`, then `python scripts/import_playlist.py --sync`. Validate with `node check.mjs` and `python -m unittest discover -s tests`.

Shorts includes clips up to three minutes and direct Shorts links. Imported videos get a reflection prompt. Curio’s original and handpicked lessons have individual quizzes. Imported metadata is displayed as plain text.

## What is included

The shell, fonts, built-in images, quizzes and NASA clip are served locally. The 23 handpicked YouTube videos use YouTube privacy-enhanced embeds when opened and include direct links. YouTube can still show advertising, related content or external links. Availability depends on the viewer's network and region. Each handpicked YouTube title and channel was checked against public metadata. Display titles are edited for readability, lengths are estimates, and some artwork is illustrative. The full lessons have not been reviewed for grade suitability.

Saved video IDs, opened lessons and successful quizzes are stored in the current browser under curio1. Opening a lesson adds it to History even when playback fails. No completion or viewing duration is inferred. Anyone sharing that browser profile can see that information. Clearing site data resets it.

## Expanding the library

[HackerTube](https://hackertube.org/about) collects recommendations from Hacker News comments. A useful student equivalent would ask teachers which single video they use to teach a particular concept, what students can do afterward, and which prerequisite they need.

1. Collect lesson candidates from [TED-Ed](https://ed.ted.com/), [NASA’s Scientific Visualization Studio](https://svs.gsfc.nasa.gov/), teacher nominations and subject directories such as [Topicplay](https://github.com/topicplay/YouTubeList). A channel listing is a discovery lead.
2. Record the original URL, intended ages, subject and specific learning objective. Deduplicate by video ID. Watch the lesson, verify evidence, note disputed claims and check caption quality and embedding on the intended network before classroom use.
3. Write a question a student can answer using the lesson. Supply two plausible distractors and an explanation. Ask a second reviewer to check the answer against the video.
4. Add one row to app/catalog.js following its column comment. Put the correct answer first. Curio shuffles all three at display time. Use a licensed JPG in app/img or update the SVG list in main.js. Add new subject icons and colors to the topics object.
5. Check the small-screen layout, the original source link, playback, quiz and saved state. Recheck videos periodically for restrictions or removals. Prioritize gaps in subjects and teacher recommendations when scheduling featured picks.

## Credits

NASA’s Goddard Space Flight Center / Jeremy Schnittman supplied the [black hole visualization and stills](https://svs.gsfc.nasa.gov/13326/). Curio uses a cropped silent WebM conversion with original English teaching captions. The NASA source is linked from the player. The course creators own their respective YouTube videos. Curio supplies the editorial text, quiz questions and math, neural network and phage diagrams. Manrope and Lucide license files are in app/.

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
