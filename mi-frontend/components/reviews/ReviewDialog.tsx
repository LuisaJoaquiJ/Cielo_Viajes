'use client'

import { useEffect, useRef } from 'react'

export function ReviewDialog({
  open,
  onClose,
  titleId,
  children,
}: {
  open: boolean
  onClose: () => void
  titleId: string
  children: React.ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (!dialog.open) dialog.showModal()
      return
    }

    if (dialog.open) dialog.close()
  }, [open])

  function finishClose() {
    onClose()
    window.requestAnimationFrame(() => openerRef.current?.focus())
  }

  return (
    <dialog
      ref={dialogRef}
      className="cv-review-dialog"
      aria-labelledby={titleId}
      onClose={finishClose}
      onClick={(event) => {
        const dialog = dialogRef.current
        if (!dialog) return
        const rect = dialog.getBoundingClientRect()
        const inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        if (!inside) finishClose()
      }}
    >
      <div className="cv-review-dialog-panel">
        <button type="button" className="cv-review-dialog-close" onClick={finishClose} aria-label="Cerrar">
          ×
        </button>
        {children}
      </div>
    </dialog>
  )
}
