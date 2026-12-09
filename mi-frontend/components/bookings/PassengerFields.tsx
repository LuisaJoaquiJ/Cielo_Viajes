'use client'

import type { PassengerType } from '@/types'

export interface DraftPassenger {
  firstName: string
  lastName: string
  documentType: string
  documentNumber: string
  birthDate: string
  type: PassengerType
  phone: string
  email: string
}

export const DOCUMENT_TYPES = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'PA', label: 'Pasaporte' },
  { value: 'TI', label: 'Tarjeta de identidad' },
]

const inputClass =
  'w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5 font-body text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/50'

export default function PassengerFields({
  passenger,
  index,
  onChange,
}: {
  passenger: DraftPassenger
  index: number
  onChange: (field: keyof DraftPassenger, value: string) => void
}) {
  const holder = index === 0
  return (
    <fieldset className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
      <legend className="px-1 font-body text-sm font-semibold text-white">
        {holder ? 'Titular de la reserva' : `Pasajero ${index + 1}`}
        <span className="ml-2 font-normal text-slate-400">
          {passenger.type === 'CHILD' ? 'Niño' : passenger.type === 'INFANT' ? 'Infante' : 'Adulto'}
        </span>
      </legend>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Nombre">
          <input className={inputClass} value={passenger.firstName} onChange={(event) => onChange('firstName', event.target.value)} autoComplete="given-name" />
        </Field>
        <Field label="Apellido">
          <input className={inputClass} value={passenger.lastName} onChange={(event) => onChange('lastName', event.target.value)} autoComplete="family-name" />
        </Field>
        <Field label="Tipo de documento">
          <select className={inputClass} value={passenger.documentType} onChange={(event) => onChange('documentType', event.target.value)}>
            {DOCUMENT_TYPES.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Número de documento">
          <input className={inputClass} value={passenger.documentNumber} onChange={(event) => onChange('documentNumber', event.target.value)} inputMode="text" autoComplete="off" />
        </Field>
        <Field label="Fecha de nacimiento">
          <input type="date" className={inputClass} value={passenger.birthDate} onChange={(event) => onChange('birthDate', event.target.value)} />
        </Field>
        <Field label={holder ? 'Teléfono' : 'Teléfono (opcional)'}>
          <input className={inputClass} value={passenger.phone} onChange={(event) => onChange('phone', event.target.value)} autoComplete="tel" placeholder="+57 300 000 0000" />
        </Field>
        <Field label={holder ? 'Correo' : 'Correo (opcional)'} className="sm:col-span-2">
          <input type="email" className={inputClass} value={passenger.email} onChange={(event) => onChange('email', event.target.value)} autoComplete="email" />
        </Field>
      </div>
    </fieldset>
  )
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block font-body text-xs text-slate-400">{label}</span>
      {children}
    </label>
  )
}
