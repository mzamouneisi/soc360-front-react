import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ReadOnlyGuard } from './ReadOnlyGuard'
import type { UserDto } from '../api/types'

const { userMock, infoMock } = vi.hoisted(() => ({
  userMock: { value: null as unknown as UserDto },
  infoMock: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: userMock.value }),
}))

vi.mock('../components/dialog', () => ({
  dialog: { info: infoMock },
}))

afterEach(() => vi.clearAllMocks())

describe('ReadOnlyGuard', () => {
  it('bloque les boutons de modification mais autorise download/export', () => {
    userMock.value = {
      id: 1, role: 'CONSULTANT', licenseReadOnly: true, licenseAccessEndDate: '2026-12-31',
    } as UserDto
    const save = vi.fn()
    const exportClick = vi.fn()
    render(
      <div>
        <ReadOnlyGuard />
        <button id="page.save" onClick={save}>Enregistrer</button>
        <button id="License.export.button" data-readonly-allow="true" onClick={exportClick}>Télécharger</button>
      </div>,
    )
    fireEvent.click(document.getElementById('page.save') as HTMLButtonElement)
    expect(save).not.toHaveBeenCalled()
    expect(infoMock).toHaveBeenCalled()
    fireEvent.click(document.getElementById('License.export.button') as HTMLButtonElement)
    expect(exportClick).toHaveBeenCalled()
  })

  it('ne bloque rien quand licence normale', () => {
    userMock.value = { id: 1, role: 'CONSULTANT', licenseReadOnly: false } as UserDto
    const save = vi.fn()
    render(
      <div>
        <ReadOnlyGuard />
        <button id="page.save" onClick={save}>Enregistrer</button>
      </div>,
    )
    fireEvent.click(document.getElementById('page.save') as HTMLButtonElement)
    expect(save).toHaveBeenCalled()
  })
})
