import { PublicBillingDocument } from '../components/PublicBillingDocument'

/** Page publique d'un devis : lien sécurisé, récapitulatif, validation / rejet. */
export function PublicQuote() {
  return (
    <PublicBillingDocument
      idPrefix="PublicQuote"
      kind="QUOTE"
      accessTitle="Accès au devis"
    />
  )
}
