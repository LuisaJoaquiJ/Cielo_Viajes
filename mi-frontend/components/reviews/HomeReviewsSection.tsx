'use client'

import { useEffect, useState } from 'react'
import { reviewsApi } from '@/lib/api'
import type { ReviewSummary } from '@/types'
import { PublicReviewList } from './PublicReviewList'
import { ReviewDialog } from './ReviewDialog'
import { ReviewForm } from './ReviewForm'
import { StarRating } from './StarRating'

const css = `
.cv-reviews{padding:96px 48px;border-top:1px solid rgba(189,244,255,.08);background:#050711}
.cv-reviews-inner{max-width:1120px;margin:0 auto}
.cv-reviews-head{display:flex;justify-content:space-between;align-items:flex-end;gap:28px;flex-wrap:wrap;margin-bottom:8px}
.cv-review-kicker{color:#00E5FF;font-size:11px;font-weight:800;letter-spacing:.22em;margin:0 0 12px}
.cv-review-heading{color:#fff;font-size:clamp(36px,4.4vw,58px);line-height:.95;font-weight:700;margin:0}
.cv-review-summary{display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:140px}
.cv-review-summary strong{font-family:'Cormorant Garamond',Georgia,serif;font-size:56px;line-height:.85;color:#fff;font-weight:700}
.cv-review-summary span{color:rgba(245,241,232,.62);font-size:13px;font-weight:700;letter-spacing:.04em}
.cv-review-carousel{position:relative;margin-top:28px}
.cv-review-carousel.is-paged{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;column-gap:10px;align-items:center}
.cv-review-carousel.is-paged .cv-review-track{grid-column:2;grid-row:1}
.cv-review-carousel.is-paged .is-prev{grid-column:1;grid-row:1}
.cv-review-carousel.is-paged .is-next{grid-column:3;grid-row:1}
.cv-review-carousel.is-paged .cv-review-dots{grid-column:1 / -1}
.cv-review-track{display:flex;gap:18px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;scrollbar-width:none;padding:8px 0 12px}
.cv-review-track::-webkit-scrollbar{display:none}
.cv-review-track:focus-visible{outline:2px solid #00E5FF;outline-offset:4px;border-radius:18px}
.cv-review-slide{scroll-snap-align:start;min-width:0}
.cv-review-track.is-carousel .cv-review-slide{flex:0 0 calc((100% - 18px) / 2)}
.cv-review-track.is-pair .cv-review-slide{flex:1 1 0}
.cv-review-track.is-single,.cv-review-track.is-pair{overflow:visible;scroll-snap-type:none}
.cv-review-track.is-single{justify-content:center}
.cv-review-track.is-single .cv-review-slide{flex:0 1 560px;width:100%}
.cv-review-card{
  height:100%;box-sizing:border-box;border:1px solid rgba(189,244,255,.14);border-radius:28px;padding:22px;
  background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02));
  box-shadow:0 18px 50px rgba(0,0,0,.22);
}
.cv-review-skeleton{min-height:220px;opacity:.45}
.cv-review-card-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.cv-review-person{display:flex;gap:12px;align-items:center;min-width:0}
.cv-review-person strong{display:block;color:#fff;font-size:16px}
.cv-review-person span{display:block;color:rgba(245,241,232,.45);font-size:12px;margin-top:2px}
.cv-review-avatar{
  width:46px;height:46px;border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;
  background:linear-gradient(135deg,#00E5FF,#008CFF);color:#03111A;font-weight:800;font-size:18px;
}
.cv-review-title{color:#fff;font-size:26px;margin:14px 0 0;font-weight:700}
.cv-review-comment{
  color:rgba(245,241,232,.78);line-height:1.65;margin:14px 0 0;
  display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;
}
.cv-review-empty-title{color:#fff;font-size:32px;margin:0 0 8px;font-weight:700}
.cv-review-empty{color:rgba(245,241,232,.68);line-height:1.7;margin:0}
.cv-review-photos{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.cv-review-photos img{width:72px;height:72px;object-fit:cover;border-radius:14px;border:1px solid rgba(255,255,255,.12);display:block}
.cv-review-arrow{
  width:44px;height:44px;border-radius:50%;justify-self:center;
  border:1px solid rgba(0,229,255,.4);background:rgba(5,7,17,.88);color:#00E5FF;
  display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;
}
.cv-review-arrow:disabled{opacity:.35;cursor:default}
.cv-review-dots{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.cv-review-dots button{width:8px;height:8px;border:0;border-radius:99px;padding:0;background:rgba(255,255,255,.28);cursor:pointer}
.cv-review-dots button[aria-selected="true"]{width:22px;background:#00E5FF}
.cv-review-cta{display:flex;justify-content:center;margin-top:28px}
.cv-review-form{position:relative}
.cv-review-input{
  width:100%;box-sizing:border-box;border-radius:14px;border:1px solid rgba(255,255,255,.14);
  background:rgba(5,7,17,.55);color:#fff;padding:12px 14px;font:inherit;font-size:15px;font-weight:500;
}
.cv-review-input:focus{outline:none;border-color:rgba(0,229,255,.7);box-shadow:0 0 0 4px rgba(0,229,255,.12)}
.cv-review-input::placeholder{color:rgba(255,255,255,.32)}
textarea.cv-review-input{resize:vertical;min-height:120px}
.cv-review-stars{display:inline-flex;gap:6px}
.cv-review-stars button{
  width:52px;height:52px;border-radius:16px;border:1px solid rgba(255,212,126,.28);
  background:rgba(255,255,255,.04);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;
}
.cv-review-stars-lg{gap:10px}
.cv-review-stars-lg button{width:64px;height:64px;border-radius:18px}
.cv-review-stars button[aria-checked="true"]{background:rgba(255,212,126,.16);border-color:rgba(255,212,126,.75)}
.cv-review-drop{
  position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;
  min-height:128px;border-radius:18px;border:1.5px dashed rgba(0,229,255,.45);background:rgba(0,229,255,.04);
  padding:18px;cursor:pointer;color:rgba(245,241,232,.72);
}
.cv-review-drop strong{color:#fff;font-size:16px}
.cv-review-drop span{font-size:13px;font-weight:500}
.cv-review-drop.is-over{background:rgba(0,229,255,.12);border-color:#00E5FF}
.cv-review-file{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.cv-review-previews{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.cv-review-previews img{width:92px;height:92px;object-fit:cover;border-radius:14px;border:1px solid rgba(255,255,255,.12);display:block}
.cv-review-dialog{
  position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
  width:min(560px,calc(100vw - 28px));max-height:min(88vh,860px);margin:0;padding:0;border:1px solid rgba(189,244,255,.16);
  border-radius:28px;background:#07101d;color:#F5F1E8;box-shadow:0 30px 90px rgba(0,0,0,.5);
}
.cv-review-dialog::backdrop{background:rgba(5,7,17,.74);backdrop-filter:blur(8px)}
.cv-review-dialog-panel{position:relative;padding:28px 22px 22px;max-height:min(88vh,860px);overflow:auto}
.cv-review-dialog-close{
  position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.14);
  background:rgba(255,255,255,.04);color:#fff;font-size:22px;line-height:1;cursor:pointer;
}
@media (max-width:760px){
  .cv-reviews{padding:72px 16px}
  .cv-review-summary{align-items:flex-start}
  .cv-review-track.is-carousel .cv-review-slide{flex:0 0 86%}
  .cv-review-stars-lg button{width:56px;height:56px}
}
@media (prefers-reduced-motion: reduce){
  .cv-review-track{scroll-behavior:auto}
}
`

