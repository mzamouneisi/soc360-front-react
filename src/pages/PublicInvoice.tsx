import { PublicBillingDocument } from '../components/PublicBillingDocument'

/** Page publique d'une facture : code d'accès, récapitulatif, validation / rejet / paiement. */
export function PublicInvoice() {
  return (
    <PublicBillingDocument
      idPrefix="PublicInvoice"
      kind="INVOICE"
      accessTitle="Accès à la facture"
    />
  )
}
