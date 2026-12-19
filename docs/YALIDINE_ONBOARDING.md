# Yalidine merchant onboarding and test access

Research for [issue #14](https://github.com/titaosahraoui/havesst/issues/14), checked on 2026-12-19. The owner confirms that HOVEST dispatches from Oran wilaya and has no Yalidine merchant account yet. The dispatch commune, account capabilities, pricing and test arrangement remain pending owner/provider confirmation. This preparation records the steps for the owner to follow when ready.

## Verified public information

- Yalidine offers e-commerce parcel delivery and cash on delivery. Its official site lists `contact@yalidine.com`, telephone `+213 982 30 80 80`, a contact form and an agency directory. [Official website](https://www.yalidine.com/)
- The public agency directory supplies stop-desk IDs, wilayas, communes, names and addresses. These are useful for local development. Merchant-specific availability, coverage and rates still require verification. [Agency directory](https://www.yalidine.com/nos-agences/)
- The account portal redirects to an email/password sign-in. The July 2026 public transport conditions (article 1) describe a sender account that provides platform access for printing labels and following shipments. Article 15 ties prices to origin, destination and chargeable weight. These documents provide no confirmation of HOVEST's eligibility or API entitlement. [Account portal](https://yalidine.app/) · [Transport conditions](https://yalidine.app/app/conditions_transport.php)
- The public `Devis / créer` link opens an individual parcel form permitting home or stop-desk delivery. It explicitly describes an unauthenticated parcel as unlinked to an account and contains transport-terms acceptance. The price summary is for that individual shipment. It provides no evidence of a free merchant API sandbox. [Individual parcel form](https://yalidine.app/app/particulier/ajouter-particulier.php)
- Public official material checked did not establish registration documents, merchant eligibility, API activation or fees, merchant rate limits, a sandbox URL or a cost-free shipment test. An attempt to view the API base through the research tool was unavailable. Obtain the current official API documentation from Yalidine after account access is authorized.

## Owner actions

1. Confirm the actual dispatch commune in Oran wilaya used to hand over HOVEST orders. Include the pickup or drop-off agency if required by Yalidine. Confirm the spelling and identifiers with Yalidine.
2. Contact Yalidine through its official website, call center or nearest agency. Ask which merchant account is appropriate for HOVEST, required registration and verification documents, eligibility, API access activation, and whether access is included in the account or separately charged.
3. Ask for the merchant tariff schedule, including home and stop-desk coverage for the origin, COD settlement, collection, return, cancellation and additional fees. Request official API documentation covering credential scope, coverage, tarifs, agencies, create, lookup by merchant reference, label, status, cancellation and rate limits.
4. Ask whether Yalidine offers a sandbox, separate test credentials, a test merchant account, free read-only API validation, or an approved procedure to create and cancel a test parcel. Obtain the exact costs and side effects (including whether creation, cancellation or collection triggers fees). Confirm whether test data and shipments are isolated from normal operations.
5. If the merchant terms and eligibility are suitable, the owner completes registration and verification directly through Yalidine and obtains merchant dashboard access. If testing is paid or unavailable, agree on the test route before any charge or real shipment.

Suggested inquiry in French (for the owner to send or use at an agency):

> Bonjour, nous souhaitons utiliser Yalidine pour les commandes e-commerce de HOVEST avec paiement à la livraison, à domicile et en stop desk. Quelles sont les conditions et les pièces nécessaires pour ouvrir un compte marchand, et comment activer l'accès API ? L'accès API ou le compte comporte-t-il des frais ? Pouvez-vous nous transmettre la grille tarifaire applicable, la documentation API et les modalités de test (sandbox ou compte test, requêtes en lecture seule, création et annulation d'un colis fictif) ainsi que les frais éventuels associés ? Merci de nous indiquer également les informations requises concernant la wilaya et la commune de départ.

## Server configuration and validation

The existing adapter (`src/lib/couriers/yalidine.ts`) uses `YALIDINE_API_ID`, `YALIDINE_API_TOKEN` and `YALIDINE_FROM_WILAYA` with the `https://api.yalidine.app/v1` API base. It currently supplies the origin wilaya name only. Confirm the commune as an operational fact and check with the provider whether the API requires an additional origin field or relies on the account configuration. The adapter's request/response contract still requires authenticated verification.

Enter the credentials in a private local `.env.local` for owner-approved validation or in the deployment project's protected server environment variables (see [courier setup](COURIERS.md)). Keep API credential variables server-only and omit them from screenshots, logs, GitHub issues, commits and client-facing configuration. Use separate credentials for test and production if the provider offers them. If Yalidine issues only production credentials, obtain approval of the specific testing procedure before any mutating call. The repository's fake courier (`COURIER_TEST_MODE=true` on a local Supabase stack) can exercise the checkout and fulfillment workflows meanwhile. Keep real Yalidine coverage and desk records inactive until authenticated eligibility and tariffs are verified.

After owner access is available, issue #15 can first validate read-only endpoints, then validate create, label, lookup, tracking and cancellation against the agreed test arrangement. Inspect the merchant dashboard for the amount and agency, reconcile uncertain results before retries, and enable production only after the agreed checks pass.

## Account confirmation record

| Item | Status |
| --- | --- |
| Origin wilaya | Oran (confirmed by owner) |
| Origin commune | Pending owner |
| Merchant access eligibility and documents | Pending Yalidine and owner |
| Registration and dashboard access | Pending owner |
| API activation and capabilities | Pending authenticated confirmation |
| Merchant rates and testing fees | Pending Yalidine |
| Sandbox or free testing availability | Unconfirmed |
| Agreed test procedure | Pending owner decision |
| Server configuration | Pending authorized credentials and origin |

Update the record with the date, confirmed capabilities, agreed testing approach and outcome. Keep credentials and private business details in the owner's protected records. Issue #14 covers the owner-requested onboarding preparation. Issue #15 depends on the pending merchant access, confirmed commune and agreed testing procedure for real provider validation.