export function HomeReviewsSection() {
  const [reloadKey, setReloadKey] = useState(0)
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [summary, setSummary] = useState<ReviewSummary | null>(null)

  useEffect(() => {
    let active = true
    reviewsApi.publicSummary()
      .then((data) => {
        if (active) setSummary(data)
      })
      .catch(() => {
        if (active) setSummary(null)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const count = summary?.count ?? 0
  const average = summary?.average

  return (
    <section id="opiniones" className="cv-reviews" aria-labelledby="opiniones-titulo">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="cv-reviews-inner">
        <div className="cv-reviews-head reveal" style={{ '--reveal-delay': '0ms' } as React.CSSProperties}>
          <div>
            <p className="cv-review-kicker">OPINIONES</p>
            <h2 id="opiniones-titulo" className="cv-d cv-review-heading">
              Lo que cuentan quienes ya viajaron
            </h2>
          </div>
          {count > 0 && average != null && (
            <div className="cv-review-summary">
              <StarRating value={Math.round(average)} />
              <strong>{formatAverage(average)}</strong>
              <span>{count === 1 ? '1 opinión' : `${count} opiniones`}</span>
            </div>
          )}
        </div>

        <PublicReviewList reloadKey={reloadKey} paused={open} />

        <div className="cv-review-cta reveal" style={{ '--reveal-delay': '240ms' } as React.CSSProperties}>
          <button
            type="button"
            className="btn-p"
            onClick={() => {
              setFormKey((value) => value + 1)
              setOpen(true)
            }}
          >
            Dejar mi opinión
          </button>
        </div>
      </div>

      <ReviewDialog open={open} onClose={() => setOpen(false)} titleId="review-dialog-title">
        <ReviewForm key={formKey} onSubmitted={() => setReloadKey((value) => value + 1)} />
      </ReviewDialog>
    </section>
  )
}

function formatAverage(value: number) {
  return value.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
