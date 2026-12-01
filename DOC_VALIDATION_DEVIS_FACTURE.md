# Validation des devis et factures par le client

Ce document décrit le mécanisme de validation / rejet / paiement d'un devis ou d'une facture
par le client, tel qu'implémenté (option A retenue : lien unique, courte durée, sans code
statique).

## 1. Objectif

Permettre au client de :

- consulter un devis ou une facture depuis un lien reçu par email ;
- **valider** ou **rejeter** le document (rejet avec commentaire obligatoire) ;
- **payer** une facture après validation ;
- télécharger le PDF.

Le tout sans créer de compte, avec un niveau de sécurité supérieur à l'ancien couple
« lien + code statique ».

## 2. Principe retenu (option A)

1. Lors de l'envoi, le serveur génère un **jeton secret de 256 bits** (32 octets aléatoires,
   encodé Base64 URL, ~43 caractères) et l'insère dans le lien envoyé au client.
2. Le lien est **valable 7 jours**.
3. La page publique s'ouvre **directement avec le lien** : plus de code à saisir.
4. La **décision** (valider ou rejeter) est **à usage unique** : une fois prise, le jeton est
   marqué comme consommé et ne permet plus de prendre une autre décision.
5. La consultation et le téléchargement du PDF restent possibles jusqu'à l'expiration du lien,
   même après la décision (le PDF est ainsi « séparé » de la décision).
6. Pour une facture : après validation, le même lien permet le **paiement** de la facture
   validée (étape finale). Après paiement, plus aucune action n'est possible.

### Pourquoi pas le flux en deux liens ?

Le flux « 1er lien à usage unique pour vérifier l'email, puis 2e lien valable 30 jours »
n'apporte pas de second facteur réel : les deux liens arrivent dans la même boîte mail, et le
2e lien longue durée redevient le point faible. L'option A supprime cette exposition.

## 3. Cycle de vie du jeton

| Étape | État | Action possible |
|---|---|---|
| Envoi du document | jeton généré, expiration = maintenant + 7 jours | consultation, PDF, décision |
| Décision validée | `public_token_used_at` renseigné | consultation, PDF ; paiement si facture validée |
| Décision rejetée | `public_token_used_at` renseigné | consultation, PDF ; plus de décision |
| Facture payée | statut `PAID` | consultation, PDF |
| Expiration (> 7 jours) | jeton refusé | aucune action (HTTP 401 « Lien expiré ») |

Le jeton est renouvelé / son expiration recalculée à l'envoi. Un lien expiré ne peut plus être
utilisé ; il faut un nouvel envoi.

## 4. Statuts et effets

| Action | Statut résultant | Effets |
|---|---|---|
| Validation devis | `VALIDATED` + `validated = true` | devis figé, facture générable ; email de confirmation au client + notification aux responsables |
| Validation facture | `VALIDATED` | paiement possible ; emails client + responsables |
| Rejet | `REJECTED` | commentaire obligatoire enregistré (`rejection_comment`, `rejected_at`) ; emails client + responsables |
| Paiement | `PAID` | facture réglée ; étape terminale |
| Consultation / PDF | inchangé | accessible tant que le lien n'est pas expiré |

Chaque action est historisée dans le document (`billing_document_history`) avec l'acteur
`CLIENT`.

## 5. API publique

Toutes les routes sont sous `/api/public/billing` et ne nécessitent pas d'authentification :
le jeton du lien est le secret.

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/{token}` | Récapitulatif du devis/facture |
| `GET` | `/{token}/pdf` | PDF |
| `POST` | `/{token}/validate` | Validation (usage unique) |
| `POST` | `/{token}/reject` | Rejet avec `{ "comment": "..." }` (usage unique) |
| `POST` | `/{token}/pay` | Paiement d'une facture validée |

Erreurs principales :

- `401` : lien expiré ou jeton inconnu ;
- `400` : commentaire de rejet manquant, décision déjà prise, facture non validée avant
  paiement, etc. ;
- `404` : document introuvable.

## 6. Modèle de données

- `billing_document.public_token` : jeton secret (VARCHAR 64) ;
- `billing_document.public_token_expires_at` : expiration (migration `V246`) ;
- `billing_document.public_token_used_at` : date de consommation de la décision
  (migration `V247`) ;
- `billing_document.public_access_code` : ancien code statique, conservé mais **inutilisé**.

## 7. Frontend

- Routes publiques : `/devis-public/:token` et `/facture-publique/:token`.
- Le composant `PublicBillingDocument` charge directement le document avec le jeton.
- Boutons affichés selon le statut :
  - **Valider** et **Rejeter** tant qu'aucune décision n'est prise ;
  - **Rejeter** masqué une fois le document validé ;
  - **Valider** masqué une fois le document rejeté (lien à usage unique) ;
  - **Payer la facture** quand la facture est validée ;
  - **Télécharger le PDF** toujours accessible jusqu'à expiration.
- Après une action, le statut et les messages sont mis à jour sans rechargement.

## 8. Sécurité

- Jeton aléatoire de **256 bits** : force brute infaisable.
- **Expiration 7 jours** et **usage unique** pour la décision.
- Plus de code statique transmis dans l'email : le lien lui-même est le secret.
- Le jeton doit être transmis sur **HTTPS**.
- À ne pas journaliser (URL, logs d'accès, Referer) ; éviter les liens dans des pages tierces.
- Le PDF et la consultation restent accessibles jusqu'à l'expiration, y compris après décision.

### Améliorations possibles

- Stocker uniquement un **hash** du jeton en base (aujourd'hui le jeton est stocké en clair) ;
- **OTP dynamique** envoyé à la demande sur l'email du client (double facteur) ;
- portail client authentifié (compte + mot de passe / OTP) ;
- jetons d'action **par opération** (validation, rejet, paiement) avec nonce et révocation ;
- rate limiting et alerting sur les tentatives invalides.

## 9. Limites connues

- Après un rejet, le même lien ne permet plus de valider (usage unique). Un changement de
  décision nécessite un nouvel envoi / un nouveau lien.
- Pour une facture validée, le paiement réutilise le même lien tant qu'il n'a pas expiré ; il
  s'agit de l'étape finale du parcours, pas d'une nouvelle décision.
- Les liens sont envoyés à l'adresse email de contact du client ; si elle est absente, l'envoi
  est refusé.

## 10. Tests

- Backend (`BillingServiceTest`) :
  - lien expiré refusé ;
  - validation unique (2e validation refusée) ;
  - rejet unique (2e décision refusée) ;
  - consultation / PDF toujours accessibles après décision ;
  - validation puis paiement d'une facture ;
  - emails client + responsables après décision.
- Frontend (`PublicQuote.test.tsx`, `PublicInvoice.test.tsx`) :
  - chargement direct par le lien ;
  - erreur si lien invalide/expiré ;
  - validation, rejet avec commentaire, paiement ;
  - téléchargement du PDF.
