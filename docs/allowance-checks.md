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
