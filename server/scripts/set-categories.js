// Gives the starter posts a category (only where none is set yet).
// Run from the server folder:  node --env-file=.env scripts/set-categories.js
import db from '../src/db.js';

const cats = {
  'booking-chat-analytics-without-the-bloat': 'Behind the scenes',
  'seven-things-to-fix-before-you-launch': 'Guides',
  'wordpress-or-custom-build': 'Guides',
  'what-a-website-project-involves': 'Process',
  'why-we-show-our-work-in-a-demo': 'Studio',
  'what-expertise-actually-looks-like': 'Insights',
};
const set = db.prepare("UPDATE posts SET category = ? WHERE slug = ? AND category = ''");
let n = 0;
for (const [slug, cat] of Object.entries(cats)) n += set.run(cat, slug).changes;
console.log(`Set a category on ${n} post(s). Change any of them in the admin.`);
