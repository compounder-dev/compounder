# Compounder

A private investing game for a host and 25 friends. Start on **Today**. Each daily challenge turns over at midnight in Johannesburg. The club uses fantasy dollars. There are no entry fees, cash prizes, pooled funds or payments between players.

## Take a turn

| Game | What you do | What you learn |
| --- | --- | --- |
| Price it | Set a ceiling on a startup after seeing the product and two facts. Reveal its dated funding round and compare your bid with the league. | Where a sales figure exists, change future growth to see how much you paid for each dollar of sales. Other deals show how much a fixed cheque would buy. |
| Run it | Run a company for one negotiation. Accept one of three offers, pass for good or walk away. | Move price and volume independently, compare all four outcomes, and see when extra business hurts operating profit. |
| Daily Five | Split $1M across five head-to-head choices. An automatic rival gets the company you passed over. Once per game you may steal the winner of a lost round. | Each result includes a dated source or a comparison of the two price paths. Retry a company you missed on different dates. |
| One Move | Keep five stocks or replace one. Add a reason if you like, then see what friends did. | Compare the return of your lineup with the choice you passed on over one full US close-to-close interval. |

For example, the 17 December AMD scenario offers 34% more chips at 15% off. Each original $100 of sales becomes $113.90, yet operating profit falls from $21.17 to $19.40. Drag volume past 38.56% and see why that changes. The offers are fictional. The starting mix uses [AMD’s reported quarter](https://ir.amd.com/news-events/press-releases/detail/1303/amd-reports-third-quarter-2026-financial-results). Cost per unit and total operating expenses stay fixed. Company-wide figures can differ substantially from the economics of a specific product.

In **Scout**, add a new private company with its dated valuation and a public source. A friend can use it in an ongoing draft. Log a later funding round with a new source to move its game value. The app validates dates and links. Players check the evidence. This simplified model ignores dilution, liquidation preferences and liquidity.

**League** supports two or three people per match. In a blind draft other lineups remain hidden until all players finish. A snake draft reverses the picking order each round. Everyone in the club can compare daily results. Only the first completed Daily Five counts. Extra games are private. Results can be shared without revealing the answers.

## What gets remembered

- A friend opens the host’s signup link, picks a display name, enters a mobile number and chooses a 4-digit PIN. That one step creates the account and signs them in. Nothing is sent to the number, so nothing proves who owns it: the PIN is the only guard. Five wrong PINs in a row lock a number for 15 minutes, after which each further wrong PIN locks it again. PINs that are one repeated digit or a straight run are refused. There is no approval queue and no self-service PIN reset. Someone who forgets their PIN needs their record removed by whoever runs the deployment.
- Accounts made earlier with an email still sign in under **Use email** on the sign-in page, through Cognito with its email verification and password reset. Cognito’s [built-in email service](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html) has a daily sending limit that affects those resets. New accounts cannot be made with an email.
- DynamoDB stores league data, mobile accounts, individual progress, sessions and short-lived quote records. A mobile number is kept only as a keyed hash, and a PIN as a salted scrypt hash keyed with a secret the table does not hold. Conditional writes protect concurrent turns. This is a small group design. The compressed shared league item has a 375,000-byte guard. Profile IDs, email hashes and the host invite are withheld from other players. A member’s display name, shared pitches and locked-in league outcomes are visible in the group.
- Saved companies, local practice and pass-the-phone games live in browser storage. Clearing that storage removes them. Switching phones after signing in restores server-side rounds. A standalone copy keeps its history on that browser.
- The actual Allocate RecursiveDB kernel runs as WebAssembly in the browser. It rebuilds its model from your recorded decisions. Daily Five compares original picks before any steals and excludes draws and practice. One Move uses completed comparisons against the alternative. The model uses decision time and the time the result became available. The view reports counts and recency-weighted rates separately. It uses plain counts if the kernel is unavailable. An earlier solo draft can also train an opponent to imitate picks.
- A review is evidence about game choices. There is no proof of an investment advantage. No wallet data enters the learning loop. The separate research replay in the parent repository examines that broader hypothesis.

## Data and timing

The standalone game includes a frozen price history through 16 December 2026. Replays use adjusted closes and reported private valuations. Each historical window has independent start and end dates. The first 15 private pitches and 13 company negotiations rotate. Company figures carry their period and a link. Updating the curated set is an editorial task. No model generates current news or assigns prices to private companies.

In the hosted game, the server requests public Yahoo Finance data on demand and caches completed prices for up to 20 minutes. It checks statements at most every six hours per company after a successful fetch. The company detail can show a newer quarter than a fixed game. The feeds have no service guarantee. A delayed feed leaves the other games playable. Before 09:30 New York time, One Move starts at the previous close. Once trading begins, the starting point is that session’s close. One further close is needed to score it. Prices are accepted from 20 minutes after the scheduled close. The [published NYSE calendar](https://www.nyse.com/markets/hours-calendars) in `data/nyse.json` covers 2026–2028. Review it for unexpected closures or before 2029. The app refuses a new call if the required close is missing.

## Real money lives in My funds

The hosted app supports separate USDC buy and sell reviews for the Solana xStocks in `data/onchain.json`. Each [xStock](https://docs.xstocks.fi/docs/frequently-asked-questions) is an issuer’s tracker certificate. It does not grant the underlying shareholder rights. A fantasy position or startup bid cannot be converted into a wallet order.

1. The server checks Backed’s ISIN, Solana mint, trading status and multiplier. It requests two read-only Jupiter quotes without a wallet. A stale quote, invalid mint, halted token, missing return route or absolute round-trip gap above 3% stops the handoff. Each preview uses at most 50 basis points of slippage. The final price can change before signing.
2. The member checks the [issuer terms](https://assets.backed.fi/products/nvidia-xstock) and [jurisdiction restrictions](https://assets.backed.fi/legal-documentation/restricted-countries). A 40-second session-bound proof opens a separate HTTPS wallet page through a three-minute display link. The link contains no signing authority.
3. The second origin loads the [Jupiter Plugin](https://developers.jup.ag/docs/tool-kits/plugin) with pinned script hashes. It requests its own quote. Check the pair, mint addresses, price, minimum received, slippage and fees again in the wallet. The preliminary limits cannot guarantee the final quote. A member funds their own wallet and pays applicable [Solana fees](https://solana.com/docs/core/fees). The league never asks for recovery phrases, holds keys or signs trades.

Before using real funds from South Africa, check the [SARB exchange-control guidance](https://www.resbank.co.za/en/home/what-we-do/financial-surveillance/FinSurvFAQ) with an authorised dealer. Do not assume locally acquired crypto can be used to move capital offshore. An invitation or eligibility checkbox cannot establish legal eligibility, an exemption from licensing requirements or suitability for trading. The deployment checks verify quotes and wallet review only. No funded transaction has been tested.

## Layout and controls

The account screens use the full glass artwork. Signed-in pages have a matte background so that prices and company facts remain easy to scan. On larger screens the lineup or daily choices sit beside the game. On a phone the main navigation floats above the bottom safe area. Tap a choice or drag to another and release. Keyboard users can move with the arrow keys, Home or End, then press Enter.

The website uses CSS for the glass, with higher contrast, reduced transparency and reduced motion options inherited from the device. The wallet review keeps its dark background and the provider controls stay separate.

## Build and test

Use Node 22 and npm in this directory. The included `Compounder.html` opens offline. The static build and personal Vercel demo are separate from the private AWS league. Only the AWS version provides the live room, synced account and wallet review.

```sh
npm ci
npx playwright install chromium webkit
npm test
BROWSER=webkit node tests/phone.cjs
BROWSER=webkit node tests/surfaces.cjs
```

`npm test` checks both TypeScript targets, simulates 225 matches, deals 600 daily decks and tests the mobile UI offline and against an isolated in-memory handler. `tests/accounts.cjs` runs joining, signing in, the PIN lock, the 25 places and signing out through the real request handler over an in-memory table. The suite also checks sign-in by mobile number, invitations, email recovery, navigation and wallet layouts from 320 to 1440 pixels wide. The account checks create nothing outside the test process and send no email. `npm run integration` runs the isolated league path. Neither needs an AWS login. `npm run test:quotes` and `node tests/wallet.cjs --sell` use real public quote services with a local dummy account. They stop before wallet connection. The separate account integration script requires disposable accounts and changes their game state. Never point that test at a live group.

The custom glass mark is pre-rendered. The optional C++ renderer and regeneration commands are in `tools/optic.cpp`. The app uses the bundled WebP, so a normal build does not need a C++ compiler.

The compiled `assets/coach.wasm` is included. To reproduce it, install the Rust `wasm32-unknown-unknown` target, point `HOTEL_ROOT` at the prepared physical-ai-lab checkout and run `bash kernel/build.sh`. The script verifies the Allocate snapshot at `e8a9be2065cae1834dda3b7fc6ac4df0ba5d41bb`, runs the kernel tests and rebuilds the module. Rebuild the app afterwards.

## Deploying the private sandbox

The stack uses two HTTP API Gateway origins, one 512 MB ARM Lambda, Cognito Lite, on-demand DynamoDB, private S3 artefacts and short-lived logs in `af-south-1`. Use the AWS CLI profile for the intended account. The existing stack is named `compounder-league-sandbox`.

**For an existing league**, set `KEEP_PRIVATE` to the original private directory containing `host.key`. Run `bash cloud/deploy.sh`. Keep that directory and `cache/` out of any distributed archive. Deployment refreshes the two invitation documents from the same secret and checks the login gate, region and wallet isolation. Do not recreate the host key for an existing league.

**Only for a fresh stack in a separate account**, initialise the infrastructure once. Set `KEEP_PRIVATE` to a secure location outside the repository first.

```sh
aws cloudformation deploy --region af-south-1 --template-file deploy/aws/stack.yml --stack-name compounder-league-sandbox --capabilities CAPABILITY_IAM
bash cloud/deploy.sh --setup
```

Share only the friends document. The host’s document includes the one-time host link. The account pool and score table have retention policies. Deleting the stack alone will leave those records in the account.

A private IAM invocation can test the three data providers without a login or a trade. It returns the latest common close, the AMD statement period and the availability of an NVDAx preview. It has no public HTTP endpoint.

```sh
aws lambda invoke --region af-south-1 --function-name compounder-league-sandbox --cli-binary-format raw-in-base64-out --payload '{"source":"compounder.market-health"}' cache/aws/provider-smoke.json
```

For 10,000 small requests, 200 ms of 512 MB compute each, one read unit and one write unit per request, the estimated usage charge is about US$0.04. This example excludes authentication, data transfer, storage, logging, taxes and free tiers. Shared records can consume several units and provider requests can run longer. The December 2026 regional lists are [Lambda](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/af-south-1/index.json), [HTTP API](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonApiGateway/current/af-south-1/index.json) and [DynamoDB](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/af-south-1/index.json).

## Design references

[Super 6](https://super6.skysports.com/terms) informed the shared set of picks and reset time. [Fantasy Premier League](https://fantasy.premierleague.com/en/help) informed the limited lineup. [Sleeper](https://support.sleeper.com/en/articles/1876072-what-draft-types-are-supported) informed the draft order. [PrizePicks’ social feed](https://www.prizepicks.com/playbook-article/introducing-feed-follow-friends-copy-lineups-prizepicks) prompted a question for the first playtest. Will friends compare the choices behind a result when the share message hides the answers? The [FCA’s trading-app experiment](https://www.fca.org.uk/publications/fca-research/research-note-digital-engagement-practices-trading-apps-experiment) informed the separation between competitive play and real-money actions. No points, badges or streaks reward trading.
