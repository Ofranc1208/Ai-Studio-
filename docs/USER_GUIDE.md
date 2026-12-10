# Using the Studio (for Oscar)

Open **AI Production Studio** (desktop shortcut). It opens `http://127.0.0.1:5000` (the dev server from `npm run dev`). Port 3000 is `npm start` after build. There is no other port. Make sure ComfyUI is running (the shortcut can start it). There are five steps, always shown at the top of a project. Each step has a short note on screen telling you what to do.

## One-time: your actors
Open **Actors**. It works like HeyGen's avatar picker: tabs at the top, a search box and filters (Gender, Age, Look, Use case, Format), then a grid of small portrait tiles with the name on the picture. Hover a tile to see the talking sample; click it to open the panel on the right with the sample (with sound), a short profile (bio, vibe, **Good for**, best formats, voice) and every reference angle ("Looks"; approved ones have a green tick). **Open actor page** shows the full turnaround sheet (front, three-quarter left/right, profile, back, full body front, full body left and right side), plus expressions, face and hair crops, performance, interactions, and any fitted looks. Those extra pictures stay pending until you approve them. The right-hand panel lists the same groups. Press **Generate reference set** to make the missing angles from the master picture (about a minute each, one at a time), then approve each angle you like. Approved angles are also used as extra references when the studio makes a keyframe of that actor (see Storyboard). **Create new actor**: give a name, upload or generate a master picture, choose a voice.

## Start a project (creative home)

The top bar has **Creative Studio** (`/`), **Productions** (`/projects`), and **Business Profiles** (`/business-profiles`). On Business Profiles, pick one company, then **Overview** (enter the website, **Discover business**, review and confirm the overview), **Business intelligence** (review the permanent objectives **Education · Entertainment · Brand awareness**, add optional creative direction, **Generate research prompt** with Sol, copy it into ChatGPT Deep Research, upload and approve the report), or **Settings** (edit confirmed brand rules). Optional creative direction is the same **owner notes** field in Settings. Discovery does not overwrite your confirmed profile until you edit Settings yourself. Uploaded research supplements the profile; it does not replace your CTA or don't rules.

On Creative Studio, after business intelligence is approved for the brand, you may press **Inspire me** for one editable story concept in the topic field (it replaces existing text only after you confirm). Pick the brand, type a short direction, paste a story, or upload a `.txt` or `.md` file, then press **Explore topics**. You can also leave the topic empty and explore from approved company intelligence when it is approved. You get **three** numbered headlines. When the field holds a story, those headlines are different angles of that story. Tap one to select it. **Recommend best topic** asks a second model to score those three; it does not change the wording or select one for you. Headlines and creating a production come in a later step. A source longer than 12,000 characters is refused. To start a project from a title you already have, use `/projects/new/advanced`.

## Make a video
1. **Cast**: tick one or more actors, press **Use in this project**. The first one is the lead. Their picture and voice are used automatically.
2. **Story**: type what you want in the big box and press **Write the story** (needs the AI writer connected; if it is off, just type or paste your own script in the box below, one line per sentence). The sheet under the approval line shows the saved story, grouped by beat. Edit the script, hook and notes any time, then press **Save**; the sheet shows the saved words. Approve the script before a full production. *Advanced* is for pasted Director text; you can ignore it.
3. **Storyboard**: press **Create storyboard**. Each card is one shot. Change the prompt under the picture and press **Regenerate** to get a new version (the old one is kept; use the arrows to go back). **Approve** when you like it. **Replace image** lets you upload your own PNG, JPG or WEBP (or drop one on the card), or pick one from the library. **✦ Finish: Kandinsky 2x** (card, shot page, scene page) makes a sharper 2x copy of the image as a new file (`<name>_k2x.png`); the image, its approval and its clips do not change. c0 is the default; c2 adds detail to soft images. It runs only when the GPU is idle.
4. **Production**: listen to the voice lines and approve them, then press the clip button. Clips are made one after another. Watch and approve.
5. **Render**: check the timeline, make a **Preview**, then the **Final render** once everything is approved.

## Wardrobe

Wardrobe is a shared closet. An actor does not own a set of clothes. Each board is one complete outfit on a plain background, and it stays pending until you approve it. When a production needs that outfit on a person, the studio makes one fitted look for that actor and that outfit. It does not dress the whole cast in advance. A board that did not come out as one outfit is left out of the suggestions. The picture stays so it can be replaced later. Suggestions follow the actor's cut. A men's part is not offered a dress unless the brief asks for one. A place you name, such as a kitchen, is not swapped for a different room. A generic object still can be recommended for a topic. It is not placed in the shot until you approve it and it is attached as that shot's product sheet.

## Things to know
- Nothing is ever deleted. New pictures are new versions.
- Only you approve things; the Studio never approves for you. Changing a picture resets its approval and marks clips made from the old one as "out of date".
- If a card says it needs an image, press **Regenerate** on it.
- If something looks wrong, stop and send a screenshot to Cursor or Grok Bot; point them at [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md).

### Cast voice, movement and checks

- When you pick an actor in **Cast**, their own voice is attached straight away. To use another voice in this project, pick it under **Voice in this project** in the panel on the right, then **Save cast**.
- Talking shots have a **Presenter movement** setting in the shot editor: **calm** (almost still), **natural** (default) or **expressive** (small nods and livelier expressions).
- After each talking take the studio checks that the mouth actually moves. If it barely moves, it makes one more take with a different seed automatically; both takes are kept and the note on each says what the check found. You still review and approve.
- On an actor page you can add an optional short **reference video** of the person. It is stored for later; it does not change how clips are made yet.

