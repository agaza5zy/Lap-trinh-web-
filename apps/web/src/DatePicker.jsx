import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { DayPicker } from 'react-day-picker'
import { vi } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
const local = (date) => new Date(date + 'T12:00:00')
const iso = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
export default function DatePicker({ title, value, min, max, choose, close }) {
  const dialog = useRef(null)
  useEffect(() => {
    const modal = dialog.current
    modal.showModal()
    return () => modal.close()
  }, [])
  return createPortal(
    <dialog aria-label={title} ref={dialog} className="reauth chooseDate" onCancel={close}>
      <div className="heading">
        <h3>{title}</h3>
        <button className="icon" onClick={close}>
          Đóng
        </button>
      </div>
      <DayPicker
        locale={vi}
        mode="single"
        required
        defaultMonth={local(value)}
        selected={local(value)}
        startMonth={local(min)}
        endMonth={local(max)}
        disabled={[{ before: local(min) }, { after: local(max) }]}
        onSelect={(d) => {
          if (d) {
            choose(iso(d))
            close()
          }
        }}
      />
    </dialog>,
    document.body,
  )
}
