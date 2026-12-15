import React from 'react';

/** Grey placeholder rows while Firestore / the server answers (instead of a bare "Loading…"). */
export default function Skeleton({ rows = 4, card = false }) {
  return (
    <div className={card ? 'sk-cards' : 'sk-rows'} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="sk-line" style={{ opacity: 1 - i * 0.12 }} />)}
    </div>
  );
}
