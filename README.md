# Sector

A weekly task app for phones. Every task gets a time, each week has a limit, and a short review at the end of the week closes it and plans the next one.

<p align="center">
  <img src="docs/demo.gif" width="300" alt="The example week: adding a task to a full week, closing the week with the review, seeing past weeks and picking must-dos" />
</p>

The GIF shows the [example week](https://sector-umber.vercel.app/?demo). It uses sample data and saves nothing.

- **Live app:** [sector-umber.vercel.app](https://sector-umber.vercel.app/)
- **Example week:** [sector-umber.vercel.app/?demo](https://sector-umber.vercel.app/?demo)
- **Product requirements:** [PRD.md](PRD.md)

## About the project

Most task apps let you add tasks without limit, so the list grows faster than it gets done. Sector is built around the week instead. You decide when each task will happen, and the current week can only hold about as much as you usually finish. The weekend works as a reset: you review the week that ended and plan the next.

Sector is a prototype. It was built to test one question: will people accept a weekly limit and keep up a weekly review? Four people have tried it so far.

## How it works

**Time buckets.** Each task goes into one of five buckets: This Week, Next Week, Later this month, Next Month or On Hold.

**A limit based on what you finish.** The first week has no limit and counts what you finish. The first review then sets a limit from that number. If a week is full, adding a task means moving another one out to Next Week, or raising the limit by one.

**Task age.** A coloured dot shows how long a task has been waiting: under 7 days, 7 to 30 days, or over 30 days.

**The weekly review.** The review opens on the review day you choose. It has four steps:

1. See the score: tasks done out of the plan saved when the week began. A task moved out of the week counts as not done.
2. Decide what happens to each leftover task.
3. Plan the next week, up to the limit.
4. Pick up to three must-dos, or skip this step.

Finishing 80% of the plan, rounded down, counts as a good week.

**Your weeks.** A list of every reviewed week with its score, tasks done, tasks moved out and must-dos done.

## Screens

<p align="center">
  <img src="docs/screenshots/week.jpg" width="200" alt="This Week: the limit, the review-day card and the must-dos" />
  <img src="docs/screenshots/buckets.jpg" width="200" alt="Buckets: Next Week, Next Month and On Hold" />
  <img src="docs/screenshots/review.jpg" width="200" alt="Weekly review: 8 of 10 done, 2 of 3 must-dos, a win week" />
  <img src="docs/screenshots/how-it-works.jpg" width="200" alt="Setup explainer: every task gets a when" />
</p>

## Install it on your phone

Sector is a web app that you can add to your home screen. It then opens full screen like other apps.

Install it before you set it up. Tasks are saved on the device, in the place you set it up. On iPhone, the home-screen app and Safari keep separate data, so tasks added in Safari won't appear in the installed app.

### iPhone and iPad

1. Open [sector-umber.vercel.app](https://sector-umber.vercel.app/) in Safari.
2. Tap Share.
3. Tap **Add to Home Screen**, then **Add**.
4. Open Sector from the home screen and follow the setup.

### Android

1. Open [sector-umber.vercel.app](https://sector-umber.vercel.app/) in Chrome.
2. Tap the menu at the top right.
3. Tap **Add to Home screen** or **Install app**.
4. Open Sector from the home screen and follow the setup.

## Data and privacy

- There are no accounts and no server. Tasks stay on the device.
- Clearing browser data, deleting the app or changing phones starts from scratch.
- You can add the weekly review to your calendar from **Settings**.

## Feedback

Tap **Send feedback** in **Settings**. After each of your first two reviews, a card on This Week also asks. The form includes a few counts (weeks used, reviews done, this week's planned and done tasks), never your task names.

## Run it locally

```bash
npm install
npm run dev
```

Open the address it prints. To try it on a phone on the same Wi-Fi, use the Network address. Offline support only runs in a production build: `npm run build && npm run preview`.

**Built with:** React 19, Vite, Tailwind 4, Motion and lucide-react.

## License

The code is open source under the [MIT License](LICENSE). The Sector name, logo and mascot are not covered by it and may not be reused.
