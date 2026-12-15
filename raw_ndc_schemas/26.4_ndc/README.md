# IATA NDC 26.4 sources

Imported from the `26.4 Version XML & API Standards.zip` archive published in
the IATA Data Exchange Standards download page (release date Dec 4, 2026).

Archive SHA-256: `41ee0e4f6cfcdc5841ed99a88c99fe4af7b0eae88bfdb10aba788c31f6f708c1`

The 51 XSD files are byte-for-byte originals: the 47 messages registered in
`iata_ndc_messages.json` plus their transitive dependencies:

- `IATA_OffersAndOrdersCommonTypes.xsd`
- `IATA_OffersAndOrdersCommonTypesFullyOptional.xsd`
- `IATA_PaymentClearanceCommonTypes.xsd`
- `xmldsig-core-schema.xsd`

The ZIP also contains unrelated XML standards, OpenAPI definitions and PDFs;
these are outside the NDC message set. It contains no worked XML examples.
Schema-internal IDs and version attributes are preserved as published; the
release version comes from the archive, not those attributes.

Compared with 26.3, 30 of the 51 sources are byte-identical and the message
schema files differ only in their `id`/`version` attributes. The common types
add, without removing anything, `CommissionType` to `PriceType`,
`AccountedPriceType`, `DifferentialPriceType`, `OfferedServiceType` and
`OrderedServiceType`, and `StopOverRestrictionsType` to `RepricedOfferItemType`,
`OrderedOrderItemType` and `AccountedOrderItemType`.

See the repository README for the reproducible `importSchemas` and `flatten`
commands. Generate flattened schemas locally in `ndc_schemas/26.4/` and commit
them together with these sources and the registered message list.
