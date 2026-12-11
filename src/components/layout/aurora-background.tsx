/**
 * Fond animé « aurore » : trois halos flous qui dérivent lentement derrière l'application.
 * Purement décoratif (aria-hidden) et désactivé automatiquement si l'utilisateur réduit les animations.
 */
export function AuroraBackground() {
  return (
    <div className="aurora" aria-hidden>
      <span className="aurora-blob aurora-blob--1" />
      <span className="aurora-blob aurora-blob--2" />
      <span className="aurora-blob aurora-blob--3" />
      <span className="aurora-grid" />
    </div>
  );
}
