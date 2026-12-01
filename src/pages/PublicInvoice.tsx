import { PublicBillingDocument } from '../components/PublicBillingDocument'

/** Page publique d'une facture : lien sécurisé, récapitulatif, validation / rejet / paiement. */
export function PublicInvoice() {
  return (
    <PublicBillingDocument
      idPrefix="PublicInvoice"
      kind="INVOICE"
      accessTitle="Accès à la facture"
    />
  )
}
