import { assetUrl } from '../lib/api.js';

// A real image when one is set; otherwise a colour field generated from the name, so every card looks distinct.
export default function Cover({ project, large = false }) {
  if (project.image) {
    return (
      <div className={`cover cover-photo${large ? ' cover-lg' : ''}`}>
        <img src={assetUrl(project.image)} alt="" loading="lazy" />
      </div>
    );
  }
  const seed = project.slug || project.title || '';
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return (
    <div className={`cover${large ? ' cover-lg' : ''}`} style={{ '--h': h }} aria-hidden="true">
      <span className="cover-mark">{(project.title || '?').charAt(0)}</span>
    </div>
  );
}
