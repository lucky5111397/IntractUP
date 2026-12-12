# InteractUp Nexus

A website reimagination for the InteractUp Nexus National Hackathon. Students can find speaking activities and try a practice session before joining a group. Colleges can plan peer-learning groups, and prospective partners can reach InteractUp through its published contact channels.

## Run locally

Use Node.js 24 and pnpm 12.3.4. From the repository root, run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

## Explore the site

| Route | What to try |
| --- | --- |
| `/initiatives`, `/events`, `/opportunities` | Filter the directory by interest and open a listing for details and participation links. |
| `/speaker-booth` | Pick a prompt and practise a response. Browser speech recognition supports microphone input where available. Typed transcripts work without microphone access. |
| `/colleges` | Enter a headcount to plan groups of six or seven. |
| `/community` | Try the practice streak simulator or draft a reflection to copy. |
| `/contact` | Choose a topic and review a prefilled message in WhatsApp before sending. |

## Project files

- `app/` contains the Next.js App Router pages, metadata and shared styles.
- `components/` contains navigation, directories and interactive tools.
- `content/` contains the Markdown entries used to build the site. Edit each collection's front matter and body to update a listing.
- `public/` contains the site icons and homepage image.

## Production

Run `pnpm build` and then `pnpm start` to preview the production build. For Render, create a Node web service and set its Root Directory to `client`, Build Command to `corepack enable && pnpm install --frozen-lockfile && pnpm build`, and Start Command to `pnpm start`. Use Node.js 24. The site uses repository content and can run without a database or application API keys. The build downloads DM Sans and Space Grotesk through Next.js.

Program information and participation links come from [InteractUp](https://www.interactup.in/). The event directory describes activity formats. Check the organizer’s site for current dates and registration.
