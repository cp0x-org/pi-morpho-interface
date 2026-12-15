# Token allowance checks

An action is eligible only for the current payer, chain, token, spender and
required amount in base units. The spend amount and the amount requested in
an approval transaction may differ. Keep the application's existing rules.

| State | Inputs and reader | Behaviour |
|---|---|---|
| Edit | Controlled input and debounced value | Derive pending from inequality. Clearing the input clears pending. Returning to the same amount needs no timer transition. |
| Read | Active wallet and contract query | The key includes chain, payer, token, spender and required amount. Ignore in-flight, paused, placeholder and failed results for spending. |
| Retry | Existing action button | Retry reads only. Never request a signature on a failed allowance read. |
| Approval | Receipt and contract query | A confirmation triggers a refreshed read. Only a current sufficient balance enables spending. A zero allowance requires approval. |
| Context change | Wallet, network or token selection | Reject the old result immediately. A delayed confirmation cannot authorize a different intent. |

A receipt advances the generation of the supply, repay, collateral and vault
deposit allowance queries,
including inactive amounts and accounts. Results from the previous generation
can finish in the cache without authorizing the next action. A manual retry
starts a fresh generation. Neither operation requests a transaction.
The selected route must match the connected wallet's actual chain even
when no approval is required.

A block can supersede an allowance read during an edit. If the read finishes
while the form is disabled, invalidate it and defer the new request until
the form is active again. While active, schedule a single catch-up for any
number of intervening blocks. The budget belongs to the query key. An
edit can defer a read but cannot replenish the budget. After two superseded
answers the form offers a manual retry while the final catch-up finishes.
A fresh result completes the check. A third superseded answer disables
further automatic reads even after an edit, focus or reconnect. The manual
retry creates a fresh generation without a signature. Receipt-time
balance requests and both delayed balance checks can supersede an older
balance response independently. The chain query cache owns these refreshes
for markets and vaults. The market's manual refresh remains separate.
The allowance policy still applies to the current generation. The separate
Midnight position multicall is outside
these four forms.

Test with a return to the previous input, a clear, zero allowance, a missing
quote, a changed account or network and another spender. No test signs a
transaction.

## Ethereum USDT

The Ethereum USDT contract rejects a nonzero approval while the same payer
has a nonzero allowance for the spender. Identify it by chain ID and token
address. Supply, repay and collateral use the Blue contract as spender.
Vault deposits use the vault. The connected wallet pays even when acting
for someone else.

| State | Decision for the current form |
|---|---|
| Input changing, wrong wallet or network, missing or stale read | No transaction. An allowance retry only reads. |
| Missing, refreshing or insufficient USDT balance | Do not revoke, grant or spend. Compare base units against the spend before any interest buffer on the Max approval. |
| Allowance covers the required amount | Offer the market or vault action directly. |
| Positive but insufficient Ethereum USDT allowance | Show Reset USDT approval. Request only `approve(spender, 0)`. |
| Approval pending | While the wallet prompt or receipt is pending, block a second approval and any spend for the same chain, payer, token and spender, including after a tab switch. Leave other spenders independent. |
| RPC failure, incomplete receipt or timeout after submission | Keep the pending request. Offer a bounded receipt check for its hash. Do not repeat the wallet request. |
| Reverted transaction | Refresh from the receipt block, report the failure and release the pending request. |
| Reset confirmed | Require an Approval event from USDT for this payer, spender and zero before reporting success. Recheck the allowance. |
| Replacement or cancellation | A successful receipt without the matching event does not prove approval. A wallet can modify a grant. Use the actual allowance for the next decision. |
| Lagging RPC | Compare the block returned with the allowance against the highest Ethereum receipt block in this session. Older reads only offer retry. |
| Zero allowance | Offer Approve for the original approval amount, including the existing Max repay calculation. |
| Other tokens with an insufficient allowance | Keep the single approval step. |
| Rejection, edit, account change or remount | Recompute from the current inputs and allowance. Never continue a saved sequence. |

Each transaction needs a separate click. Test the exact arguments for both
steps, the equality boundary, a different spender, a different network,
an unrelated token and a delayed read across a receipt.

The query cache records the receipt block before starting the new generation.
The block belongs to the chain, so changing the amount, choosing Max again
or remounting the form cannot clear it. After a receipt, Ethereum USDT reads
use Multicall3 to get the block number and allowance in one call. The
allowance may change again, even within the same block. Comparing it with
the originally requested amount would reject valid updates.

The query client owns in-flight approvals for the current page session. Each
form observes the matching request regardless of its amount. A tab switch
does not stop receipt tracking. Each approval starts from a click with
automatic transaction retries disabled. Normalize valid addresses before
encoding so alternate casing in a vault URL cannot break rendering.

The replacement lookup and receipt polling share one three-minute window.
A missing hash on one RPC
does not prove that the wallet dropped the transaction. After an inconclusive
check, the form links to the submitted hash and waits for a manual check.
For ordinary Ethereum nonces, retain the observed sender and nonce across
checks. When the nonce was consumed between checks, locate the first block
that consumed it and verify the matching receipt. A nonce change alone
cannot confirm an approval. Without an observed transaction or receipt,
there is no reliable nonce to use for replacement detection. On Tempo and
for nonstandard transaction types, only check the submitted hash. The
account transaction count cannot identify a keyed nonce replacement.
This protection lasts for the current page session, including tab switches.
