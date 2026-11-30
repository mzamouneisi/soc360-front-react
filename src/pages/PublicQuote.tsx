import { PublicBillingDocument } from '../components/PublicBillingDocument'

/** Page publique d'un devis : code d'accès, récapitulatif, validation / rejet. */
export function PublicQuote() {
  return (
    <PublicBillingDocument
      idPrefix="PublicQuote"
      kind="QUOTE"
      accessTitle="Accès au devis"
    />
  )
}
