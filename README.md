# E SUMMIT 2027, Concept 2: "The mic is yours"

One person walks out of a dark tunnel into a packed arena, and the crowd re-forms itself for every part of the day.
Version 1 lives in its own folder (`E SUMMIT 2027`) and shares nothing with this one.

## Open it
- **Just look:** double-click `E SUMMIT 2027 - Concept 2.html`. It is the whole site in one file and works offline.
- **While editing:** double-click `Start Website.command` (needs Node.js), or run `npm install` then `npm run dev`.

## Change details
Everything is in `src/config.ts`: event date, date label, venue, event names, days, lines, times, places, organising chair, query contacts.
Leave a value as `''` and the site shows a clean "soon" message.

- **Days:** each event has a `day`. Change the number to move it; `day: 3` adds a third column to the plan.
- **Logos:** `src/assets/logos` (IIC, Incubator with E-Cell, Amity). Replace a file with the same name to update it everywhere.
- **Past event photos:** put them in `public/gallery`, then list them: `gallery: ['/gallery/1.jpg']`. They hang on the tunnel walls. Photos show on the dev and hosted site, not in the single HTML file.
- **Registration:** while `registration.endpoint` is empty the form is a labelled demo and saves nothing. Set it to a Google Apps Script web app URL (steps are in the Version 1 README) and each sign-up arrives as JSON: name, email, phone, college, events, at.

## Save, build, host
- `npm run save` makes the next numbered version in `Saved Versions` (single HTML file plus a zip of the code).
- `npm run build` makes `dist`, ready to upload to any static host.

## How it is built
- `src/world/people.ts`: skeletons, motion capture and the crowd. The crowd is skinned on the graphics chip, so hundreds of people cost nine draw calls.
- `src/world/world.ts`: the director. Camera moves, lighting for each part of the day, crowd formations, automatic quality.
- `src/world/arena.ts`: tunnel, stage, LED wall, stands, stalls, lasers, fire, confetti.
- `src/world/post.ts`: film finish. `src/games`: runner and DJ engine. `src/ui`: pages and form.
- Slow phones automatically drop resolution first, then some of the crowd. Reduced-motion settings are respected.

## Credits
- People and motion capture: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence, Copyright (c) 2020 Microsoft. Converted and compressed for the web.
- Fonts: Special Gothic and Special Gothic Condensed One, SIL Open Font License.
- Three.js, React and Lenis, MIT licence.
