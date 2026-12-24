import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { fireEvent } from '@testing-library/react'
import { NotificationBell } from './NotificationBell'

const { unreadCountMock, myNotificationsMock, markReadMock } = vi.hoisted(() => ({
  unreadCountMock: vi.fn(),
  myNotificationsMock: vi.fn(),
  markReadMock: vi.fn(),
}))

vi.mock('../api/notifications', () => ({
  notificationsApi: {
    unreadCount: unreadCountMock,
    myNotifications: myNotificationsMock,
    markRead: markReadMock,
    markAllRead: vi.fn(),
  },
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 3 }, initializing: false }),
}))

vi.mock('../i18n/translate', () => ({
  tr: (key: string) => key,
}))

afterEach(() => {
  vi.clearAllMocks()
})

function renderBell() {
  return render(
    <MemoryRouter>
      <NotificationBell />
    </MemoryRouter>,
  )
}

describe('NotificationBell', () => {
  it('active le rafraîchissement automatique par défaut', async () => {
    unreadCountMock.mockResolvedValue(0)
    renderBell()

    const checkbox = await screen.findByTitle(
      'NotificationBell.activer.le.rafraichissement.automatique.des.notifications',
    )
    expect(checkbox).toBeChecked()
    await waitFor(() => expect(unreadCountMock).toHaveBeenCalled())
  })

  it('rafraîchit le compteur au retour de focus', async () => {
    unreadCountMock.mockResolvedValue(1)
    renderBell()

    await waitFor(() => expect(unreadCountMock).toHaveBeenCalledTimes(1))
    window.dispatchEvent(new Event('focus'))
    await waitFor(() => expect(unreadCountMock.mock.calls.length).toBeGreaterThan(1))
  })
})

function LocationProbe() {
  const location = useLocation()
  return <span id="location">{location.pathname + location.search}</span>
}

describe('NotificationBell — navigation vers le document', () => {
  it('marque la notification lue et ouvre le document concerné', async () => {
    unreadCountMock.mockResolvedValue(1)
    myNotificationsMock.mockResolvedValue({
      items: [{
        id: 5,
        title: 'Devis validé par le client',
        body: 'Le client X a validé le devis Q-1.',
        type: 'SUCCESS',
        read: false,
        link: '/devis-factures?documentId=9',
        createdAt: '2026-12-23T10:00:00Z',
      }],
      total: 1,
      page: 0,
      size: 10,
      totalPages: 1,
    })
    markReadMock.mockResolvedValue({})

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="*" element={<><NotificationBell /><LocationProbe /></>} />
        </Routes>
      </MemoryRouter>,
    )

    const bell = await screen.findByTitle('NotificationBell.notifications')
    fireEvent.click(bell)
    const item = await waitFor(() => {
      const el = document.getElementById('NotificationBell.item.5')
      if (!el) throw new Error('notification absente')
      return el
    })
    expect(document.getElementById('NotificationBell.item.5.unread')).not.toBeNull()
    fireEvent.click(item)

    await waitFor(() => expect(markReadMock).toHaveBeenCalledWith(5))
    await waitFor(() => expect(document.getElementById('location')).toHaveTextContent('/devis-factures?documentId=9'))
  })
})
