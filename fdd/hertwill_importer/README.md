# Hertwill importer

Import the authenticated Hertwill import list into the local `Product` catalog:

```sh
npm run hertwill:import -- --dry-run
npm run hertwill:import -- --count 10 --eur-to-usd 1.1 --markup 40
npm run hertwill:import -- --start 31 --count 10
npm run hertwill:sync-categories
```

The importer discovers a `hw_live_...` value in `.env` without requiring a
specific variable name, fetches product details for variant prices and stock,
re-hosts images in R2, and records the Hertwill catalog ID and source data in
`specifications.hertwill`. Hertwill prices are EUR; pass a current conversion
rate with `--eur-to-usd` before publishing prices in the USD catalog.

Boots and sneaker products are assigned to the storefront's `Boots` and
`Sneakers` categories based on Hertwill's category and product name. Run
`hertwill:sync-categories` once to correct categories on products imported
before this mapping was added.
