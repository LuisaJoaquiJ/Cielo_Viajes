'use client'

import { useState } from 'react'
import { PublicReviewList } from './PublicReviewList'
import { ReviewForm } from './ReviewForm'

const css = `
.cv-reviews{padding:96px 48px;border-top:1px solid rgba(189,244,255,.08)}
.cv-reviews-inner{max-width:1280px;margin:0 auto}
.cv-reviews-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr);gap:28px;align-items:start}
.cv-review-list{display:flex;flex-direction:column;gap:16px}
.cv-review-card{
  position:relative;border:1px solid rgba(189,244,255,.12);border-radius:24px;padding:22px;
  background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.02));
  box-shadow:0 18px 50px rgba(0,0,0,.18);
}
.cv-review-input{
  width:100%;box-sizing:border-box;border-radius:14px;border:1px solid rgba(255,255,255,.14);
  background:rgba(0,0,0,.28);color:white;padding:12px 14px;font:inherit;font-size:15px;font-weight:500;
}
.cv-review-input:focus{outline:none;border-color:rgba(0,229,255,.7);box-shadow:0 0 0 4px rgba(0,229,255,.12)}
.cv-review-input::placeholder{color:rgba(255,255,255,.32)}
textarea.cv-review-input{resize:vertical;min-height:120px}
.cv-review-previews,.cv-review-photos{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.cv-review-previews img,.cv-review-photos img{
  width:92px;height:92px;object-fit:cover;border-radius:14px;border:1px solid rgba(255,255,255,.12);display:block;
}
@media (max-width:900px){
  .cv-reviews{padding:72px 20px}
  .cv-reviews-grid{grid-template-columns:1fr}
}
`

export function HomeReviewsSection() {
  const [reloadKey, setReloadKey] = useState(0)

  return (
    <section id="opiniones" className="cv-reviews" aria-labelledby="opiniones-titulo">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="cv-reviews-inner">
        <p className="section-kicker" style={{ color: '#00E5FF', fontSize: 11, fontWeight: 800, letterSpacing: '0.22em' }}>
          OPINIONES
        </p>
        <h2 id="opiniones-titulo" className="cv-d" style={{ color: 'white', fontSize: 'clamp(32px,4vw,52px)', margin: '16px 0 10px' }}>
          Lo que cuentan quienes ya viajaron
        </h2>
        <p style={{ color: 'rgba(255,255,255,.5)', maxWidth: 640, lineHeight: 1.7, marginTop: 0 }}>
          Comparte tu experiencia. Nos ayuda a cuidar cada detalle del siguiente viaje.
        </p>
        <div className="cv-reviews-grid">
          <PublicReviewList reloadKey={reloadKey} />
          <ReviewForm onSubmitted={() => setReloadKey((value) => value + 1)} />
        </div>
      </div>
    </section>
  )
}
