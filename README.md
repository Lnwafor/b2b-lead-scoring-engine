# B2B Lead Scoring Engine

An n8n workflow that takes a company list, removes the rows a sales team should not contact, scores the rest from 1 to 100 with a written reason, and saves the best matches in HubSpot.

Built to show how a manual sales operations step (checking a company list row by row and deciding who to call first) becomes a short, reviewable automation.

## Demo video

[Watch the 72-second demo on Loom](https://www.loom.com/share/0373fd7a6f294efa93a5cb6d6ee4a997)

## What it does

1. A user uploads a CSV of companies through an n8n form. I built my list in Clay.
2. A code step cleans the data and gives every row a status. Only clean rows inside the target group move on.
3. Gemini judges each remaining company on five points and writes a short reason.
4. A code step adds up the score. The model never calculates the total.
5. Every row is saved in Supabase, including the rejected ones and the reason.
6. Companies with 70 points or more go to HubSpot. New companies are created. Existing ones get an updated score only.

## Row status

| Status | Meaning |
|---|---|
| scored | Passed all checks and has a score |
| duplicate | Same domain as an earlier row |
| excluded | On the exclusion list, for example an existing customer |
| review | Missing or unreadable data, a person has to look |
| out_of_icp | Wrong country, size or industry |

## How the score works

The seller in this project is fictional. It sells CRM and support automation to B2B software companies in Germany with 50 to 500 employees.

| Point | Value |
|---|---|
| Business customers | 0 to 40 |
| Recurring revenue | 0 to 20 |
| Sales and support need | 0 to 40 |
| Sells its own CRM software | minus 40 |
| Belongs to a larger group | minus 15 |

The seller profile and the minimum score of 70 are set in the **Settings** node.

## Test run

I ran the workflow with 12 rows: 9 real software companies and 3 test rows with planted problems.

| Result | Rows |
|---|---|
| Scored | 9 |
| Duplicate | 1 |
| Excluded | 1 |
| Review | 1 |
| Sent to HubSpot | 6 |

The two companies that sell their own CRM software got the lowest scores. The three test rows never reached Gemini or HubSpot. The real company data is not in this repository. `sample-companies.csv` holds fictional companies instead.

## What went wrong first

The first version sent one Gemini request per company. Only 3 of 9 companies got a score, because the API was overloaded, timed out or limited the requests. The six failed rows were marked **review** with the error, so no wrong score was saved.

The current version sends one request for the whole list and retries up to 5 times. The next run scored all 9.

## Architecture

```mermaid
flowchart LR
    A[n8n Form<br>CSV upload] --> B[Code<br>clean, check, set status]
    X[(Supabase<br>excluded_accounts)] --> B
    B -- clean rows --> C[Gemini<br>points and reason]
    C --> D[Code<br>calculate score]
    D --> E[(Supabase<br>scored_leads)]
    B -- rejected rows --> E
    E -- 70 points or more --> F[HubSpot<br>create or update company]
    F -- company ID --> E
```

## Tools

- **Clay**: finding and enriching the companies
- **n8n** (self-hosted with Docker): form, checks, scoring, sync
- **Google Gemini API** (`gemini-flash-lite-latest`): judging fit and writing the reason
- **Supabase** (Postgres): results and exclusion list
- **HubSpot** (free CRM): the companies worth contacting

## Repository files

| File | Purpose |
|---|---|
| `workflow.json` | exported n8n workflow |
| `01-tables.sql` | tables, access rules and one sample exclusion |
| `sample-companies.csv` | nine fictional rows covering every status |
| `clean-and-check.js` | cleaning rules and row status |
| `prepare-gemini-request.js` | prompt and output schema |
| `calculate-score.js` | checks the answer and adds up the score |
| `create-or-update-hubspot.js` | decides between a new and an existing company |

The four `.js` files are copies of the Code nodes in `workflow.json`, so you can read them without n8n.

## Setup

### 1. Supabase
1. Create a free project.
2. Open SQL Editor, paste `01-tables.sql` and run it.
3. Copy the project URL and the secret key.

### 2. HubSpot
1. Create two company properties: **AI Lead Score** (number, internal name `ai_lead_score`) and **AI Score Reason** (multi-line text, internal name `ai_score_reason`).
2. Create a Service Key with only `crm.objects.companies.read` and `crm.objects.companies.write`.

### 3. n8n
1. Start n8n:
```
docker volume create n8n_data
docker run -it --rm --name n8n -p 5678:5678 -v n8n_data:/home/node/.n8n docker.n8n.io/n8nio/n8n
```
2. Open http://localhost:5678 and create credentials for Supabase, Google Gemini and HubSpot (Service Key).
3. Import `workflow.json` into a new workflow.
4. Enter your Supabase project URL in the **Settings** node.
5. Select your credentials in the six HTTP Request nodes.

### 4. Run
Click **Execute workflow** and upload `sample-companies.csv`. Then check `scored_leads` in Supabase and Companies in HubSpot.

## Design decisions

- **Rules before AI.** Duplicates, excluded accounts and companies outside the target group are blocked in code, before any AI call.
- **The model judges, the code calculates.** Gemini returns points in a fixed JSON schema. JavaScript limits each value and adds them up, so every score is traceable.
- **Company text is treated as data.** The prompt tells the model to ignore instructions inside a company description.
- **Every row has an outcome.** Rejected rows are saved with a reason instead of disappearing.
- **HubSpot data is protected.** For existing companies, the workflow changes only the two AI fields.
- **Small permissions.** The HubSpot key only reads and writes companies. The public Supabase key has no access to the tables.

## Limits

- Scores move between runs, by up to 10 points in my tests with the same list. The score supports a person's decision and does not replace it.
- If a company in HubSpot later drops below 70, HubSpot keeps the old score.
- The whole list goes into one Gemini request. A list with hundreds of companies needs batches.
- Matching uses the domain only. A company with two domains counts as two companies.

## Author

L. Nwafor, AI & Business Automation Specialist · [GitHub](https://github.com/Lnwafor)
