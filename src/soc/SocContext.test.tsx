import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { SocProvider, useSoc } from './SocContext'

const { mySocsMock } = vi.hoisted(() => ({
  mySocsMock: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, role: 'RESPONSIBLE_SOC', socId: 10 },
    refreshMe: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('../api/auth', () => ({
  authApi: {
    mySocs: mySocsMock,
    addSoc: vi.fn(),
    setFavoriteSoc: vi.fn(),
  },
}))

function Probe() {
  const { selectedSocId } = useSoc()
  return <span id="selected">{selectedSocId ?? 'none'}</span>
}

afterEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('SocContext', () => {
  it('conserve la société sélectionnée (stockée) plutôt que de revenir à la favorite', async () => {
    localStorage.setItem('soc360.selectedSocId', '20')
    mySocsMock.mockResolvedValue([
      { id: 10, name: 'Ancienne societe' },
      { id: 20, name: 'Nouvelle societe' },
    ])

    render(
      <SocProvider>
        <Probe />
      </SocProvider>,
    )

    await waitFor(() => expect(document.getElementById('selected')).toHaveTextContent('20'))
  })
})
