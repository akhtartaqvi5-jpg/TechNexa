import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'

export type DropdownItem = {
  label: string
  to?: string
  onClick?: () => void
  tone?: 'default' | 'danger'
}

type DropdownMenuProps = {
  label: string
  trigger: ReactNode
  items: DropdownItem[]
  align?: 'left' | 'right'
  className?: string
}

export default function DropdownMenu({
  label,
  trigger,
  items,
  align = 'right',
  className = '',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<Array<HTMLElement | null>>([])
  const focusFirstRef = useRef(false)

  const close = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) {
      triggerRef.current?.focus()
    }
  }

  useEffect(() => {
    if (!open) {
      return
    }

    if (focusFirstRef.current) {
      focusFirstRef.current = false
      itemRefs.current[0]?.focus()
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close(true)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const focusItem = (index: number) => {
    const count = items.length
    if (count === 0) {
      return
    }
    const next = (index + count) % count
    itemRefs.current[next]?.focus()
  }

  const handleItemKeyDown = (
    event: KeyboardEvent<HTMLElement>,
    index: number,
  ) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusItem(index + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      focusItem(index - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusItem(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusItem(items.length - 1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close(true)
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          focusFirstRef.current = false
          setOpen((value) => !value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            focusFirstRef.current = true
            setOpen(true)
          }
        }}
        className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-ink transition-colors hover:text-brand-strong"
      >
        {trigger}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className={`absolute z-50 mt-2 min-w-52 overflow-hidden rounded-xl border border-border bg-surface py-1.5 shadow-raised ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item, index) => {
            const itemClasses = `flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors focus:bg-surface-muted focus:outline-none ${
              item.tone === 'danger'
                ? 'text-danger hover:bg-danger-soft'
                : 'text-ink hover:bg-surface-muted'
            }`

            if (item.to) {
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  role="menuitem"
                  ref={(node) => {
                    itemRefs.current[index] = node
                  }}
                  tabIndex={-1}
                  onKeyDown={(event) => handleItemKeyDown(event, index)}
                  onClick={() => {
                    setOpen(false)
                    item.onClick?.()
                  }}
                  className={itemClasses}
                >
                  {item.label}
                </Link>
              )
            }

            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                ref={(node) => {
                  itemRefs.current[index] = node
                }}
                tabIndex={-1}
                onKeyDown={(event) => handleItemKeyDown(event, index)}
                onClick={() => {
                  setOpen(false)
                  item.onClick?.()
                }}
                className={itemClasses}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
