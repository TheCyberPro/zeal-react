// Adds starter journal posts. Safe to run twice: posts that already exist (same slug) are skipped.
// Run from the server folder:  node --env-file=.env scripts/add-posts.js
import { db } from '../src/db.js';

const posts = [
  {
    title: 'Booking, live chat and analytics, built without the bloat',
    slug: 'booking-chat-analytics-without-the-bloat',
    excerpt: 'How we added a booking calendar, live chat and privacy-friendly traffic stats to our own site without a pile of third-party scripts.',
    body: `Most business websites end up carrying five or six third-party widgets: one for scheduling, one for chat, one for analytics, and a few more that nobody remembers adding. Each one adds weight, privacy questions and a monthly bill.

For our own site we went the other way. The booking calendar, the live chat and the traffic stats are all part of the site itself, built on the same small Node and SQLite backend that powers our admin.

Booking. Visitors pick a real time slot, shown in their own time zone. We set our hours once in the admin, and a slot disappears for everyone the moment it is taken.

Live chat. The chat bubble only appears while someone on the team is actually online, so nobody types into a window that will not answer. Chats are saved so we can follow up, and we say so.

Analytics. We count page views by day and page, and nothing else. No cookies, no IP addresses, nothing personal. It tells us what people read, which is all we need.

The result is a faster page, fewer moving parts and data that stays with us. If you are tired of a site held together by widgets, we would be glad to show you how this works in a demo.`,
  },
  {
    title: 'Seven things to fix before you launch a website',
    slug: 'seven-things-to-fix-before-you-launch',
    excerpt: 'A practical pre-launch checklist: speed, mobile, accessibility, forms, search basics, analytics and backups.',
    body: `Launch day has a way of exposing the small things nobody checked. Here are seven to go through first. None of them is glamorous, and all of them matter.

1. Speed. Compress your images, drop anything you do not use, and test on a slow connection, not just your office wifi. People leave pages that hesitate.

2. Mobile. Open the site on an actual phone and use it: tap the menu, fill in a form, read a full page. Most visitors will arrive this way.

3. Accessibility. Check that text has enough contrast, images have descriptions, and the whole site works with a keyboard alone. It helps everyone, and it is the right thing to do.

4. Forms. Submit every form yourself and confirm the message really arrives where it should. A contact form that silently fails costs you customers without telling you.

5. Search basics. Give every page a clear title, a short description and one main heading. It is a small amount of work that makes you easier to find.

6. Analytics. Decide what you want to learn before you install anything. Count what you need, respect your visitors' privacy, and skip the rest.

7. Backups and a plan. Know where your data lives, back it up, and write down what you will do if the site goes down. You will be glad you did.

Work through the list and you will launch with far fewer surprises. If you would like a second pair of eyes on yours, book a demo and we will go through it with you.`,
  },
  {
    title: 'WordPress or a custom build: how to choose',
    slug: 'wordpress-or-custom-build',
    excerpt: 'There is no universal winner. Here are the questions that decide which approach fits your project.',
    body: `People often ask which is better, WordPress or a custom-built site. The honest answer is that it depends on what you need, and the right choice is not always the more impressive one.

WordPress tends to fit when your site is mostly content, when several people will edit pages, and when you want to start quickly on a modest budget. A large ecosystem of themes and plugins means a lot is already solved.

A custom build tends to fit when you need something the templates do not do well: an unusual workflow, tight integration with other systems, a particular level of speed, or full control of how your data is handled. You pay more at the start and get exactly what you asked for.

A few questions help decide:

Who will update the site, and how often? Frequent updates by non-technical people favor a system built for editing.

What happens if you outgrow it? Ask how hard it would be to add features or move away later.

What will it cost to keep running? Plugins, updates, security and hosting all count, not just the first build.

How important is speed and polish? A bespoke design can be lighter and more distinctive, but it takes more time.

Often the best answer is somewhere in between: a simple foundation with custom pieces only where they earn their place. If you are unsure, tell us what you are trying to achieve and we will give you a straight recommendation, even if it is not the bigger project.`,
  },
  {
    title: 'What a website project involves, start to finish',
    slug: 'what-a-website-project-involves',
    excerpt: 'Four stages, what happens in each, and what we need from you along the way.',
    body: `If you have never commissioned a website, it can feel like a black box. Here is how a project runs, and where you come in.

Discover. We start with your goals, your audience and your constraints. What should the site help people do? Who is it for? What exists already? We agree on scope and a plan before anything is designed. You bring your goals, any existing material, and honest opinions about what you like.

Design. Layouts, type and color, shown as a clickable prototype before any code is written, so you can react to something real. We refine it with your feedback. You bring decisions and, ideally, one person who can give us a single set of comments.

Build. We turn the approved design into a fast, accessible site, with a secure backend and an admin so you can edit content yourself. You bring the final text and images, and time to test as we go.

Launch. We deploy, test across devices, and check that every form and link works. After launch we stay on hand for fixes and improvements, because a website is never really finished.

The projects that go best are the ones where goals are clear early and feedback is quick. If you would like to talk through what yours would involve, book a demo and we will map it out together.`,
  },
  {
    title: 'Why we show our work in a demo, not a gallery',
    slug: 'why-we-show-our-work-in-a-demo',
    excerpt: 'A screenshot cannot tell you whether a project fits yours. A conversation can.',
    body: `You will notice that our work page shows only part of the picture. Some projects are marked as concept builds, and some are private. That is deliberate, and here is why.

Context matters more than screenshots. A beautiful page tells you very little about the problem it solved. In a demo we can explain what the goal was, what we chose and what we left out, and then talk about how that applies to you.

Privacy matters. Work built for other people belongs partly to them. Where a client prefers to stay private, we respect that, and a walkthrough lets us show what we did without exposing anyone.

Honesty matters. Where a project is a concept we built to explore an idea, we say so. We would rather you know exactly what you are looking at.

A demo is also simply a better way to start. It is a short, relaxed conversation about what you want to build, with real examples next to it. There is no pressure and no obligation.

If that sounds useful, pick a time on the booking page and we will take you through the work that is most relevant to you.`,
  },
];

let added = 0;
for (const [i, p] of posts.entries()) {
  const r = await db.run(
    "INSERT OR IGNORE INTO posts (title, slug, excerpt, body, published, created_at) VALUES (?, ?, ?, ?, 1, datetime('now', ?))",
    [p.title, p.slug, p.excerpt, p.body, `-${(posts.length - i) * 2} days`]
  );
  added += r.changes;
}
console.log(`Added ${added} new post(s). Skipped ${posts.length - added} that already existed.`);
console.log(`The Journal now has ${(await db.get('SELECT COUNT(*) AS n FROM posts WHERE published = 1')).n} published post(s).`);
