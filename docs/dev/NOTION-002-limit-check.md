# NOTION-002: what the 1–100 limit on `table_row` blocks applies to

Date: 2026-12-05. I only searched Notion's official API reference pages, which are listed below.

## Answer

The documented 1–100 limit is **(b), a per-request limit on children blocks**. I found no documentation that states it is **(a), a cap on total rows in a table**.

## Quotes and URLs

1. Append block children: https://developers.notion.com/reference/patch-block-children
   - "There is a limit of **100 block children** that can be appended by a single API request."
   - "Arrays of block children longer than 100 will result in an error."
   - The OpenAPI schema on the same page gives the request body `children` array `maxItems: 100`.
   - The same schema gives `tableRequestWithTableRowChildren.children` `maxItems: 100` and `minItems: 1`. Its `table_width` has `minimum: 1`. This is where the 1–100 range for rows in a table-create request comes from.
   - The rows of a `table` are its children, so this per-request limit covers them. The page has no prose sentence about `table_row` specifically. That link is inferred from the schema.

2. Request limits: https://developers.notion.com/reference/request-limits
   - "Notion limits the size of certain parameters, and the depth of children in requests."
   - "...payloads have a maximum size of 1000 block elements and 500KB overall."
   - The "Table row" entry in the limits table reads "Any array of all block types, including rich text objects" | "100 elements". The page does not say how table rows are counted against this.

3. Block reference: https://developers.notion.com/reference/block
   - "Table block objects are parent blocks for table row children."
   - The page gives only minimums: the `table` must have at least one `table_row`, and each row's `cells` array must have the same length as `table_width`.
   - The page does not state a maximum number of rows.

## Separate hard cap on total rows

Not documented in the pages I read. None of the three pages gives a maximum number of rows per table.

One related item is the append-children schema's error code `row_limit_exceeded` (HTTP 406). The page gives no threshold for it, so I can't say what triggers it. I could not verify that it relates to table rows rather than something else.

## Impact on the NOTION-002 change

The fix summary (`docs/dev/NOTION-002-fix-summary.md`) says `resolve_op()`, `apply_notion()` and `verify_readback()` reject `table_row` batches or tables outside 1–100 rows. That is correct for a single append or create request, but it is not documented for read-back verification. A table that already has more than 100 rows, or that was built with several append calls, is not shown to be invalid by these docs. Rejecting such a table in `verify_readback()` has no documented basis. This is my reading of the docs and I have not checked it against the code.

## Unverified

- Whether Notion enforces an undocumented maximum number of rows per table. Unknown.
- What triggers `row_limit_exceeded`. Unknown.
- Whether the 1000-block-element payload limit also applies to table rows. The page does not say.
