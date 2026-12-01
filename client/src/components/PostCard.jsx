import { Link } from 'react-router-dom';
import Cover from './Cover.jsx';

export default function PostCard({ post, featured = false }) {
  const mins = Math.max(1, Math.round((post.words || 0) / 220));
  const date = new Date(post.created_at + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <Link to={`/journal/${post.slug}`} className={`post-card${featured ? ' featured' : ''}`}>
      <Cover project={{ slug: post.slug, title: post.title, image: post.cover_image }} />
      <div className="post-meta">
        <span className="post-cat">{post.category || 'General'}</span>
        <h3>{post.title}</h3>
        <p>{post.excerpt}</p>
        <span className="post-info"><span>{date}</span><span>{mins} min read</span></span>
      </div>
    </Link>
  );
}
